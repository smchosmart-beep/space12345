import { useMemo, useState } from 'react'
import {
  CalendarCheck2,
  CalendarRange,
  ChevronRight,
  Clock3,
  DoorOpen,
  Hourglass,
  Wrench,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useNav } from '@/context/NavContext'
import {
  Button,
  CardSkeletonList,
  EmptyState,
  PageHeader,
  Section,
  Skeleton,
  StatusBadge,
} from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/dialogs'
import { useToast } from '@/components/ui/overlay'
import { TODAY_ISO, THIS_WEEK_START } from '@/mocks'
import { formatKoreanDate } from '@/lib/utils'
import type { Reservation } from '@/types'

export function TodayPage() {
  const {
    currentUser,
    reservations,
    rooms,
    periods,
    getSlots,
    updateSlot,
    clearSlotOverride,
    updateReservation,
    pendingRequests,
    issueReports,
    scheduleEntries,
    bootLoading,
  } = useApp()
  const { navigate } = useNav()
  const toast = useToast()
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null)
  const [releaseSlotId, setReleaseSlotId] = useState<string | null>(null)

  const slots = getSlots(THIS_WEEK_START) ?? []

  const myToday = reservations.filter(
    (r) => r.userId === currentUser?.id && r.date === TODAY_ISO && r.status === 'confirmed',
  )
  const myPending = reservations.filter(
    (r) => r.userId === currentUser?.id && r.date === TODAY_ISO && r.status === 'pending',
  )

  const remainingByRoom = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const s of slots) {
      if (s.date !== TODAY_ISO) continue
      if (s.status !== 'available' && s.status !== 'released') continue
      const label = periods.find((p) => p.id === s.periodId)?.label ?? ''
      map.set(s.roomId, [...(map.get(s.roomId) ?? []), label])
    }
    return map
  }, [slots, periods])

  const hasSchedule = scheduleEntries.some((e) => e.userId === currentUser?.id)

  /** 담당자가 오늘 고정으로 잡고 있는 시간 — 안 쓰면 반납할 수 있다 */
  const myFixedToday = slots.filter(
    (s) =>
      s.date === TODAY_ISO &&
      s.fixedOwnerId === currentUser?.id &&
      (s.status === 'fixed' || s.status === 'released'),
  )

  const isManager = currentUser?.role === 'roomManager' || currentUser?.role === 'admin'
  const myPendingCount = pendingRequests.filter(
    (r) => r.status === 'pending' && currentUser?.managedRoomIds.includes(r.roomId),
  ).length
  const myOpenIssues = issueReports.filter(
    (i) => i.status === 'open' && currentUser?.managedRoomIds.includes(i.roomId),
  ).length

  const openSlotFor = (roomId: string, periodLabel: string) => {
    const period = periods.find((p) => p.label === periodLabel)
    navigate(`/rooms/${roomId}?date=${TODAY_ISO}&period=${period?.id ?? ''}`)
  }

  const confirmCancel = () => {
    if (!cancelTarget) return
    for (const pid of cancelTarget.periodIds) {
      clearSlotOverride(`${cancelTarget.roomId}_${cancelTarget.date}_${pid}`)
    }
    updateReservation(cancelTarget.id, { status: 'cancelled' })
    toast('예약을 취소했어요.')
    setCancelTarget(null)
  }

  const confirmRelease = () => {
    if (!releaseSlotId) return
    updateSlot(THIS_WEEK_START, releaseSlotId, { status: 'released' })
    toast('반납했어요. 다른 선생님이 이 시간을 예약할 수 있습니다.')
    setReleaseSlotId(null)
  }

  if (bootLoading) {
    return (
      <>
        <PageHeader title="오늘 현황" description={formatKoreanDate(TODAY_ISO)} />
        <CardSkeletonList count={2} />
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={`${currentUser?.name} 선생님, 안녕하세요`}
        description={`${formatKoreanDate(TODAY_ISO)} · 오늘 잡아 두신 공간이에요`}
      />

      {isManager && (myPendingCount > 0 || myOpenIssues > 0) && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          {myPendingCount > 0 && (
            <button
              onClick={() => navigate('/manage/requests')}
              className="surface surface-hover flex items-center justify-between p-6 text-left"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <Hourglass size={18} />
                </span>
                <span>
                  <span className="block text-sm font-bold text-ink-900">
                    승인 대기 {myPendingCount}건
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-500">담당 공간 신청을 확인해 주세요</span>
                </span>
              </span>
              <ChevronRight size={16} className="text-ink-400" />
            </button>
          )}
          {myOpenIssues > 0 && (
            <button
              onClick={() => navigate('/manage/reports')}
              className="surface surface-hover flex items-center justify-between p-6 text-left"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <Wrench size={18} />
                </span>
                <span>
                  <span className="block text-sm font-bold text-ink-900">
                    미조치 리포트 {myOpenIssues}건
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-500">기자재 고장 신고가 있어요</span>
                </span>
              </span>
              <ChevronRight size={16} className="text-ink-400" />
            </button>
          )}
        </div>
      )}

      {!hasSchedule && (
        <button
          onClick={() => navigate('/my/schedule')}
          className="surface surface-hover mb-6 flex w-full items-center justify-between p-6 text-left"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
              <CalendarRange size={18} />
            </span>
            <span>
              <span className="block text-sm font-bold text-ink-900">내 시간표를 먼저 채워 두세요</span>
              <span className="mt-0.5 block text-xs text-ink-500">
                수업과 일정을 넣어 두면 특별실 신청할 때 겹치는 시간을 미리 알려드려요
              </span>
            </span>
          </span>
          <ChevronRight size={16} className="text-ink-400" />
        </button>
      )}

      {myPending.length > 0 && (
        <div className="mb-6 rounded-2xl bg-amber-50 p-5">
          <p className="text-sm font-semibold text-amber-800">
            {myPending[0].roomName} {myPending[0].periodLabels.join(', ')} 신청이 승인 대기 중이에요.
          </p>
          <p className="mt-1 text-xs text-amber-700">담당 선생님이 확인하면 알림으로 알려드릴게요.</p>
        </div>
      )}

      <Section title="오늘 내 예약">
        {myToday.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck2 size={28} />}
            title="오늘 예약한 공간이 없어요"
            description="특별실 목록에서 비어 있는 시간을 찾아보세요. 선착순 공간은 클릭 한 번이면 바로 확정됩니다."
            action={<Button onClick={() => navigate('/rooms')}>특별실 둘러보기</Button>}
          />
        ) : (
          <div className="space-y-3">
            {myToday.map((r) => (
              <div key={r.id} className="surface flex flex-wrap items-center justify-between gap-4 p-6">
                <div>
                  <div className="flex items-center gap-2.5">
                    <p className="text-base font-bold text-ink-900">{r.roomName}</p>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-500">
                    <Clock3 size={14} />
                    {r.periodLabels.join(', ')} · {r.purpose}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="danger" onClick={() => setCancelTarget(r)}>
                    예약 취소
                  </Button>
                  <Button variant="subtle" onClick={() => navigate(`/rooms/${r.roomId}`)}>
                    시간표 보기
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {myFixedToday.length > 0 && (
        <Section title="오늘 내 고정 시간">
          <div className="space-y-3">
            {myFixedToday.map((slot) => {
              const room = rooms.find((r) => r.id === slot.roomId)
              const periodLabel = periods.find((p) => p.id === slot.periodId)?.label
              const released = slot.status === 'released'
              return (
                <div
                  key={slot.id}
                  className="surface flex flex-wrap items-center justify-between gap-4 p-6"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <p className="text-base font-bold text-ink-900">{room?.name}</p>
                      <StatusBadge status={released ? 'released' : 'fixed'} />
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-500">
                      <Clock3 size={14} />
                      {periodLabel} · {slot.fixedLabel}
                    </p>
                  </div>
                  {released ? (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        clearSlotOverride(slot.id)
                        toast('반납을 취소했어요.')
                      }}
                    >
                      반납 취소
                    </Button>
                  ) : (
                    <Button variant="ghost" onClick={() => setReleaseSlotId(slot.id)}>
                      공간 반납
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        </Section>
      )}

      <Section title="오늘 남은 자리">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const remaining = remainingByRoom.get(room.id) ?? []
            return (
              <div key={room.id} className="surface p-6">
                <button
                  onClick={() => navigate(`/rooms/${room.id}`)}
                  className="flex w-full items-start justify-between text-left"
                >
                  <div>
                    <p className="text-sm font-bold text-ink-900">{room.name}</p>
                    <p className="mt-0.5 text-xs text-ink-400">{room.location}</p>
                  </div>
                  <StatusBadge status={room.bookingMode} />
                </button>

                {!room.isActive ? (
                  <p className="mt-4 text-xs text-ink-400">현재 사용이 중지된 공간이에요.</p>
                ) : remaining.length === 0 ? (
                  <p className="mt-4 text-xs text-ink-400">오늘은 남은 자리가 없어요.</p>
                ) : (
                  <>
                    <p className="mt-4 text-xs font-semibold text-brand-600">
                      잔여 {remaining.length}교시
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {remaining.slice(0, 5).map((label) => (
                        <button
                          key={label}
                          onClick={() => openSlotFor(room.id, label)}
                          className="rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-semibold text-brand-700 transition-all duration-200 hover:bg-brand-100 active:scale-95"
                        >
                          {label}
                        </button>
                      ))}
                      {remaining.length > 5 && (
                        <span className="px-1 py-1.5 text-[11px] text-ink-400">
                          +{remaining.length - 5}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      {rooms.length === 0 && (
        <EmptyState
          icon={<DoorOpen size={28} />}
          title="등록된 특별실이 없어요"
          description="관리자 계정으로 공간을 먼저 등록해 주세요."
        />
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

      <ConfirmDialog
        open={!!releaseSlotId}
        title="오늘 이 시간을 반납할까요?"
        description="주간 고정 시간표는 그대로 두고 오늘 하루만 열립니다. 다시 눌러 되돌릴 수 있어요."
        confirmLabel="반납하기"
        onClose={() => setReleaseSlotId(null)}
        onConfirm={confirmRelease}
      />
    </>
  )
}
