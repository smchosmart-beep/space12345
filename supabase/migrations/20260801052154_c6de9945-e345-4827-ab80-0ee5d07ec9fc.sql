DROP VIEW IF EXISTS public.profiles_public;

DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;

CREATE POLICY profiles_select_all
ON public.profiles FOR SELECT TO authenticated
USING (true);

-- 컬럼 단위 차단: 이메일/접속시각은 일반 조회 불가
REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (id, name, avatar_url, verified_at, created_at, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- 관리자 전용 이메일 조회
CREATE OR REPLACE FUNCTION public.admin_list_user_contacts()
RETURNS TABLE(id uuid, email text, last_seen_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY SELECT p.id, p.email, p.last_seen_at FROM public.profiles p;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_user_contacts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_user_contacts() TO authenticated;