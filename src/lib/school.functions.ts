import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * 학교 인증코드 검증. app_settings는 관리자만 읽을 수 있으므로 서버에서 관리자 클라이언트로 조회.
 * 코드가 일치하면 호출자의 profiles.verified_at 을 갱신한다.
 */
export const verifySchoolCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ code: z.string().min(1).max(64) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: setting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "school_code")
      .maybeSingle();

    const expected = (setting?.value ?? "").trim();
    if (!expected || data.code.trim().toUpperCase() !== expected.toUpperCase()) {
      return { ok: false as const, reason: "invalid_code" };
    }

    const { error } = await context.supabase
      .from("profiles")
      .update({ verified_at: new Date().toISOString() })
      .eq("id", context.userId);
    if (error) return { ok: false as const, reason: error.message };

    return { ok: true as const };
  });

/** 관리자 전용: 새 학교 인증코드 발급 */
export const reissueSchoolCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const isAdmin = await context.supabase
      .rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin.error || !isAdmin.data) throw new Error("Forbidden");
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const value = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("app_settings")
      .upsert({ key: "school_code", value, updated_at: new Date().toISOString() });
    return { code: value };
  });
