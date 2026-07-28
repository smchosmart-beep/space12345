import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/overlay";
import { useServerFn } from "@tanstack/react-start";
import { verifySchoolCode } from "@/lib/school.functions";

export function VerifyPage() {
  const { currentUser, signOut, refreshCurrentUser } = useApp();
  const toast = useToast();
  const verifyFn = useServerFn(verifySchoolCode);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [fails, setFails] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submit = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    setError("");
    try {
      const res = await verifyFn({ data: { code } });
      if (res.ok) {
        toast("인증이 완료되었어요. 반가워요!");
        await refreshCurrentUser();
      } else {
        const nextFails = fails + 1;
        setFails(nextFails);
        setError("코드가 일치하지 않아요.");
        if (nextFails >= 3) {
          setCooldown(30);
          toast("여러 번 실패했어요. 30초 후 다시 시도해 주세요.");
        }
      }
    } catch (e) {
      setError("인증 중 오류가 발생했어요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid place-items-center bg-canvas-50 px-6">
      <div className="w-full max-w-sm rounded-3xl bg-white shadow-md border border-canvas-200 p-8">
        <div className="text-center mb-6">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-100 grid place-items-center text-brand-700 mb-3">
            <ShieldCheck size={24} />
          </div>
          <h1 className="text-lg font-bold text-ink-900">학교 인증 코드</h1>
          <p className="text-sm text-ink-500 mt-1">
            {currentUser?.name} 선생님, 학교에서 안내받은 6자리 코드를 입력해 주세요.
          </p>
        </div>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="w-full rounded-xl border border-canvas-300 px-4 py-3 text-center font-mono text-lg tracking-widest focus:outline-none focus:border-brand-500"
          placeholder="ABC123"
          maxLength={16}
          disabled={loading || cooldown > 0}
        />
        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        {cooldown > 0 && <p className="text-sm text-ink-500 mt-2">{cooldown}초 후 다시 시도할 수 있어요.</p>}
        <Button onClick={submit} disabled={loading || cooldown > 0 || !code} className="w-full mt-4">
          {loading ? "확인 중..." : "인증하기"}
        </Button>
        <button
          onClick={signOut}
          className="w-full text-sm text-ink-500 hover:text-ink-700 mt-4"
        >
          다른 계정으로 로그인
        </button>
      </div>
    </div>
  );
}
