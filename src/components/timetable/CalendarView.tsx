import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Period, Slot } from '@/types'
import { cn, toISODate } from '@/lib/utils'
import { SlotCell } from './TimetableGrid'

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']

export function CalendarView({
  slots,
  periods,
  month,
  selectedDate,
  todayIso,
  currentUserId,
  onMonthChange,
  onDateSelect,
  onSlotClick,
}: {
  slots: Slot[]
  periods: Period[]
  month: string // 'YYYY-MM'
  selectedDate: string
  todayIso: string
  currentUserId: string
  onMonthChange: (month: string) => void
  onDateSelect: (date: string) => void
  onSlotClick: (slot: Slot) => void
}) {
  const [year, mon] = month.split('-').map(Number)

  const cells = useMemo(() => {
    const first = new Date(year, mon - 1, 1)
    const lead = first.getDay()
    const daysInMonth = new Date(year, mon, 0).getDate()
    const arr: (string | null)[] = Array(lead).fill(null)
    for (let d = 1; d <= daysInMonth; d++) arr.push(toISODate(new Date(year, mon - 1, d)))
    while (arr.length % 7 !== 0) arr.push(null)
    return arr
  }, [year, mon])

  const availableByDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of slots) {
      if (s.status === 'available' || s.status === 'released') {
        map.set(s.date, (map.get(s.date) ?? 0) + 1)
      }
    }
    return map
  }, [slots])

  const daySlots = slots
    .filter((s) => s.date === selectedDate)
    .sort((a, b) => {
      const oa = periods.find((p) => p.id === a.periodId)?.order ?? 0
      const ob = periods.find((p) => p.id === b.periodId)?.order ?? 0
      return oa - ob
    })

  const shift = (delta: number) => {
    const d = new Date(year, mon - 1 + delta, 1)
    onMonthChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="space-y-4">
      <div className="surface p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={() => shift(-1)}
            className="rounded-2xl p-2.5 text-ink-500 transition-all duration-200 hover:bg-ink-100 active:scale-95"
            aria-label="이전 달"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-bold text-ink-900">
            {year}년 {mon}월
          </span>
          <button
            onClick={() => shift(1)}
            className="rounded-2xl p-2.5 text-ink-500 transition-all duration-200 hover:bg-ink-100 active:scale-95"
            aria-label="다음 달"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {DAY_LABELS.map((d, i) => (
            <div
              key={d}
              className={cn(
                'pb-2 text-center text-xs font-semibold',
                i === 0 ? 'text-rose-400' : i === 6 ? 'text-sky-400' : 'text-ink-400',
              )}
            >
              {d}
            </div>
          ))}
          {cells.map((date, i) => {
            if (!date) return <div key={`empty-${i}`} />
            const remaining = availableByDate.get(date) ?? 0
            const isSelected = date === selectedDate
            const isToday = date === todayIso
            const dayNum = Number(date.split('-')[2])
            return (
              <button
                key={date}
                onClick={() => onDateSelect(date)}
                className={cn(
                  'flex h-16 flex-col items-center justify-center rounded-2xl transition-all duration-200 active:scale-95',
                  isSelected
                    ? 'bg-brand-500 text-white shadow-sm'
                    : 'bg-ink-100/50 text-ink-700 hover:-translate-y-0.5 hover:bg-white hover:shadow-md',
                )}
              >
                <span className={cn('text-sm font-semibold', isToday && !isSelected && 'text-brand-600')}>
                  {dayNum}
                </span>
                {remaining > 0 ? (
                  <span className={cn('mt-0.5 text-[10px]', isSelected ? 'text-white/80' : 'text-brand-600')}>
                    {remaining}자리
                  </span>
                ) : (
                  <span className={cn('mt-0.5 text-[10px]', isSelected ? 'text-white/60' : 'text-ink-400')}>
                    —
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="surface p-4 sm:p-6">
        <h3 className="mb-4 text-sm font-bold text-ink-700">
          {Number(selectedDate.split('-')[1])}월 {Number(selectedDate.split('-')[2])}일 교시별 현황
        </h3>
        {daySlots.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-400">이 날은 아직 시간표가 설정되지 않았어요.</p>
        ) : (
          <div className="space-y-1.5">
            {daySlots.map((slot) => {
              const period = periods.find((p) => p.id === slot.periodId)
              return (
                <div key={slot.id} className="flex items-center gap-3">
                  <div className="w-20 shrink-0 text-right">
                    <p className="text-xs font-semibold text-ink-700">{period?.label}</p>
                    <p className="text-[10px] text-ink-400">{period?.startTime}</p>
                  </div>
                  <div className="h-12 flex-1">
                    <SlotCell
                      slot={slot}
                      isMine={slot.fixedOwnerId === currentUserId}
                      onClick={onSlotClick}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
