-- =========================================================================
-- Space1234 초기 스키마
-- =========================================================================

-- Enums --------------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('teacher', 'room_manager', 'admin');
CREATE TYPE public.booking_mode AS ENUM ('fcfs', 'approval');
CREATE TYPE public.reservation_status AS ENUM ('confirmed', 'pending', 'rejected', 'cancelled');
CREATE TYPE public.issue_status AS ENUM ('open', 'resolved');
CREATE TYPE public.schedule_kind AS ENUM ('class', 'duty');
CREATE TYPE public.slot_override_status AS ENUM ('released', 'blocked');

-- updated_at 트리거 함수 ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- profiles -----------------------------------------------------------------
CREATE TABLE public.profiles (
  id           uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name         text NOT NULL,
  email        text NOT NULL UNIQUE,
  avatar_url   text,
  verified_at  timestamptz,
  last_seen_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- user_roles ---------------------------------------------------------------
CREATE TABLE public.user_roles (
  id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role    public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security-definer role/manager helpers ------------------------------------
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- rooms --------------------------------------------------------------------
CREATE TABLE public.rooms (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  location      text NOT NULL DEFAULT '',
  capacity      int  NOT NULL DEFAULT 0,
  booking_mode  public.booking_mode NOT NULL DEFAULT 'fcfs',
  checklist     text[] NOT NULL DEFAULT '{}',
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO authenticated;
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_rooms_updated BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- room_managers ------------------------------------------------------------
CREATE TABLE public.room_managers (
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.room_managers TO authenticated;
GRANT ALL ON public.room_managers TO service_role;
ALTER TABLE public.room_managers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_room_manager(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.room_managers
    WHERE user_id = _user_id AND room_id = _room_id
  );
$$;

-- periods ------------------------------------------------------------------
CREATE TABLE public.periods (
  id         text PRIMARY KEY,
  order_no   int  NOT NULL,
  label      text NOT NULL,
  start_time time NOT NULL,
  end_time   time NOT NULL
);
GRANT SELECT ON public.periods TO authenticated;
GRANT ALL ON public.periods TO service_role;
ALTER TABLE public.periods ENABLE ROW LEVEL SECURITY;

-- schedule_entries ---------------------------------------------------------
CREATE TABLE public.schedule_entries (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_idx    int  NOT NULL CHECK (day_idx BETWEEN 0 AND 4),
  period_id  text NOT NULL REFERENCES public.periods(id) ON DELETE RESTRICT,
  label      text NOT NULL DEFAULT '',
  kind       public.schedule_kind NOT NULL DEFAULT 'class',
  room_id    uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day_idx, period_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedule_entries TO authenticated;
GRANT ALL ON public.schedule_entries TO service_role;
ALTER TABLE public.schedule_entries ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_schedule_entries_room ON public.schedule_entries(room_id) WHERE room_id IS NOT NULL;
CREATE TRIGGER trg_schedule_entries_updated BEFORE UPDATE ON public.schedule_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- reservations -------------------------------------------------------------
CREATE TABLE public.reservations (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id            uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date               date NOT NULL,
  period_ids         text[] NOT NULL,
  purpose            text NOT NULL DEFAULT '',
  headcount          int,
  status             public.reservation_status NOT NULL DEFAULT 'confirmed',
  reject_reason      text,
  checklist_done_at  timestamptz,
  decided_at         timestamptz,
  decided_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservations TO authenticated;
GRANT ALL ON public.reservations TO service_role;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_reservations_room_date ON public.reservations(room_id, date);
CREATE INDEX idx_reservations_user_date ON public.reservations(user_id, date);
CREATE TRIGGER trg_reservations_updated BEFORE UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- reservations_public 뷰: 슬롯 파생·표시에 필요한 최소 필드만 노출 ----------
CREATE VIEW public.reservations_public
WITH (security_invoker = true) AS
SELECT
  r.id, r.room_id, r.user_id, r.date, r.period_ids, r.status,
  p.name AS user_name
FROM public.reservations r
LEFT JOIN public.profiles p ON p.id = r.user_id
WHERE r.status IN ('confirmed', 'pending');
GRANT SELECT ON public.reservations_public TO authenticated;

-- slot_overrides -----------------------------------------------------------
CREATE TABLE public.slot_overrides (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id    uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  date       date NOT NULL,
  period_id  text NOT NULL REFERENCES public.periods(id) ON DELETE RESTRICT,
  owner_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status     public.slot_override_status NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, date, period_id)
);
GRANT SELECT, INSERT, DELETE ON public.slot_overrides TO authenticated;
GRANT ALL ON public.slot_overrides TO service_role;
ALTER TABLE public.slot_overrides ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_slot_overrides_room_date ON public.slot_overrides(room_id, date);

-- issue_reports ------------------------------------------------------------
CREATE TABLE public.issue_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id         uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  reservation_id  uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  reporter_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content         text NOT NULL,
  attachment_name text,
  status          public.issue_status NOT NULL DEFAULT 'open',
  resolved_at     timestamptz,
  resolve_note    text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.issue_reports TO authenticated;
GRANT ALL ON public.issue_reports TO service_role;
ALTER TABLE public.issue_reports ENABLE ROW LEVEL SECURITY;

-- notifications ------------------------------------------------------------
CREATE TABLE public.notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type       text NOT NULL,
  title      text NOT NULL,
  body       text NOT NULL DEFAULT '',
  link       text NOT NULL DEFAULT '/',
  read       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- app_settings -------------------------------------------------------------
CREATE TABLE public.app_settings (
  key   text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- RLS 정책
-- =========================================================================

-- profiles: 모두 조회, 본인만 UPDATE. INSERT는 트리거(SECURITY DEFINER)로만.
CREATE POLICY profiles_select_all ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- user_roles: 모든 인증 사용자 SELECT (본인 역할 확인 필요), 쓰기는 관리자만
CREATE POLICY user_roles_select_all ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY user_roles_admin_write ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- rooms: 모두 조회, 관리자만 쓰기
CREATE POLICY rooms_select_all ON public.rooms FOR SELECT TO authenticated USING (true);
CREATE POLICY rooms_admin_write ON public.rooms FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- room_managers: 모두 조회, 관리자만 쓰기
CREATE POLICY room_managers_select_all ON public.room_managers FOR SELECT TO authenticated USING (true);
CREATE POLICY room_managers_admin_write ON public.room_managers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- periods: 모두 조회
CREATE POLICY periods_select_all ON public.periods FOR SELECT TO authenticated USING (true);
CREATE POLICY periods_admin_write ON public.periods FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- schedule_entries: 본인 전권, 남의 것은 room_id 있는 것만 SELECT (개인 duty 유출 방지)
CREATE POLICY schedule_entries_select ON public.schedule_entries FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR room_id IS NOT NULL);
CREATE POLICY schedule_entries_ins_self ON public.schedule_entries FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY schedule_entries_upd_self ON public.schedule_entries FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY schedule_entries_del_self ON public.schedule_entries FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- reservations: 본인·해당 방 매니저·관리자만 SELECT (목적/인원 유출 방지, reservations_public 뷰가 공용 파생용)
CREATE POLICY reservations_select ON public.reservations FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_room_manager(auth.uid(), room_id)
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY reservations_ins_self ON public.reservations FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY reservations_upd ON public.reservations FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_room_manager(auth.uid(), room_id)
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    user_id = auth.uid()
    OR public.is_room_manager(auth.uid(), room_id)
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY reservations_del_self ON public.reservations FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- slot_overrides: 모두 SELECT, 담당자만 INSERT/DELETE
CREATE POLICY slot_overrides_select ON public.slot_overrides FOR SELECT TO authenticated USING (true);
CREATE POLICY slot_overrides_ins_manager ON public.slot_overrides FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND public.is_room_manager(auth.uid(), room_id));
CREATE POLICY slot_overrides_del_manager ON public.slot_overrides FOR DELETE TO authenticated
  USING (owner_id = auth.uid() AND public.is_room_manager(auth.uid(), room_id));

-- issue_reports: 신고자·담당자·관리자
CREATE POLICY issue_reports_select ON public.issue_reports FOR SELECT TO authenticated
  USING (
    reporter_id = auth.uid()
    OR public.is_room_manager(auth.uid(), room_id)
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY issue_reports_ins_self ON public.issue_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid());
CREATE POLICY issue_reports_upd_manager ON public.issue_reports FOR UPDATE TO authenticated
  USING (public.is_room_manager(auth.uid(), room_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_room_manager(auth.uid(), room_id) OR public.has_role(auth.uid(), 'admin'));

-- notifications: 본인만
CREATE POLICY notifications_select_self ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY notifications_upd_self ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- app_settings: 관리자만
CREATE POLICY app_settings_admin_all ON public.app_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- =========================================================================
-- 신규 사용자 트리거: profiles + teacher 역할 + (조건부) admin
-- =========================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  bootstrap_email text;
BEGIN
  INSERT INTO public.profiles (id, name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'teacher')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- BOOTSTRAP_ADMIN_EMAIL이 저장돼 있고 이메일이 일치하면 admin 부여
  bootstrap_email := current_setting('app.bootstrap_admin_email', true);
  IF bootstrap_email IS NOT NULL AND lower(bootstrap_email) = lower(NEW.email) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================================================================
-- 알림 발행 유틸 (SECURITY DEFINER, notifications에는 트리거 없음 - 재귀 방지)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.notify(_user_id uuid, _type text, _title text, _body text, _link text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _user_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (_user_id, _type, _title, _body, _link);
END;
$$;

-- 예약 상태 변경 시 신청자에게 알림
CREATE OR REPLACE FUNCTION public.on_reservation_decided()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  rname text;
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  SELECT name INTO rname FROM public.rooms WHERE id = NEW.room_id;
  IF NEW.status = 'confirmed' AND OLD.status = 'pending' THEN
    PERFORM public.notify(NEW.user_id, 'approved', COALESCE(rname,'특별실') || ' 예약이 승인되었어요',
      to_char(NEW.date,'MM월 DD일') || ' 신청이 확정되었습니다', '/my');
  ELSIF NEW.status = 'rejected' THEN
    PERFORM public.notify(NEW.user_id, 'rejected', COALESCE(rname,'특별실') || ' 예약이 거절되었어요',
      COALESCE(NEW.reject_reason,'담당자에게 문의해 주세요'), '/my');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_reservation_decided AFTER UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.on_reservation_decided();

-- 슬롯이 released로 열리면 담당자 외 사용자에게는 알림 안 함 (스팸 방지)
-- issue_reports 신고 시 담당자에게 알림
CREATE OR REPLACE FUNCTION public.on_issue_created()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  rname text;
  manager_id uuid;
BEGIN
  SELECT name INTO rname FROM public.rooms WHERE id = NEW.room_id;
  FOR manager_id IN SELECT user_id FROM public.room_managers WHERE room_id = NEW.room_id LOOP
    PERFORM public.notify(manager_id, 'issueReported',
      COALESCE(rname,'특별실') || ' 이슈 리포트',
      left(NEW.content, 60),
      '/manage/reports');
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_issue_created AFTER INSERT ON public.issue_reports
  FOR EACH ROW EXECUTE FUNCTION public.on_issue_created();

-- =========================================================================
-- 통계 집계 함수
-- =========================================================================
CREATE OR REPLACE FUNCTION public.get_usage_stats(_from date, _to date)
RETURNS TABLE (
  room_id uuid,
  room_name text,
  bucket text,
  reservation_count bigint,
  occupancy_rate numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH days AS (
    SELECT count(*)::numeric AS total_slots
    FROM generate_series(_from, _to, interval '1 day') d
    CROSS JOIN public.periods p
    WHERE EXTRACT(dow FROM d) BETWEEN 1 AND 5
  )
  SELECT
    r.id as room_id,
    r.name as room_name,
    to_char(res.date, 'YYYY-MM') as bucket,
    count(*)::bigint as reservation_count,
    (count(*)::numeric / NULLIF((SELECT total_slots FROM days), 0)) as occupancy_rate
  FROM public.reservations res
  JOIN public.rooms r ON r.id = res.room_id
  WHERE res.date BETWEEN _from AND _to
    AND res.status = 'confirmed'
  GROUP BY r.id, r.name, to_char(res.date, 'YYYY-MM')
  ORDER BY r.name;
$$;
GRANT EXECUTE ON FUNCTION public.get_usage_stats(date, date) TO authenticated;

-- =========================================================================
-- Realtime publication
-- =========================================================================
ALTER TABLE public.reservations   REPLICA IDENTITY FULL;
ALTER TABLE public.slot_overrides REPLICA IDENTITY FULL;
ALTER TABLE public.schedule_entries REPLICA IDENTITY FULL;
ALTER TABLE public.issue_reports  REPLICA IDENTITY FULL;
ALTER TABLE public.notifications  REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.slot_overrides;
ALTER PUBLICATION supabase_realtime ADD TABLE public.schedule_entries;
ALTER PUBLICATION supabase_realtime ADD TABLE public.issue_reports;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- =========================================================================
-- 시드: 교시 8개, 특별실 5개
-- =========================================================================
INSERT INTO public.periods (id, order_no, label, start_time, end_time) VALUES
  ('p1', 1, '1교시', '09:00', '09:40'),
  ('p2', 2, '2교시', '09:50', '10:30'),
  ('p3', 3, '3교시', '10:40', '11:20'),
  ('p4', 4, '4교시', '11:30', '12:10'),
  ('p5', 5, '5교시', '13:10', '13:50'),
  ('p6', 6, '6교시', '14:00', '14:40'),
  ('p7', 7, '방과후 1', '14:50', '15:30'),
  ('p8', 8, '방과후 2', '15:40', '16:20');

INSERT INTO public.rooms (name, location, capacity, booking_mode, checklist, is_active) VALUES
  ('컴퓨터실', '본관 3층 305호', 30, 'fcfs',
   ARRAY['컴퓨터 전원 종료','에어컨 OFF','창문 잠금','문단속'], true),
  ('음악실',   '본관 2층 210호', 40, 'fcfs',
   ARRAY['악기 정리','에어컨 OFF','창문 잠금','문단속'], true),
  ('세미나실', '별관 1층 101호', 20, 'fcfs',
   ARRAY['화이트보드 정리','전원 종료','창문 잠금','문단속'], true),
  ('다목적실', '본관 1층 105호', 60, 'approval',
   ARRAY['빔프로젝터 종료','에어컨 OFF','창문 잠금','문단속'], true),
  ('강당',     '별관 지하 1층', 200, 'approval',
   ARRAY['음향 종료','조명 OFF','문단속'], false);

INSERT INTO public.app_settings (key, value) VALUES ('school_code', 'SM2026');
