import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/overlay'

export function VerifyPage() {
  const { currentUser, verifyCode, signOut, schoolCode } = useApp()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [fails, setFails] = useState(0)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => c - 1), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const submit = () => {
    if (cooldown > 0) return
    setLoading(true)
    setTimeout(() => {
      setLoading(false)
      if (verifyCode(code)) {
        toast('인증이 완료되었어요. 반갑습니다!')
        return
      }
      const next = fails + 1
      setFails(next)
      if (next >= 3) {
        setCooldown(30)
        setFails(0)
        setError('3회 연속 실패했어요. 30초 후 다시 시도할 수 있습니다.')
      } else {
        setError('인증 코드가 올바르지 않아요. 교무실에서 받은 코드를 확인해 주세요.')
      }
    }, 500)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="surface p-8">
          <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
            <ShieldCheck size={24} />
          </span>
          <h1 className="text-center text-xl font-bold text-ink-900">교직원 인증</h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-ink-500">
            최초 1회만 인증하면 됩니다.
            <br />
            교무실에서 공유한 학교 인증 코드를 입력해 주세요.
          </p>

          <div className="mt-6 rounded-2xl bg-ink-100/60 px-4 py-3 text-center">
            <p className="text-xs text-ink-400">로그인된 계정</p>
            <p className="mt-0.5 text-sm font-semibold text-ink-700">{currentUser?.email}</p>
          </div>

          <div className="mt-5">
            <input
              className="field text-center text-lg font-bold tracking-[0.3em]"
              placeholder="ABC123"
              maxLength={6}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase())
                setError('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              autoFocus
            />
            {error && <p className="mt-2 text-xs leading-relaxed text-rose-600">{error}</p>}
          </div>

          <Button
            className="mt-4 w-full py-3.5"
            onClick={submit}
            disabled={code.length < 4 || loading || cooldown > 0}
          >
            {loading ? '확인 중…' : cooldown > 0 ? `${cooldown}초 후 재시도` : '인증하기'}
          </Button>

          <button
            onClick={signOut}
            className="mt-5 w-full text-center text-xs font-semibold text-ink-400 transition-colors duration-200 hover:text-ink-700"
          >
            다른 계정으로 로그인
          </button>
        </div>

        <p className="mt-4 text-center text-[11px] text-ink-400">
          데모 코드: <span className="font-bold text-ink-500">{schoolCode}</span>
        </p>
      </div>
    </div>
  )
}
