import { useEffect, useMemo, useState } from 'react'
import { ClipboardCheck } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { ChecklistDialog } from '@/components/dialogs'
import { useToast } from '@/components/ui/overlay'
import { TODAY_ISO } from '@/mocks'

const WINDOW_MINUTES = 10

/**
 * 오늘 확정 예약 중 종료 10분 전에 진입한 건이 있으면 체크리스트를 띄운다.
 * demo=true면 수동 트리거 버튼을 함께 노출한다 (러버블 이식 시 제거).
 */
export function ChecklistWatcher({ demo }: { demo?: boolean }) {
  const { reservations, rooms, periods, currentUser, updateReservation } = useApp()
  const toast = useToast()
  const [openId, setOpenId] = useState<string | null>(null)
  const [snoozed, setSnoozed] = useState<string[]>([])

  const todayConfirmed = useMemo(
    () =>
      reservations.filter(
        (r) =>
          r.userId === currentUser?.id &&
          r.date === TODAY_ISO &&
          r.status === 'confirmed' &&
          !r.checklistDoneAt,
      ),
    [reservations, currentUser?.id],
  )

  useEffect(() => {
    const tick = () => {
      const now = new Date()
      for (const r of todayConfirmed) {
        if (snoozed.includes(r.id)) continue
        const lastPeriodId = r.periodIds[r.periodIds.length - 1]
        const end = periods.find((p) => p.id === lastPeriodId)?.endTime
        if (!end) continue
        const [h, m] = end.split(':').map(Number)
        const endAt = new Date(now)
        endAt.setHours(h, m, 0, 0)
        const diffMin = (endAt.getTime() - now.getTime()) / 60000
        if (diffMin > 0 && diffMin <= WINDOW_MINUTES) {
          setOpenId(r.id)
          return
        }
      }
    }
    tick()
    const timer = setInterval(tick, 30000)
    return () => clearInterval(timer)
  }, [todayConfirmed, periods, snoozed])

  const target = reservations.find((r) => r.id === openId) ?? null
  const room = rooms.find((r) => r.id === target?.roomId) ?? null

  return (
    <>
      {demo && todayConfirmed.length > 0 && !openId && (
        <button
          onClick={() => setOpenId(todayConfirmed[0].id)}
          className="fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-xs font-semibold text-ink-600 shadow-md transition-all duration-200 hover:-translate-y-0.5 active:scale-95 lg:bottom-6"
        >
          <ClipboardCheck size={15} className="text-brand-500" />
          체크리스트 미리보기
        </button>
      )}

      <ChecklistDialog
        open={!!target && !!room}
        roomName={room?.name ?? ''}
        items={room?.checklist ?? []}
        onLater={() => {
          if (target) {
            setSnoozed((prev) => [...prev, target.id])
            setTimeout(() => setSnoozed((prev) => prev.filter((id) => id !== target.id)), 180000)
          }
          setOpenId(null)
        }}
        onComplete={() => {
          if (target) updateReservation(target.id, { checklistDoneAt: new Date().toISOString() })
          setOpenId(null)
          toast('정리 확인이 기록되었어요. 감사합니다!')
        }}
      />
    </>
  )
}
