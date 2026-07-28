import type { BookingConflict, Period, Reservation, ScheduleEntry } from '@/types'

/** ISO 날짜 → 0=월 … 4=금, 주말은 -1 */
export function weekdayIndex(iso: string) {
  const day = new Date(iso).getDay()
  return day === 0 || day === 6 ? -1 : day - 1
}

export function findScheduleEntry(
  entries: ScheduleEntry[],
  userId: string,
  date: string,
  periodId: string,
) {
  const dayIdx = weekdayIndex(date)
  if (dayIdx < 0) return null
  return (
    entries.find((e) => e.userId === userId && e.dayIdx === dayIdx && e.periodId === periodId) ?? null
  )
}

/**
 * 특별실을 예약하려는 시점에 검출되는 겹침.
 * - duty(수업 외 일정)와 겹치면 warn: 그 시간에 자리를 비울 수 없으므로 실제 충돌이다.
 * - class(내 수업)와 겹치면 info: 수업을 특별실에서 하는 정상 상황이므로 안내만 한다.
 * - 같은 시간에 이미 잡아둔 다른 특별실이 있으면 warn: 몸이 하나뿐이다.
 */
export function detectConflicts({
  entries,
  reservations,
  periods,
  userId,
  date,
  periodId,
  roomId,
}: {
  entries: ScheduleEntry[]
  reservations: Reservation[]
  periods: Period[]
  userId: string
  date: string
  periodId: string
  /** 지금 예약하려는 공간. 내 시간표가 이미 이 공간을 가리키면 겹침이 아니다 */
  roomId?: string
}): BookingConflict[] {
  const conflicts: BookingConflict[] = []
  const periodLabel = periods.find((p) => p.id === periodId)?.label ?? ''

  const entry = findScheduleEntry(entries, userId, date, periodId)
  // 이미 이 공간을 쓰기로 되어 있는 시간이면 겹칠 것이 없다
  if (entry && entry.roomId === roomId) return conflicts

  if (entry) {
    conflicts.push(
      entry.kind === 'duty'
        ? {
            level: 'warn',
            title: `내 시간표에 "${entry.label}" 일정이 있어요`,
            detail: `${periodLabel}에 이미 잡혀 있는 일정입니다. 그래도 예약하면 두 일정이 겹칩니다.`,
          }
        : entry.roomId
          ? {
              level: 'warn',
              title: `${periodLabel}에 다른 특별실 수업이 있어요`,
              detail: `"${entry.label}" 수업이 이미 다른 공간에 잡혀 있습니다.`,
            }
          : {
              level: 'info',
              title: `${periodLabel}는 "${entry.label}" 수업 시간이에요`,
              detail: '이 수업을 특별실에서 진행하는 것으로 처리됩니다.',
            },
    )
  }

  const double = reservations.find(
    (r) =>
      r.userId === userId &&
      r.date === date &&
      r.periodIds.includes(periodId) &&
      (r.status === 'confirmed' || r.status === 'pending'),
  )
  if (double) {
    conflicts.push({
      level: 'warn',
      title: `같은 시간에 ${double.roomName}을 이미 잡아 두셨어요`,
      detail: `${double.purpose} · ${double.status === 'pending' ? '승인 대기 중' : '예약 확정'}`,
    })
  }

  return conflicts
}

/** 주간 그리드에서 "이 칸은 내 일정과 겹친다"를 미리 표시하기 위한 키 집합 */
export function buildConflictKeys(
  entries: ScheduleEntry[],
  userId: string,
  dates: string[],
  roomId?: string,
): Set<string> {
  const keys = new Set<string>()
  for (const date of dates) {
    const dayIdx = weekdayIndex(date)
    if (dayIdx < 0) continue
    for (const e of entries) {
      if (e.userId !== userId || e.dayIdx !== dayIdx) continue
      if (e.roomId === roomId) continue // 지금 보고 있는 공간이면 겹침이 아니다
      if (e.kind === 'duty' || e.roomId) keys.add(`${date}_${e.periodId}`)
    }
  }
  return keys
}
