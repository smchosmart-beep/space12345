import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarRange, DoorOpen, Eraser, Info, Trash2 } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/dialogs'
import { Dialog, useToast } from '@/components/ui/overlay'
import { cn, WEEKDAY_LABELS } from '@/lib/utils'
import type { ScheduleEntry, ScheduleEntryKind } from '@/types'

const PRESET_SUBJECTS = ['국어', '수학', '사회', '과학', '영어', '체육', '음악', '미술', '창체']
const PRESET_DUTIES = ['동학년 협의회', '학년 업무', '출장', '전담 시간', '상담']

export function MySchedulePage() {
  const {
    scheduleEntries,
    upsertScheduleEntry,
    removeScheduleEntry,
    clearMySchedule,
    assignScheduleEntriesRoom,
    currentUser,
    periods,
    rooms,
    bootLoading,
  } = useApp()
  const toast = useToast()

  const [target, setTarget] = useState<{ dayIdx: number; periodId: string } | null>(null)
  const [label, setLabel] = useState('')
  const [kind, setKind] = useState<ScheduleEntryKind>('class')
  const [roomId, setRoomId] = useState<string | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignRoomId, setAssignRoomId] = useState<string | null>(null)
  const [assignSelected, setAssignSelected] = useState<string[]>([])
  const [assignBusy, setAssignBusy] = useState(false)

  const mine = useMemo(
    () => scheduleEntries.filter((e) => e.userId === currentUser?.id),
    [scheduleEntries, currentUser?.id],
  )

  const index = useMemo(() => {
    const map = new Map<string, ScheduleEntry>()
    for (const e of mine) map.set(`${e.dayIdx}_${e.periodId}`, e)
    return map
  }, [mine])

  const myRooms = rooms.filter((r) => currentUser?.managedRoomIds.includes(r.id) && r.isActive)
  const isManager = myRooms.length > 0
  const soleRoomId = myRooms.length === 1 ? myRooms[0].id : null

  // 장소 미지정 내 수업
  const unassigned = useMemo(
    () => mine.filter((e) => e.kind === 'class' && !e.roomId),
    [mine],
  )

  const periodLabel = (pid: string) => periods.find((p) => p.id === pid)?.label ?? pid

  const openAssign = () => {
    setAssignRoomId(myRooms[0]?.id ?? null)
    setAssignSelected([])
    setAssignOpen(true)
  }

  const runAssign = async () => {
    if (!assignRoomId || assignSelected.length === 0) return
    setAssignBusy(true)
    const ok = await assignScheduleEntriesRoom(assignSelected, assignRoomId)
    setAssignBusy(false)
    setAssignOpen(false)
    toast(
      ok
        ? `${assignSelected.length}칸을 ${rooms.find((r) => r.id === assignRoomId)?.name}(으)로 지정했어요.`
        : '지정에 실패했어요. 잠시 후 다시 시도해 주세요.',
    )
  }

  const openCell = (dayIdx: number, periodId: string) => {
    const existing = index.get(`${dayIdx}_${periodId}`)
    setTarget({ dayIdx, periodId })
    setLabel(existing?.label ?? '')
    setKind(existing?.kind ?? 'class')
    // 담당 공간이 정확히 1개일 때만 새 칸의 기본 장소를 그 공간으로
    setRoomId(existing ? (existing.roomId ?? null) : soleRoomId)
  }

  const save = () => {
    if (!target || !label.trim() || !currentUser) return
    const existing = index.get(`${target.dayIdx}_${target.periodId}`)
    upsertScheduleEntry({
      id: existing?.id ?? `se_${Date.now()}`,
      userId: currentUser.id,
      dayIdx: target.dayIdx,
      periodId: target.periodId,
      label: label.trim(),
      kind,
      roomId: kind === 'class' ? roomId : null,
    })
    setTarget(null)
  }

  const remove = () => {
    if (!target) return
    const existing = index.get(`${target.dayIdx}_${target.periodId}`)
    if (existing) removeScheduleEntry(existing.id)
    setTarget(null)
  }

  const dutyCount = mine.filter((e) => e.kind === 'duty').length

  const roomNameById = useMemo(() => {
    const m = new Map<string, string>()
    for (const r of rooms) m.set(r.id, r.name)
    return m
  }, [rooms])

  return (
    <>
      <PageHeader
        title="내 시간표"
        description="여기 넣어 둔 일정과 겹치는 시간에 특별실을 신청하면 미리 알려드려요."
        actions={
          mine.length > 0 ? (
            <Button variant="ghost" onClick={() => setClearOpen(true)}>
              <Eraser size={15} /> 전체 지우기
            </Button>
          ) : undefined
        }
      />

      {isManager && (
        <div className="mb-4 rounded-2xl bg-brand-50 p-6">
          <div className="flex items-start gap-3">
            <DoorOpen size={18} className="mt-0.5 shrink-0 text-brand-600" />
            <div className="text-sm leading-relaxed text-brand-900">
              <p className="font-bold">
                선생님이 여기 적어 둔 시간이 곧 {myRooms.map((r) => r.name).join(' · ')}의 고정
                시간표입니다.
              </p>
              <p className="mt-1 text-brand-800">
                장소를 특별실로 지정한 칸은 다른 선생님이 예약할 수 없게 잠기고, 비워 둔 시간만
                열립니다. 특정 날짜만 비울 때는 시간표를 지우지 말고 공간 시간표에서 [공간 반납]을
                쓰세요.
              </p>
            </div>
          </div>
        </div>
      )}

      {isManager && unassigned.length > 0 && (
        <div className="mb-4 rounded-2xl bg-amber-50 p-6">
          <div className="flex flex-wrap items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="min-w-[200px] flex-1 text-sm leading-relaxed text-amber-900">
              <p className="font-bold">장소 미지정 수업 {unassigned.length}건</p>
              <p className="mt-1 text-amber-800">
                장소를 지정하지 않은 수업은 다른 선생님 화면에 잠금(회색 칸)으로 표시되지 않습니다.
                특별실에서 진행하는 수업만 골라 지정해 주세요.
              </p>
            </div>
            <Button variant="ghost" onClick={openAssign}>
              <DoorOpen size={15} /> 골라서 지정
            </Button>
          </div>
        </div>
      )}



      <div className="surface mb-4 flex items-start gap-3 p-6">
        <Info size={17} className="mt-0.5 shrink-0 text-brand-500" />
        <div className="text-sm leading-relaxed text-ink-600">
          <p>
            <span className="font-semibold text-ink-900">내 수업</span>은 특별실로 옮겨 진행할 수
            있으니 안내만 뜹니다.{' '}
            <span className="font-semibold text-ink-900">수업 외 일정</span>은 자리를 비울 수 없다고
            보고 예약 화면에서 경고합니다.
          </p>
          {mine.length > 0 && (
            <p className="mt-1.5 text-xs text-ink-400">
              현재 {mine.length}칸 입력됨 · 수업 외 일정 {dutyCount}칸
              {isManager && ` · 특별실 점유 ${mine.filter((e) => e.roomId).length}칸`}
            </p>
          )}
        </div>
      </div>

      {bootLoading ? (
        <Skeleton className="h-96" />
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
                <ScheduleRow
                  key={p.id}
                  periodId={p.id}
                  label={p.label}
                  startTime={p.startTime}
                  index={index}
                  roomNames={roomNameById}
                  onCellClick={openCell}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink-100 pt-4">
            <span className="flex items-center gap-2 text-xs text-ink-500">
              <span className="h-3.5 w-3.5 rounded-md bg-brand-50" /> 내 수업
            </span>
            <span className="flex items-center gap-2 text-xs text-ink-500">
              <span className="h-3.5 w-3.5 rounded-md bg-amber-100" /> 수업 외 일정
            </span>
            <span className="flex items-center gap-2 text-xs text-ink-500">
              <span className="h-3.5 w-3.5 rounded-md bg-ink-100" /> 공강 · 다른 선생님에게 열림
            </span>
          </div>
        </div>
      )}

      {!bootLoading && mine.length === 0 && (
        <div className="mt-4">
          <EmptyState
            icon={<CalendarRange size={28} />}
            title="아직 시간표가 비어 있어요"
            description="칸을 눌러 수업과 일정을 채워 두면, 특별실을 신청할 때 겹치는 시간을 미리 잡아드려요."
          />
        </div>
      )}

      {/* 칸 편집 */}
      <Dialog
        open={!!target}
        onClose={() => setTarget(null)}
        title={
          target
            ? `${WEEKDAY_LABELS[target.dayIdx]}요일 ${periods.find((p) => p.id === target.periodId)?.label}`
            : ''
        }
        description="이 시간에 무엇이 있는지 적어 주세요."
        footer={
          <>
            {target && index.get(`${target.dayIdx}_${target.periodId}`) && (
              <Button variant="danger" onClick={remove}>
                <Trash2 size={14} /> 비우기
              </Button>
            )}
            <Button variant="ghost" onClick={() => setTarget(null)}>
              취소
            </Button>
            <Button onClick={save} disabled={!label.trim()}>
              저장
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                { v: 'class' as ScheduleEntryKind, t: '내 수업', d: '특별실로 옮길 수 있어요' },
                { v: 'duty' as ScheduleEntryKind, t: '수업 외 일정', d: '자리를 비울 수 없어요' },
              ]
            ).map((o) => (
              <button
                key={o.v}
                onClick={() => setKind(o.v)}
                className={cn(
                  'rounded-2xl p-5 text-left transition-all duration-200 active:scale-95',
                  kind === o.v ? 'bg-brand-50 ring-2 ring-brand-400' : 'bg-ink-100 hover:bg-ink-200',
                )}
              >
                <p className="text-sm font-bold text-ink-900">{o.t}</p>
                <p className="mt-0.5 text-xs text-ink-500">{o.d}</p>
              </button>
            ))}
          </div>

          {isManager && kind === 'class' && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-ink-700">장소</label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setRoomId(null)}
                  className={cn(
                    'rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95',
                    roomId === null ? 'bg-brand-500 text-white shadow-sm' : 'bg-ink-100 text-ink-600',
                  )}
                >
                  내 교실
                </button>
                {myRooms.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRoomId(r.id)}
                    className={cn(
                      'rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95',
                      roomId === r.id ? 'bg-brand-500 text-white shadow-sm' : 'bg-ink-100 text-ink-600',
                    )}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
              {roomId ? (
                <p className="mt-2 text-xs leading-relaxed text-amber-700">
                  이 시간 {rooms.find((r) => r.id === roomId)?.name}은 매주 잠겨서 다른 선생님이
                  예약할 수 없게 됩니다.
                </p>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-ink-500">
                  장소를 지정하지 않으면 다른 선생님 화면에 잠금으로 표시되지 않습니다.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink-700">이름</label>
            <input
              className="field"
              placeholder={kind === 'class' ? '예) 수학' : '예) 동학년 협의회'}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              autoFocus
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(kind === 'class' ? PRESET_SUBJECTS : PRESET_DUTIES).map((s) => (
              <button
                key={s}
                onClick={() => setLabel(s)}
                className="rounded-full bg-ink-100 px-3.5 py-2 text-xs font-semibold text-ink-600 transition-all duration-200 hover:bg-brand-50 hover:text-brand-700 active:scale-95"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={clearOpen}
        title="시간표를 전부 지울까요?"
        description="입력해 둔 수업과 일정이 모두 사라집니다. 되돌릴 수 없어요."
        confirmLabel="전체 지우기"
        danger
        onClose={() => setClearOpen(false)}
        onConfirm={() => {
          if (currentUser) clearMySchedule(currentUser.id)
          setClearOpen(false)
          toast('시간표를 비웠어요.')
        }}
      />

      <Dialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="특별실 수업 골라서 지정"
        description="체크한 수업만 담당 공간의 고정 시간표로 잠깁니다. 방과후·업무 등은 체크하지 마세요."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>
              취소
            </Button>
            <Button
              onClick={runAssign}
              disabled={assignBusy || !assignRoomId || assignSelected.length === 0}
            >
              {assignSelected.length}칸 지정
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {myRooms.length > 1 && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-ink-700">지정할 공간</label>
              <div className="flex flex-wrap gap-2">
                {myRooms.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setAssignRoomId(r.id)}
                    className={cn(
                      'rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95',
                      assignRoomId === r.id
                        ? 'bg-brand-500 text-white shadow-sm'
                        : 'bg-ink-100 text-ink-600',
                    )}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-72 space-y-1.5 overflow-y-auto">
            {unassigned.map((e) => {
              const checked = assignSelected.includes(e.id)
              return (
                <label
                  key={e.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 transition-colors',
                    checked ? 'bg-brand-50' : 'bg-ink-100/60 hover:bg-ink-100',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setAssignSelected((prev) =>
                        prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id],
                      )
                    }
                    className="h-4 w-4 accent-current text-brand-500"
                  />
                  <span className="text-sm font-semibold text-ink-900">{e.label}</span>
                  <span className="ml-auto text-xs text-ink-500">
                    {WEEKDAY_LABELS[e.dayIdx]} · {periodLabel(e.periodId)}
                  </span>
                </label>
              )
            })}
          </div>
        </div>
      </Dialog>
    </>

  )
}

function ScheduleRow({
  periodId,
  label,
  startTime,
  index,
  roomNames,
  onCellClick,
}: {
  periodId: string
  label: string
  startTime: string
  index: Map<string, ScheduleEntry>
  roomNames: Map<string, string>
  onCellClick: (dayIdx: number, periodId: string) => void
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
          <button
            key={dayIdx}
            onClick={() => onCellClick(dayIdx, periodId)}
            className={cn(
              'group h-14 truncate rounded-2xl px-2 text-xs font-medium transition-all duration-200 active:scale-95',
              !entry && 'bg-ink-100/60 text-ink-300 hover:bg-brand-50 hover:text-brand-600',
              entry?.kind === 'class' && 'bg-brand-50 text-brand-800 hover:shadow-sm',
              entry?.kind === 'duty' && 'bg-amber-100 text-amber-900 hover:shadow-sm',
            )}
          >
            {entry ? (
              <span className="block">
                <span className="block truncate font-semibold">{entry.label}</span>
                {entry.roomId && (
                  <span className="mt-0.5 block truncate text-[10px] font-medium opacity-70">
                    {roomNames.get(entry.roomId)}
                  </span>
                )}
              </span>
            ) : (
              <span className="opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                + 입력
              </span>
            )}
          </button>
        )
      })}
    </>
  )
}
