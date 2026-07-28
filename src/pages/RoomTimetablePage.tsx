import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Info, LayoutGrid, MapPin, TriangleAlert, Users2, Wrench } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useNav } from '@/context/NavContext'
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  StatusBadge,
} from '@/components/ui/primitives'
import { Dialog, useToast } from '@/components/ui/overlay'
import {
  TimetableGrid,
  TimetableSkeleton,
  WeekNavigator,
} from '@/components/timetable/TimetableGrid'
import { CalendarView } from '@/components/timetable/CalendarView'
import { ConfirmDialog, IssueReportDialog, ReservationDialog } from '@/components/dialogs'
import type { Reservation, Slot } from '@/types'
import { addDays, cn, formatKoreanDate, startOfWeek, toISODate, weekDates, WEEKDAY_LABELS } from '@/lib/utils'
import { buildConflictKeys, detectConflicts } from '@/lib/conflicts'
import { TODAY_ISO, THIS_WEEK_START } from '@/mocks'

type ViewMode = 'timetable' | 'calendar'

export function RoomTimetablePage() {
  const {
    rooms,
    periods,
    currentUser,
    getSlots,
    updateSlot,
    createReservation,
    reservations,
    createIssue,
    clearSlotOverride,
    scheduleEntries,
    bootLoading,
  } = useApp()
  const { params, path, navigate } = useNav()
  const toast = useToast()

  const roomId = params.roomId ?? ''
  const room = rooms.find((r) => r.id === roomId) ?? null

  const search = useMemo(() => new URLSearchParams(path.split('?')[1] ?? ''), [path])

  const [viewMode, setViewMode] = useState<ViewMode>('timetable')
  const [weekStart, setWeekStart] = useState(THIS_WEEK_START)
  const [month, setMonth] = useState(TODAY_ISO.slice(0, 7))
  const [selectedDate, setSelectedDate] = useState(search.get('date') ?? TODAY_ISO)
  const [focusDayIdx, setFocusDayIdx] = useState(0)
  const [loading, setLoading] = useState(true)
  const [errored, setErrored] = useState(false)

  const [dialogSlot, setDialogSlot] = useState<Slot | null>(null)
  const [conflictError, setConflictError] = useState<string | null>(null)
  const [detailSlot, setDetailSlot] = useState<Slot | null>(null)
  const [releaseSlot, setReleaseSlot] = useState<Slot | null>(null)
  const [undoSlot, setUndoSlot] = useState<Slot | null>(null)
  const [issueOpen, setIssueOpen] = useState(false)

  const slots = getSlots(weekStart) ?? []
  const roomSlots = slots.filter((s) => s.roomId === roomId)

  const dates = weekDates(weekStart)

  /** 내 시간표상 '수업 외 일정'이 있는 칸 — 그리드에 미리 표시한다 */
  const conflictKeys = useMemo(
    () => buildConflictKeys(scheduleEntries, currentUser?.id ?? '', dates, roomId),
    [scheduleEntries, currentUser?.id, weekStart, roomId],
  )

  /** 지금 열려 있는 예약 다이얼로그의 겹침 목록 */
  const dialogConflicts = useMemo(() => {
    if (!dialogSlot || !currentUser) return []
    return detectConflicts({
      entries: scheduleEntries,
      reservations,
      periods,
      userId: currentUser.id,
      date: dialogSlot.date,
      periodId: dialogSlot.periodId,
      roomId,
    })
  }, [dialogSlot, currentUser, scheduleEntries, reservations, periods, roomId])

  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => setLoading(false), 450)
    return () => clearTimeout(t)
  }, [roomId, weekStart])

  // 대시보드에서 특정 교시 칩으로 진입한 경우 곧바로 예약 다이얼로그를 연다
  useEffect(() => {
    const periodId = search.get('period')
    const date = search.get('date')
    if (!periodId || !date || loading) return
    const target = roomSlots.find((s) => s.date === date && s.periodId === periodId)
    if (target && (target.status === 'available' || target.status === 'released')) {
      setDialogSlot(target)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading])

  if (!room) {
    return (
      <EmptyState
        icon={<TriangleAlert size={28} />}
        title="공간을 찾을 수 없어요"
        description="삭제되었거나 주소가 잘못되었을 수 있어요."
        action={<Button onClick={() => navigate('/rooms')}>특별실 목록으로</Button>}
      />
    )
  }

  const period = dialogSlot ? periods.find((p) => p.id === dialogSlot.periodId) ?? null : null

  const handleSlotClick = (slot: Slot) => {
    setConflictError(null)
    const isOwner = slot.fixedOwnerId === currentUser?.id

    // 고정 사용자 본인이 자기 시간을 눌렀을 때는 예약이 아니라 반납/되돌리기
    if (slot.status === 'fixed' && isOwner) {
      setReleaseSlot(slot)
      return
    }
    if (slot.status === 'released' && isOwner) {
      setUndoSlot(slot)
      return
    }
    if (slot.status === 'available' || slot.status === 'released') {
      setDialogSlot(slot)
      return
    }
    setDetailSlot(slot)
  }

  const submitReservation = ({ purpose, headcount }: { purpose: string; headcount: number }) => {
    if (!dialogSlot) return
    // 동시 예약 충돌 시뮬레이션: 이미 상태가 바뀐 슬롯이면 에러
    const fresh = (getSlots(weekStart) ?? []).find((s) => s.id === dialogSlot.id)
    if (fresh && fresh.status !== 'available' && fresh.status !== 'released') {
      setConflictError('방금 다른 선생님이 이 시간을 예약했어요. 시간표를 확인하고 다시 선택해 주세요.')
      return
    }

    const label = periods.find((p) => p.id === dialogSlot.periodId)?.label ?? ''
    const isApproval = room.bookingMode === 'approval'

    const reservation: Reservation = {
      id: `rv_${Date.now()}`,
      roomId: room.id,
      roomName: room.name,
      date: dialogSlot.date,
      periodIds: [dialogSlot.periodId],
      periodLabels: [label],
      userId: currentUser!.id,
      userName: currentUser!.name,
      purpose,
      headcount,
      status: isApproval ? 'pending' : 'confirmed',
      createdAt: new Date().toISOString(),
      checklistDoneAt: null,
    }

    createReservation(reservation)
    updateSlot(weekStart, dialogSlot.id, {
      status: isApproval ? 'pending' : 'reserved',
      reservationId: reservation.id,
      reservedByName: currentUser!.name,
      purpose,
      pendingCount: isApproval ? (dialogSlot.pendingCount ?? 0) + 1 : undefined,
    })

    toast(
      isApproval
        ? '신청했어요. 담당 선생님 승인 후 확정됩니다.'
        : `${room.name} ${label} 예약이 확정되었어요.`,
    )
    setDialogSlot(null)
  }

  const confirmRelease = () => {
    if (!releaseSlot) return
    updateSlot(weekStart, releaseSlot.id, { status: 'released' })
    toast('반납했어요. 이 날짜만 다른 선생님이 예약할 수 있습니다.')
    setReleaseSlot(null)
  }

  const confirmUndoRelease = () => {
    if (!undoSlot) return
    clearSlotOverride(undoSlot.id)
    toast('반납을 취소했어요. 다시 고정 시간으로 돌아갑니다.')
    setUndoSlot(null)
  }


  return (
    <>
      <PageHeader
        title={room.name}
        description={
          room.managerName
            ? `${room.location} · 정원 ${room.capacity}명 · 고정 사용자 ${room.managerName} 선생님`
            : `${room.location} · 정원 ${room.capacity}명 · 고정 사용자 없음`
        }
        actions={
          <>
            <StatusBadge status={room.bookingMode} className="px-3 py-2" />
            <Button variant="ghost" onClick={() => setIssueOpen(true)}>
              <Wrench size={15} /> 이슈 신고
            </Button>
          </>
        }
      />

      {room.managerName ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-white px-5 py-4 shadow-sm">
          <Info size={16} className="mt-0.5 shrink-0 text-brand-500" />
          <p className="text-sm leading-relaxed text-ink-600">
            회색 칸은 {room.managerName} 선생님이 매주 쓰는 시간이에요. 흰 칸과 점선 칸(반납된 자리)만
            예약할 수 있습니다.
          </p>
        </div>
      ) : (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-white px-5 py-4 shadow-sm">
          <Info size={16} className="mt-0.5 shrink-0 text-brand-500" />
          <p className="text-sm leading-relaxed text-ink-600">
            고정으로 쓰는 선생님이 없는 공간이라 모든 교시가 열려 있어요.
          </p>
        </div>
      )}

      {room.openIssueCount > 0 && (
        <div className="mb-5 flex items-center gap-2.5 rounded-2xl bg-rose-50 px-5 py-4">
          <Wrench size={16} className="shrink-0 text-rose-500" />
          <p className="text-sm text-rose-700">
            조치 대기 중인 기자재 이슈가 {room.openIssueCount}건 있어요.
          </p>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-white p-1 shadow-sm">
          {(
            [
              { key: 'timetable' as const, label: '타임테이블', icon: <LayoutGrid size={14} /> },
              { key: 'calendar' as const, label: '캘린더', icon: <CalendarDays size={14} /> },
            ]
          ).map((v) => (
            <button
              key={v.key}
              onClick={() => setViewMode(v.key)}
              className={cn(
                'flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95',
                viewMode === v.key ? 'bg-brand-500 text-white shadow-sm' : 'text-ink-500 hover:text-ink-900',
              )}
            >
              {v.icon}
              {v.label}
            </button>
          ))}
        </div>

        {viewMode === 'timetable' && (
          <WeekNavigator
            weekStart={weekStart}
            onPrev={() => setWeekStart(toISODate(addDays(new Date(weekStart), -7)))}
            onNext={() => setWeekStart(toISODate(addDays(new Date(weekStart), 7)))}
            onToday={() => setWeekStart(toISODate(startOfWeek(new Date(TODAY_ISO))))}
          />
        )}
      </div>

      {/* 모바일 요일 선택 */}
      {viewMode === 'timetable' && (
        <div className="mb-3 flex gap-1.5 lg:hidden">
          {dates.map((d, i) => (
            <button
              key={d}
              onClick={() => setFocusDayIdx(i)}
              className={cn(
                'flex-1 rounded-2xl py-2.5 text-xs font-semibold transition-all duration-200 active:scale-95',
                focusDayIdx === i ? 'bg-brand-500 text-white shadow-sm' : 'bg-white text-ink-500 shadow-sm',
              )}
            >
              {WEEKDAY_LABELS[i]}
            </button>
          ))}
        </div>
      )}

      {errored ? (
        <ErrorState onRetry={() => setErrored(false)} message="시간표를 불러오지 못했어요" />
      ) : loading || bootLoading ? (
        <TimetableSkeleton />
      ) : viewMode === 'timetable' ? (
        <>
          <div className="hidden lg:block">
            <TimetableGrid
              slots={roomSlots}
              periods={periods}
              weekStart={weekStart}
              currentUserId={currentUser?.id ?? ''}
              todayIso={TODAY_ISO}
              conflictKeys={conflictKeys}
              onSlotClick={handleSlotClick}
            />
          </div>
          <div className="lg:hidden">
            <TimetableGrid
              slots={roomSlots}
              periods={periods}
              weekStart={weekStart}
              currentUserId={currentUser?.id ?? ''}
              todayIso={TODAY_ISO}
              focusedDate={dates[focusDayIdx]}
              conflictKeys={conflictKeys}
              onSlotClick={handleSlotClick}
            />
          </div>
        </>
      ) : (
        <CalendarView
          slots={roomSlots}
          periods={periods}
          month={month}
          selectedDate={selectedDate}
          todayIso={TODAY_ISO}
          currentUserId={currentUser?.id ?? ''}
          onMonthChange={setMonth}
          onDateSelect={setSelectedDate}
          onSlotClick={handleSlotClick}
        />
      )}

      <ReservationDialog
        open={!!dialogSlot}
        room={room}
        slot={dialogSlot}
        period={period}
        conflictError={conflictError}
        conflicts={dialogConflicts}
        onOpenSchedule={() => navigate('/my/schedule')}
        onClose={() => setDialogSlot(null)}
        onSubmit={submitReservation}
      />

      <ConfirmDialog
        open={!!releaseSlot}
        title={`${releaseSlot ? formatKoreanDate(releaseSlot.date) : ''} 이 시간을 반납할까요?`}
        description="주간 고정 시간표는 그대로 두고 이 날짜만 열립니다. 출장이나 행사로 자리를 비울 때 쓰세요."
        confirmLabel="반납하기"
        onClose={() => setReleaseSlot(null)}
        onConfirm={confirmRelease}
      />

      <ConfirmDialog
        open={!!undoSlot}
        title="반납을 취소할까요?"
        description="이 시간이 다시 선생님의 고정 시간으로 돌아갑니다. 이미 다른 선생님이 예약했다면 되돌릴 수 없어요."
        confirmLabel="되돌리기"
        onClose={() => setUndoSlot(null)}
        onConfirm={confirmUndoRelease}
      />

      <SlotDetailDialog
        slot={detailSlot}
        roomName={room.name}
        periodLabel={periods.find((p) => p.id === detailSlot?.periodId)?.label ?? ''}
        onClose={() => setDetailSlot(null)}
        onReport={() => {
          setDetailSlot(null)
          setIssueOpen(true)
        }}
      />

      <IssueReportDialog
        open={issueOpen}
        room={room}
        reservations={reservations.filter((r) => r.roomId === room.id && r.userId === currentUser?.id)}
        onClose={() => setIssueOpen(false)}
        onSubmit={({ content, reservationId, attachmentName }) => {
          createIssue({
            id: `is_${Date.now()}`,
            roomId: room.id,
            roomName: room.name,
            reservationId,
            reporterId: currentUser!.id,
            reporterName: currentUser!.name,
            content,
            attachmentName,
            status: 'open',
            createdAt: new Date().toISOString(),
          })
          setIssueOpen(false)
          toast('담당 선생님에게 전달되었어요.')
        }}
      />
    </>
  )
}

function SlotDetailDialog({
  slot,
  roomName,
  periodLabel,
  onClose,
  onReport,
}: {
  slot: Slot | null
  roomName: string
  periodLabel: string
  onClose: () => void
  onReport: () => void
}) {
  if (!slot) return null
  return (
    <Dialog
      open={!!slot}
      onClose={onClose}
      title={`${roomName} ${periodLabel}`}
      description={formatKoreanDate(slot.date)}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            닫기
          </Button>
          <Button variant="subtle" onClick={onReport}>
            <Wrench size={14} /> 이슈 신고
          </Button>
        </>
      }
    >
      <div className="space-y-3 rounded-2xl bg-ink-100/60 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-ink-500">상태</span>
          <StatusBadge status={slot.status} />
        </div>
        {slot.reservedByName && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-500">사용자</span>
            <span className="text-sm font-semibold text-ink-900">{slot.reservedByName}</span>
          </div>
        )}
        {slot.purpose && (
          <div className="flex items-center justify-between gap-4">
            <span className="shrink-0 text-xs text-ink-500">목적</span>
            <span className="text-right text-sm text-ink-700">{slot.purpose}</span>
          </div>
        )}
        {slot.fixedLabel && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-500">고정 일정</span>
            <span className="text-sm text-ink-700">{slot.fixedLabel}</span>
          </div>
        )}
        {slot.status === 'pending' && slot.pendingCount && slot.pendingCount > 1 && (
          <p className="flex items-center gap-1.5 pt-1 text-xs text-amber-700">
            <Users2 size={13} /> 같은 시간에 {slot.pendingCount}건이 경쟁 중이에요.
          </p>
        )}
        {slot.status === 'blocked' && (
          <p className="flex items-center gap-1.5 pt-1 text-xs text-ink-500">
            <MapPin size={13} /> 관리자가 사용을 중지한 시간입니다.
          </p>
        )}
      </div>
    </Dialog>
  )
}
