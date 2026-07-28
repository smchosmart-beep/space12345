import { useMemo, useState } from 'react'
import { CalendarCog, DoorOpen, Info, UserRound } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button, EmptyState, PageHeader, Select, Skeleton } from '@/components/ui/primitives'
import { useNav } from '@/context/NavContext'
import { cn, WEEKDAY_LABELS } from '@/lib/utils'

/**
 * 고정 시간표는 더 이상 관리자가 직접 그리지 않는다.
 * 각 특별실의 고정 사용자가 /my/schedule에 입력한 내용이 그대로 반영되므로,
 * 이 화면은 "누가 얼마나 잡고 있고 몇 칸이 열려 있는지"를 보여주는 감독용이다.
 */
export function AdminSchedulePage() {
  const { rooms, periods, scheduleEntries, users, bootLoading } = useApp()
  const { navigate } = useNav()
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? '')

  const room = rooms.find((r) => r.id === roomId) ?? null

  const entries = useMemo(
    () => scheduleEntries.filter((e) => e.roomId === roomId),
    [scheduleEntries, roomId],
  )

  const index = useMemo(() => {
    const map = new Map<string, { label: string; ownerName: string }>()
    for (const e of entries) {
      const owner = users.find((u) => u.id === e.userId)
      map.set(`${e.dayIdx}_${e.periodId}`, {
        label: e.label,
        ownerName: owner?.name ?? '',
      })
    }
    return map
  }, [entries, users])

  const totalCells = periods.length * 5
  const fixedCells = entries.length
  const openCells = totalCells - fixedCells
  const occupancy = totalCells === 0 ? 0 : Math.round((fixedCells / totalCells) * 100)

  const owners = useMemo(() => {
    const ids = [...new Set(entries.map((e) => e.userId))]
    return ids.map((id) => users.find((u) => u.id === id)).filter(Boolean)
  }, [entries, users])

  if (rooms.length === 0) {
    return (
      <>
        <PageHeader title="고정 시간표" />
        <EmptyState
          icon={<CalendarCog size={28} />}
          title="먼저 공간을 등록해 주세요"
          description="공간이 있어야 고정 시간표를 확인할 수 있어요."
          action={<Button onClick={() => navigate('/admin/rooms')}>공간 관리로</Button>}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="고정 시간표"
        description="특별실별로 얼마나 잠겨 있고 얼마나 열려 있는지 확인합니다."
        actions={
          <Select
            value={roomId}
            onChange={setRoomId}
            options={rooms.map((r) => ({ value: r.id, label: r.name }))}
          />
        }
      />

      <div className="surface mb-4 flex items-start gap-3 p-6">
        <Info size={17} className="mt-0.5 shrink-0 text-brand-500" />
        <div className="text-sm leading-relaxed text-ink-600">
          <p>
            고정 시간표는 각 특별실의 고정 사용자가 자기 시간표에 직접 입력합니다. 여기서는 결과만
            확인해요.
          </p>
          <p className="mt-1 text-xs text-ink-400">
            바꾸려면 [사용자 관리]에서 담당 공간을 조정하거나, 해당 선생님께 시간표 수정을 요청하세요.
          </p>
        </div>
      </div>

      {bootLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: '고정 점유', value: `${fixedCells}칸`, tone: 'text-ink-900' },
              { label: '열려 있는 시간', value: `${openCells}칸`, tone: 'text-brand-600' },
              { label: '주간 점유율', value: `${occupancy}%`, tone: 'text-ink-900' },
            ].map((c) => (
              <div key={c.label} className="surface p-6">
                <p className="text-xs text-ink-500">{c.label}</p>
                <p className={cn('mt-2 text-2xl font-black tracking-tight', c.tone)}>{c.value}</p>
              </div>
            ))}
          </div>

          {owners.length > 0 && (
            <div className="surface mb-4 flex flex-wrap items-center gap-3 p-6">
              <span className="text-sm font-bold text-ink-700">고정 사용자</span>
              {owners.map(
                (o) =>
                  o && (
                    <span
                      key={o.id}
                      className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-700"
                    >
                      <UserRound size={12} />
                      {o.name}
                      <span className="font-normal text-brand-600">
                        {entries.filter((e) => e.userId === o.id).length}칸
                      </span>
                    </span>
                  ),
              )}
            </div>
          )}

          {fixedCells === 0 ? (
            <EmptyState
              icon={<DoorOpen size={28} />}
              title={`${room?.name}은 고정으로 쓰는 선생님이 없어요`}
              description="모든 교시가 선착순으로 열려 있습니다. 고정 사용자를 두려면 사용자 관리에서 담당 공간을 지정하세요."
              action={<Button onClick={() => navigate('/admin/users')}>사용자 관리로</Button>}
            />
          ) : (
            <div className="surface p-4 sm:p-6">
              <div className="overflow-x-auto">
                <div
                  className="grid min-w-full gap-1.5"
                  style={{ gridTemplateColumns: '64px repeat(5, minmax(88px, 1fr))' }}
                >
                  <div />
                  {WEEKDAY_LABELS.map((d) => (
                    <div key={d} className="pb-2 text-center text-sm font-bold text-ink-700">
                      {d}
                    </div>
                  ))}

                  {periods.map((p) => (
                    <ReadonlyRow
                      key={p.id}
                      label={p.label}
                      startTime={p.startTime}
                      periodId={p.id}
                      index={index}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink-100 pt-4">
                <span className="flex items-center gap-2 text-xs text-ink-500">
                  <span className="h-3.5 w-3.5 rounded-md bg-ink-100" /> 고정 점유
                </span>
                <span className="flex items-center gap-2 text-xs text-ink-500">
                  <span className="h-3.5 w-3.5 rounded-md bg-brand-50" /> 예약 가능
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

function ReadonlyRow({
  label,
  startTime,
  periodId,
  index,
}: {
  label: string
  startTime: string
  periodId: string
  index: Map<string, { label: string; ownerName: string }>
}) {
  return (
    <>
      <div className="flex h-14 flex-col justify-center pr-2 text-right">
        <span className="text-xs font-semibold text-ink-700">{label}</span>
        <span className="text-[10px] text-ink-400">{startTime}</span>
      </div>
      {WEEKDAY_LABELS.map((_, dayIdx) => {
        const entry = index.get(`${dayIdx}_${periodId}`)
        return (
          <div
            key={dayIdx}
            className={cn(
              'flex h-14 flex-col items-center justify-center truncate rounded-2xl px-2 text-center',
              entry ? 'bg-ink-100 text-ink-600' : 'bg-brand-50 text-brand-600',
            )}
          >
            {entry ? (
              <>
                <span className="w-full truncate text-xs font-semibold">{entry.label}</span>
                <span className="mt-0.5 w-full truncate text-[10px] opacity-70">
                  {entry.ownerName}
                </span>
              </>
            ) : (
              <span className="text-xs font-medium">비어 있음</span>
            )}
          </div>
        )
      })}
    </>
  )
}
