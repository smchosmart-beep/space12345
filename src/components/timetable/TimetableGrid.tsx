import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, Lock, Plus, Undo2 } from 'lucide-react'
import type { Period, Slot, SlotStatus } from '@/types'
import { cn, formatShortDate, WEEKDAY_LABELS, weekDates, addDays, toISODate } from '@/lib/utils'
import { Skeleton } from '@/components/ui/primitives'

/* ------------------------------- SlotCell ------------------------------- */

const CELL_STYLE: Record<SlotStatus, string> = {
  available: 'bg-white text-ink-400 hover:bg-brand-50 hover:text-brand-600 cursor-pointer',
  fixed: 'bg-ink-100 text-ink-500 cursor-default',
  released: 'bg-white text-sky-700 ring-1 ring-dashed ring-sky-300 hover:bg-sky-50 cursor-pointer',
  reserved: 'bg-brand-50 text-brand-800 cursor-pointer',
  pending: 'bg-amber-50 text-amber-800 cursor-pointer',
  blocked: 'bg-ink-200/70 text-ink-400 cursor-not-allowed',
}

export function SlotCell({
  slot,
  isMine,
  compact,
  conflicted,
  onClick,
}: {
  slot: Slot
  isMine: boolean
  compact?: boolean
  /** 내 시간표상 수업 외 일정과 겹치는 칸 */
  conflicted?: boolean
  onClick: (slot: Slot) => void
}) {
  const clickable = slot.status !== 'blocked' && !(slot.status === 'fixed' && !isMine)

  const body = () => {
    switch (slot.status) {
      case 'available':
        return (
          <span className="flex items-center justify-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <Plus size={14} /> 예약
          </span>
        )
      case 'fixed':
        return (
          <span className="flex items-center justify-center gap-1">
            {!isMine && <Lock size={11} className="shrink-0" />}
            <span className="truncate">{slot.fixedLabel}</span>
          </span>
        )
      case 'released':
        return (
          <span className="flex items-center justify-center gap-1">
            <Undo2 size={11} className="shrink-0" />
            <span className="truncate">반납됨</span>
          </span>
        )
      case 'reserved':
        return (
          <span className="block truncate font-semibold">
            {slot.reservedByName}
            {!compact && slot.purpose && (
              <span className="mt-0.5 block truncate text-[11px] font-normal opacity-70">
                {slot.purpose}
              </span>
            )}
          </span>
        )
      case 'pending':
        return (
          <span className="block truncate">
            승인 대기
            {slot.pendingCount && slot.pendingCount > 1 && (
              <span className="ml-1 font-semibold">{slot.pendingCount}건</span>
            )}
          </span>
        )
      case 'blocked':
        return <span className="opacity-60">—</span>
    }
  }

  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={() => clickable && onClick(slot)}
      title={slot.fixedLabel ?? slot.purpose ?? ''}
      className={cn(
        'group flex h-full w-full flex-col items-center justify-center rounded-2xl px-2 py-2 text-center text-xs font-medium transition-all duration-200',
        CELL_STYLE[slot.status],
        clickable && 'active:scale-95',
        isMine && slot.status === 'reserved' && 'ring-2 ring-brand-400',
        slot.status === 'pending' && isMine && 'ring-2 ring-amber-300',
        conflicted && 'relative',
      )}
    >
      {conflicted && (
        <span
          className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400"
          title="내 시간표에 다른 일정이 있어요"
        />
      )}
      {body()}
    </button>
  )
}

/* ---------------------------- WeekNavigator ----------------------------- */

export function WeekNavigator({
  weekStart,
  onPrev,
  onNext,
  onToday,
}: {
  weekStart: string
  onPrev: () => void
  onNext: () => void
  onToday: () => void
}) {
  const end = toISODate(addDays(new Date(weekStart), 4))
  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={onPrev}
        className="rounded-2xl bg-white p-2.5 text-ink-500 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:text-ink-900 hover:shadow-md active:scale-95"
        aria-label="이전 주"
      >
        <ChevronLeft size={16} />
      </button>
      <span className="min-w-[130px] text-center text-sm font-semibold text-ink-700">
        {formatShortDate(weekStart)} – {formatShortDate(end)}
      </span>
      <button
        onClick={onNext}
        className="rounded-2xl bg-white p-2.5 text-ink-500 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:text-ink-900 hover:shadow-md active:scale-95"
        aria-label="다음 주"
      >
        <ChevronRight size={16} />
      </button>
      <button
        onClick={onToday}
        className="ml-1 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95"
      >
        오늘
      </button>
    </div>
  )
}

/* ----------------------------- TimetableGrid ---------------------------- */

