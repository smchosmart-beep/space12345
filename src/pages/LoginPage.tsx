import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/primitives'

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.6c0-1.6-.1-3.2-.4-4.6H24v9.1h12.4c-.5 2.9-2.2 5.4-4.6 7l7.6 5.9c4.4-4.1 6.7-10.1 6.7-17.4z"
      />
      <path
        fill="#FBBC05"
        d="M10.4 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.8-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.2 0 11.5-2 15.4-5.6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.8 2.3-6.3 0-11.7-3.7-13.6-9.1l-7.8 6.1C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  )
}

export function LoginPage() {
  const { signIn } = useApp()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const handle = (userId: string) => {
    setLoading(true)
    setError(false)
    setTimeout(() => {
      setLoading(false)
      signIn(userId)
    }, 700)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="surface p-8">
          <div className="mb-8 text-center">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 text-xl font-black text-white shadow-sm">
              S
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-ink-900">Space1234</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-500">
              교내 특별실, 이제 메신저로 묻지 말고
              <br />
              빈 시간을 바로 확인하고 잡으세요.
            </p>
          </div>

          <Button
            variant="outline"
            className="w-full py-3.5"
            onClick={() => handle('u1')}
            disabled={loading}
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-brand-500" />
            ) : (
              <GoogleMark />
            )}
            {loading ? '로그인 중…' : 'Google 계정으로 로그인'}
          </Button>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-rose-50 p-4">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-500" />
              <div>
                <p className="text-sm text-rose-600">로그인에 실패했어요.</p>
                <button
                  onClick={() => handle('u1')}
                  className="mt-1 text-xs font-semibold text-rose-700 underline"
                >
                  다시 시도
                </button>
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-xs leading-relaxed text-ink-400">
            교직원 인증 코드는 교무실에 문의해 주세요.
          </p>
        </div>

        <div className="mt-4 rounded-2xl bg-white/60 p-5">
          <p className="mb-2.5 text-[11px] font-bold text-ink-400">데모 계정 (러버블 이식 시 제거)</p>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'u1', label: '일반 교사' },
              { id: 'u3', label: '고정 사용자' },
              { id: 'u4', label: '관리자' },
              { id: 'u5', label: '미인증 계정' },
            ].map((d) => (
              <button
                key={d.id}
                onClick={() => handle(d.id)}
                className="rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-ink-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:text-brand-600 hover:shadow-md active:scale-95"
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
