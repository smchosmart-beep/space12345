import { useMemo, useState } from 'react'
import { Inbox, Users2 } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import {
  Button,
  CardSkeletonList,
  EmptyState,
  FilterChips,
  PageHeader,
  Select,
  StatusBadge,
} from '@/components/ui/primitives'
import { RejectDialog } from '@/components/dialogs'
import { useToast } from '@/components/ui/overlay'
import { formatKoreanDate, relativeTime } from '@/lib/utils'
import type { Reservation } from '@/types'

export function ManageRequestsPage() {
  const { pendingRequests, decideRequest, currentUser, rooms, bootLoading } = useApp()
  const toast = useToast()
  const [roomFilter, setRoomFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'pending' | 'decided'>('pending')
  const [rejectTarget, setRejectTarget] = useState<Reservation | null>(null)

  const managedRooms = rooms.filter((r) => currentUser?.managedRoomIds.includes(r.id))

  const rows = pendingRequests.filter((r) => {
    if (!currentUser?.managedRoomIds.includes(r.roomId)) return false
    if (roomFilter !== 'all' && r.roomId !== roomFilter) return false
    return statusFilter === 'pending' ? r.status === 'pending' : r.status !== 'pending'
  })

  /** 같은 공간·날짜·교시 신청을 묶는다 */
  const groups = useMemo(() => {
    const map = new Map<string, Reservation[]>()
    for (const r of rows) {
      const key = `${r.roomId}_${r.date}_${r.periodIds.join('-')}`
      map.set(key, [...(map.get(key) ?? []), r])
    }
    return [...map.entries()]
  }, [rows])

  if (managedRooms.length === 0) {
    return (
      <>
        <PageHeader title="승인 대기함" />
        <EmptyState
          icon={<Inbox size={28} />}
          title="고정으로 쓰는 공간이 없어요"
          description="관리자가 공간을 배정하면 이 화면에서 신청을 처리할 수 있습니다."
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="승인 대기함"
        description="내가 쓰는 공간에 들어온 사용 신청을 확인하고 처리하세요."
        actions={
          <Select
            value={roomFilter}
            onChange={setRoomFilter}
            options={[
              { value: 'all', label: '내 공간 전체' },
              ...managedRooms.map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
        }
      />

      <div className="mb-6">
        <FilterChips
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'pending' as const, label: '대기' },
            { value: 'decided' as const, label: '처리됨' },
          ]}
        />
      </div>

      {bootLoading ? (
        <CardSkeletonList count={3} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<Inbox size={28} />}
          title={statusFilter === 'pending' ? '처리할 요청이 없어요' : '처리한 요청이 아직 없어요'}
          description="새 신청이 들어오면 알림으로 알려드릴게요."
        />
      ) : (
        <div className="space-y-6">
          {groups.map(([key, items]) => (
            <div key={key}>
              {items.length > 1 && (
                <div className="mb-2.5 flex items-center gap-2 px-1">
                  <Users2 size={14} className="text-amber-600" />
                  <p className="text-sm font-bold text-amber-700">
                    {items[0].roomName} {formatKoreanDate(items[0].date)}{' '}
                    {items[0].periodLabels.join(', ')} · 경쟁 {items.length}건
                  </p>
                </div>
              )}
              <div className="space-y-3">
                {items.map((r) => (
                  <div key={r.id} className="surface p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="text-base font-bold text-ink-900">{r.userName} 선생님</p>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="mt-1.5 text-sm text-ink-500">
                          {r.roomName} · {formatKoreanDate(r.date)} {r.periodLabels.join(', ')}
                        </p>
                        <p className="mt-1 text-sm text-ink-700">{r.purpose}</p>
                        <p className="mt-2 text-xs text-ink-400">
                          {relativeTime(r.createdAt)} 신청
                          {r.headcount ? ` · ${r.headcount}명` : ''}
                        </p>
                        {r.rejectReason && (
                          <div className="mt-3 rounded-2xl bg-rose-50 p-4">
                            <p className="text-xs leading-relaxed text-rose-600">{r.rejectReason}</p>
                          </div>
                        )}
                      </div>

                      {r.status === 'pending' && (
                        <div className="flex gap-2">
                          <Button variant="danger" onClick={() => setRejectTarget(r)}>
                            반려
                          </Button>
                          <Button
                            onClick={() => {
                              decideRequest(r.id, 'approved')
                              const others = items.filter((i) => i.id !== r.id && i.status === 'pending')
                              toast(
                                others.length > 0
                                  ? `승인했어요. 같은 시간 신청 ${others.length}건은 반려 후보로 남습니다.`
                                  : '승인했어요. 신청자에게 알림이 갑니다.',
                              )
                            }}
                          >
                            승인
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <RejectDialog
        open={!!rejectTarget}
        request={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={(reason) => {
          if (!rejectTarget) return
          decideRequest(rejectTarget.id, 'rejected', reason)
          toast('반려했어요. 사유가 신청자에게 전달됩니다.')
          setRejectTarget(null)
        }}
      />
    </>
  )
}