export function TimetableGrid({
  slots,
  periods,
  weekStart,
  currentUserId,
  todayIso,
  focusedDate,
  conflictKeys,
  onSlotClick,
}: {
  slots: Slot[]
  periods: Period[]
  weekStart: string
  currentUserId: string
  todayIso: string
  /** 모바일에서 한 요일만 보여줄 때 사용 */
  focusedDate?: string
  /** `${date}_${periodId}` 형태 — 내 시간표와 겹치는 칸 */
  conflictKeys?: Set<string>
  onSlotClick: (slot: Slot) => void
}) {
  const dates = useMemo(() => weekDates(weekStart), [weekStart])
  const index = useMemo(() => {
    const map = new Map<string, Slot>()
    for (const s of slots) map.set(`${s.date}_${s.periodId}`, s)
    return map
  }, [slots])

  const visibleDates = focusedDate ? [focusedDate] : dates

  return (
    <div className="surface overflow-hidden p-4 sm:p-6">
      <div className="overflow-x-auto">
        <div
          className="grid min-w-full gap-1.5"
          style={{
            gridTemplateColumns: `64px repeat(${visibleDates.length}, minmax(96px, 1fr))`,
          }}
        >
          <div />
          {visibleDates.map((d) => {
            const dayIdx = dates.indexOf(d)
            const isToday = d === todayIso
            return (
              <div
                key={d}
                className={cn(
                  'pb-2 text-center text-sm font-bold',
                  isToday ? 'text-brand-600' : 'text-ink-700',
                )}
              >
                {WEEKDAY_LABELS[dayIdx] ?? ''}
                <span className="ml-1.5 text-xs font-medium text-ink-400">{formatShortDate(d)}</span>
              </div>
            )
          })}

          {periods.map((p) => (
            <FragmentRow
              key={p.id}
              period={p}
              dates={visibleDates}
              index={index}
              currentUserId={currentUserId}
              conflictKeys={conflictKeys}
              onSlotClick={onSlotClick}
              compact={visibleDates.length > 3}
            />
          ))}
        </div>
      </div>
      <Legend />
    </div>
  )
}

function FragmentRow({
  period,
  dates,
  index,
  currentUserId,
  compact,
  conflictKeys,
  onSlotClick,
}: {
  period: Period
  dates: string[]
  index: Map<string, Slot>
  currentUserId: string
  compact: boolean
  conflictKeys?: Set<string>
  onSlotClick: (slot: Slot) => void
}) {
  return (
    <>
      <div className="flex h-14 flex-col justify-center pr-2 text-right">
        <span className="text-xs font-semibold text-ink-700">{period.label}</span>
        <span className="text-[10px] text-ink-400">{period.startTime}</span>
      </div>
      {dates.map((d) => {
        const slot = index.get(`${d}_${period.id}`)
        return (
          <div key={`${d}_${period.id}`} className="h-14">
            {slot ? (
              <SlotCell
                slot={slot}
                compact={compact}
                conflicted={conflictKeys?.has(`${d}_${period.id}`)}
                isMine={slot.fixedOwnerId === currentUserId || slot.reservedByName === '김승현'}
                onClick={onSlotClick}
              />
            ) : (
              <div className="h-full w-full rounded-2xl bg-ink-100/50" />
            )}
          </div>
        )
      })}
    </>
  )
}

function Legend() {
  const items: { status: SlotStatus; label: string }[] = [
    { status: 'available', label: '예약 가능' },
    { status: 'released', label: '반납된 자리' },
    { status: 'reserved', label: '예약됨' },
    { status: 'pending', label: '승인 대기' },
    { status: 'fixed', label: '고정 시간표' },
    { status: 'blocked', label: '사용 불가' },
  ]
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink-100 pt-4">
      {items.map((i) => (
        <span key={i.status} className="flex items-center gap-2 text-xs text-ink-500">
          <span className={cn('h-3.5 w-3.5 rounded-md', CELL_STYLE[i.status].split(' ')[0])} />
          {i.label}
        </span>
      ))}
      <span className="flex items-center gap-2 text-xs text-ink-500">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        내 일정과 겹침
      </span>
    </div>
  )
}

/* ------------------------------ Skeletons ------------------------------- */

export function TimetableSkeleton() {
  return (
    <div className="surface p-6">
      <div className="grid gap-1.5" style={{ gridTemplateColumns: '64px repeat(5, 1fr)' }}>
        {Array.from({ length: 6 * 8 }).map((_, i) => (
          <Skeleton key={i} className={i % 6 === 0 ? 'h-14 opacity-40' : 'h-14'} />
        ))}
      </div>
    </div>
  )
}
