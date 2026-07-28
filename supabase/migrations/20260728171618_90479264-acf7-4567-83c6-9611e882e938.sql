-- 1) 기존 admin 백필
UPDATE public.profiles
SET verified_at = now()
WHERE verified_at IS NULL
  AND id IN (SELECT user_id FROM public.user_roles WHERE role = 'admin');

-- 2) handle_new_user: 부트스트랩 admin이면 verified_at도 같이 채움
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  bootstrap_email text;
  is_bootstrap boolean := false;
BEGIN
  SELECT value INTO bootstrap_email FROM public.app_settings WHERE key = 'bootstrap_admin_email';
  IF bootstrap_email IS NOT NULL AND lower(bootstrap_email) = lower(NEW.email) THEN
    is_bootstrap := true;
  END IF;

  INSERT INTO public.profiles (id, name, email, avatar_url, verified_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url',
    CASE WHEN is_bootstrap THEN now() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'teacher')
  ON CONFLICT (user_id, role) DO NOTHING;

  IF is_bootstrap THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

-- 3) user_roles에 admin 역할이 추가되면 profiles.verified_at 자동 채움
CREATE OR REPLACE FUNCTION public.auto_verify_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.role = 'admin' THEN
    UPDATE public.profiles
    SET verified_at = now()
    WHERE id = NEW.user_id AND verified_at IS NULL;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_auto_verify_admin ON public.user_roles;
CREATE TRIGGER trg_auto_verify_admin
AFTER INSERT ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.auto_verify_admin();