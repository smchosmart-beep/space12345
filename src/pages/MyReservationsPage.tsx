import { useState } from 'react'
import { CalendarX2, CheckCircle2, CircleAlert, Clock3, Wrench } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useNav } from '@/context/NavContext'
import {
  Button,
  CardSkeletonList,
  EmptyState,
  FilterChips,
  PageHeader,
  StatusBadge,
} from '@/components/ui/primitives'
import { ConfirmDialog, IssueReportDialog } from '@/components/dialogs'
import { useToast } from '@/components/ui/overlay'
import { formatKoreanDate } from '@/lib/utils'
import { TODAY_ISO } from '@/mocks'
import type { Reservation } from '@/types'

type Tab = 'upcoming' | 'past' | 'waiting'

export function MyReservationsPage() {
  const {
    reservations,
    currentUser,
    rooms,
    updateReservation,
    clearSlotOverride,
    createIssue,
    bootLoading,
  } = useApp()
  const { navigate } = useNav()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('upcoming')
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null)
  const [issueTarget, setIssueTarget] = useState<Reservation | null>(null)

  const mine = reservations.filter((r) => r.userId === currentUser?.id)
  const rows = mine.filter((r) => {
    if (tab === 'upcoming') return r.date >= TODAY_ISO && r.status === 'confirmed'
    if (tab === 'waiting') return r.status === 'pending' || r.status === 'rejected'
    return r.date < TODAY_ISO || r.status === 'cancelled'
  })

  const confirmCancel = () => {
    if (!cancelTarget) return
    for (const pid of cancelTarget.periodIds) {
      clearSlotOverride(`${cancelTarget.roomId}_${cancelTarget.date}_${pid}`)
    }
    updateReservation(cancelTarget.id, { status: 'cancelled' })
    toast('예약을 취소했어요.')
    setCancelTarget(null)
  }

  const emptyCopy: Record<Tab, { title: string; description: string }> = {
    upcoming: {
      title: '예정된 예약이 없어요',
      description: '특별실 목록에서 비어 있는 교시를 찾아 바로 잡아 보세요.',
    },
    past: {
      title: '지난 예약이 아직 없어요',
      description: '사용을 마친 예약은 여기에 기록으로 남습니다.',
    },
    waiting: {
      title: '대기 중인 신청이 없어요',
      description: '승인제 공간에 신청하면 처리 상황을 여기서 확인할 수 있어요.',
    },
  }

  return (
    <>
      <PageHeader title="내 예약" description="예약한 공간과 신청 상태를 한곳에서 확인하세요." />

      <div className="mb-6">
        <FilterChips<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: '예정' },
            { value: 'past', label: '지난' },
            { value: 'waiting', label: '대기 · 반려' },
          ]}
        />
      </div>

      {bootLoading ? (
        <CardSkeletonList count={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<CalendarX2 size={28} />}
          title={emptyCopy[tab].title}
          description={emptyCopy[tab].description}
          action={<Button onClick={() => navigate('/rooms')}>특별실 둘러보기</Button>}
        />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <p className="text-base font-bold text-ink-900">{r.roomName}</p>
                    <StatusBadge status={r.status} />
                    {r.date < TODAY_ISO && r.status === 'confirmed' && !r.checklistDoneAt && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                        <CircleAlert size={13} /> 체크리스트 미완료
                      </span>
                    )}
                    {r.checklistDoneAt && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-brand-600">
                        <CheckCircle2 size={13} /> 정리 완료
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-500">
                    <Clock3 size={14} />
                    {formatKoreanDate(r.date)} · {r.periodLabels.join(', ')}
                  </p>
                  <p className="mt-1 truncate text-sm text-ink-700">{r.purpose}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {r.status === 'confirmed' && r.date >= TODAY_ISO && (
                    <Button variant="danger" onClick={() => setCancelTarget(r)}>
                      취소
                    </Button>
                  )}
                  {r.status === 'pending' && (
                    <Button variant="ghost" onClick={() => setCancelTarget(r)}>
                      신청 취소
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => setIssueTarget(r)}>
                    <Wrench size={14} /> 이슈
                  </Button>
                  <Button variant="subtle" onClick={() => navigate(`/rooms/${r.roomId}`)}>
                    시간표
                  </Button>
                </div>
              </div>

              {r.status === 'rejected' && r.rejectReason && (
                <div className="mt-4 rounded-2xl bg-rose-50 p-4">
                  <p className="text-xs font-semibold text-rose-700">반려 사유</p>
                  <p className="mt-1 text-sm leading-relaxed text-rose-600">{r.rejectReason}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!cancelTarget}
        title="예약을 취소할까요?"
        description="취소하면 해당 시간이 다시 예약 가능 상태가 됩니다."
        confirmLabel="예약 취소"
        danger
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />

      <IssueReportDialog
        open={!!issueTarget}
        room={rooms.find((r) => r.id === issueTarget?.roomId) ?? null}
        reservations={issueTarget ? [issueTarget] : []}
        onClose={() => setIssueTarget(null)}
        onSubmit={({ content, reservationId, attachmentName }) => {
          if (!issueTarget) return
          createIssue({
            id: `is_${Date.now()}`,
            roomId: issueTarget.roomId,
            roomName: issueTarget.roomName,
            reservationId,
            reporterId: currentUser!.id,
            reporterName: currentUser!.name,
            content,
            attachmentName,
            status: 'open',
            createdAt: new Date().toISOString(),
          })
          setIssueTarget(null)
          toast('담당 선생님에게 전달되었어요.')
        }}
      />
    </>
  )
}
