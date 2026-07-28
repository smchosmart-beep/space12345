import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { lovable } from "@/integrations/lovable/index";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.2-.4-4.6H24v9.1h12.4c-.5 2.9-2.2 5.4-4.6 7l7.6 5.9c4.4-4.1 6.7-10.1 6.7-17.4z" />
      <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.4-5.6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.8 2.3-6.3 0-11.7-3.7-13.6-9.1l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        setError("로그인에 실패했어요. 다시 시도해 주세요.");
        setLoading(false);
      }
      // redirected=true 이면 페이지가 리다이렉트됨
      // tokens 반환 시 root에서 세션이 setSession되어 자동으로 다음 화면으로 이동
    } catch (e) {
      setError("로그인 중 오류가 발생했어요.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid place-items-center bg-canvas-50 px-6">
      <div className="w-full max-w-sm rounded-3xl bg-white shadow-md border border-canvas-200 p-8">
        <div className="text-center mb-6">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-500 grid place-items-center text-white font-bold text-xl mb-3">
            S
          </div>
          <h1 className="text-xl font-bold text-ink-900">Space1234</h1>
          <p className="text-sm text-ink-500 mt-1">학교 특별실 예약 시스템</p>
        </div>
        <Button
          onClick={handle}
          disabled={loading}
          className="w-full !bg-white !text-ink-900 border border-canvas-300 hover:!bg-canvas-100"
        >
          <span className="flex items-center gap-3 justify-center">
            <GoogleMark />
            {loading ? "이동 중..." : "Google 계정으로 계속하기"}
          </span>
        </Button>
        {error && (
          <div className="mt-4 flex items-start gap-2 text-sm text-red-600">
            <AlertTriangle size={16} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <p className="text-xs text-ink-400 mt-6 text-center">
          학교에서 발급받은 Google 계정으로 로그인해 주세요.
        </p>
      </div>
    </div>
  );
}
