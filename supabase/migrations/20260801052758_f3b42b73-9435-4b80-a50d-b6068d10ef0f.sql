-- 1) 내부 전용 스키마 (Data API 미노출)
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION private.is_room_manager(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.room_managers WHERE user_id = _user_id AND room_id = _room_id);
$$;

REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_room_manager(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_room_manager(uuid, uuid) TO authenticated, service_role;

-- 2) 기존 정책을 private 함수 기반으로 재작성
DROP POLICY IF EXISTS app_settings_admin_all ON public.app_settings;
CREATE POLICY app_settings_admin_all ON public.app_settings FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS issue_reports_select ON public.issue_reports;
CREATE POLICY issue_reports_select ON public.issue_reports FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR private.is_room_manager(auth.uid(), room_id) OR private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS issue_reports_upd_manager ON public.issue_reports;
CREATE POLICY issue_reports_upd_manager ON public.issue_reports FOR UPDATE TO authenticated
  USING (private.is_room_manager(auth.uid(), room_id) OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.is_room_manager(auth.uid(), room_id) OR private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS periods_admin_write ON public.periods;
CREATE POLICY periods_admin_write ON public.periods FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS reservations_select ON public.reservations;
CREATE POLICY reservations_select ON public.reservations FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_room_manager(auth.uid(), room_id) OR private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS reservations_upd ON public.reservations;
CREATE POLICY reservations_upd ON public.reservations FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR private.is_room_manager(auth.uid(), room_id) OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR private.is_room_manager(auth.uid(), room_id) OR private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS room_managers_admin_write ON public.room_managers;
CREATE POLICY room_managers_admin_write ON public.room_managers FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS rooms_admin_write ON public.rooms;
CREATE POLICY rooms_admin_write ON public.rooms FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS user_roles_admin_write ON public.user_roles;
CREATE POLICY user_roles_admin_write ON public.user_roles FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS slot_overrides_ins_manager ON public.slot_overrides;
CREATE POLICY slot_overrides_ins_manager ON public.slot_overrides FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND private.is_room_manager(auth.uid(), room_id));

DROP POLICY IF EXISTS slot_overrides_del_manager ON public.slot_overrides;
CREATE POLICY slot_overrides_del_manager ON public.slot_overrides FOR DELETE TO authenticated
  USING (owner_id = auth.uid() AND private.is_room_manager(auth.uid(), room_id));

-- 3) get_usage_stats: SECURITY INVOKER 로 전환 (관리자 체크 유지)
DROP FUNCTION IF EXISTS public.get_usage_stats(date, date);
CREATE FUNCTION public.get_usage_stats(_from date, _to date)
RETURNS TABLE(room_id uuid, room_name text, bucket text, reservation_count bigint, occupancy_rate numeric)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
  WITH days AS (
    SELECT count(*)::numeric AS total_slots
    FROM generate_series(_from, _to, interval '1 day') d
    CROSS JOIN public.periods p
    WHERE EXTRACT(dow FROM d) BETWEEN 1 AND 5
  )
  SELECT r.id, r.name, to_char(res.date, 'YYYY-MM'), count(*)::bigint,
    (count(*)::numeric / NULLIF((SELECT total_slots FROM days), 0))
  FROM public.reservations res
  JOIN public.rooms r ON r.id = res.room_id
  WHERE res.date BETWEEN _from AND _to AND res.status = 'confirmed'
  GROUP BY r.id, r.name, to_char(res.date, 'YYYY-MM')
  ORDER BY r.name;
END;
$$;
REVOKE ALL ON FUNCTION public.get_usage_stats(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_usage_stats(date, date) TO authenticated, service_role;

-- 4) 관리자 연락처 조회 함수 제거 (서버 함수 + 관리자 클라이언트로 대체)
DROP FUNCTION IF EXISTS public.admin_list_user_contacts();

-- 5) 트리거/기타 함수도 private 헬퍼 사용하도록 정리
DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP FUNCTION IF EXISTS public.is_room_manager(uuid, uuid);

-- 6) schedule_entries: 원본은 본인 행만, 공용 노출은 마스킹 뷰로
DROP POLICY IF EXISTS schedule_entries_select ON public.schedule_entries;
CREATE POLICY schedule_entries_select_self ON public.schedule_entries FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE VIEW public.schedule_entries_public AS
  SELECT e.id, e.day_idx, e.period_id, e.room_id, e.kind, e.label,
    CASE
      WHEN e.user_id = auth.uid()
        OR private.has_role(auth.uid(), 'admin')
        OR (e.room_id IS NOT NULL AND private.is_room_manager(auth.uid(), e.room_id))
      THEN e.user_id
      ELSE NULL
    END AS user_id
  FROM public.schedule_entries e
  WHERE auth.uid() IS NOT NULL
    AND (e.user_id = auth.uid() OR e.room_id IS NOT NULL);

REVOKE ALL ON public.schedule_entries_public FROM PUBLIC, anon;
GRANT SELECT ON public.schedule_entries_public TO authenticated;