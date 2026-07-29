
-- 1. notify: 외부 호출 완전 차단 (트리거는 SECURITY DEFINER로 계속 동작)
REVOKE EXECUTE ON FUNCTION public.notify(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;

-- 2. get_usage_stats: anon 차단 + admin 체크 삽입
REVOKE EXECUTE ON FUNCTION public.get_usage_stats(date, date) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.get_usage_stats(_from date, _to date)
 RETURNS TABLE(room_id uuid, room_name text, bucket text, reservation_count bigint, occupancy_rate numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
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
END;
$function$;

-- 3. 트리거 전용 함수: 외부 실행 권한 회수
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.on_reservation_decided() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.on_issue_created() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_verify_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 4. has_role, is_room_manager: anon 차단 (authenticated 유지)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_room_manager(uuid, uuid) FROM PUBLIC, anon;
