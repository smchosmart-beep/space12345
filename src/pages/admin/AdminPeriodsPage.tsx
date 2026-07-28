import { useMemo, useState } from 'react'
import { Clock, Plus, Save, Trash2 } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button, PageHeader } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import type { Period } from '@/types'

/** DB `time` 값은 'HH:MM:SS' 로 오는 경우가 많아 <input type="time">에 맞춰 5자로 자른다. */
function toHm(v: string) {
  if (!v) return ''
  return v.length >= 5 ? v.slice(0, 5) : v
}

interface Draft {
  id: string
  order: number
  label: string
  startTime: string
  endTime: string
  isNew?: boolean
  dirty?: boolean
}

function toDraft(p: Period): Draft {
  return {
    id: p.id,
    order: p.order,
    label: p.label,
    startTime: toHm(p.startTime),
    endTime: toHm(p.endTime),
  }
}

export function AdminPeriodsPage() {
  const { periods, upsertPeriod, removePeriod } = useApp()
  const [drafts, setDrafts] = useState<Draft[]>(() => periods.map(toDraft))
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // periods 가 실시간으로 바뀌면 새 행만 병합 (편집 중 값 보존)
  useMemo(() => {
    setDrafts((prev) => {
      const map = new Map(prev.map((d) => [d.id, d]))
      const merged: Draft[] = []
      for (const p of periods) {
        const cur = map.get(p.id)
        merged.push(cur && cur.dirty ? cur : toDraft(p))
      }
      // 새로 추가하려던(로컬) 행은 유지
      for (const d of prev) if (d.isNew) merged.push(d)
      return merged.sort((a, b) => a.order - b.order)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periods])

  const patch = (id: string, p: Partial<Draft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...p, dirty: true } : d)))
  }

  const addRow = () => {
    const nextOrder = (drafts.reduce((m, d) => Math.max(m, d.order), 0) || 0) + 1
    const id = `p${nextOrder}_${Date.now().toString(36)}`
    setDrafts((prev) => [
      ...prev,
      {
        id,
        order: nextOrder,
        label: `${nextOrder}교시`,
        startTime: '09:00',
        endTime: '09:40',
        isNew: true,
        dirty: true,
      },
    ])
  }

  const validate = (d: Draft): string | null => {
    if (!d.label.trim()) return '라벨을 입력해 주세요.'
    if (!/^\d{2}:\d{2}$/.test(d.startTime) || !/^\d{2}:\d{2}$/.test(d.endTime))
      return '시간 형식이 올바르지 않습니다.'
    if (d.startTime >= d.endTime) return '시작 시간은 종료 시간보다 빨라야 합니다.'
    if (!Number.isFinite(d.order) || d.order < 1) return '순서는 1 이상이어야 합니다.'
    const dup = drafts.some((x) => x.id !== d.id && x.order === d.order)
    if (dup) return '같은 순서가 이미 있어요.'
    return null
  }

  const save = async (d: Draft) => {
    const err = validate(d)
    if (err) {
      setError(err)
      return
    }
    setError(null)
    setBusy(d.id)
    try {
      await upsertPeriod({
        id: d.id,
        order: d.order,
        label: d.label.trim(),
        startTime: `${d.startTime}:00`,
        endTime: `${d.endTime}:00`,
      })
      setDrafts((prev) =>
        prev.map((x) => (x.id === d.id ? { ...x, isNew: false, dirty: false } : x)),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장 실패')
    } finally {
      setBusy(null)
    }
  }

  const remove = async (d: Draft) => {
    if (d.isNew) {
      setDrafts((prev) => prev.filter((x) => x.id !== d.id))
      return
    }
    if (!confirm(`"${d.label}"을(를) 삭제할까요? 이 교시를 사용하는 예약이 있으면 실패합니다.`)) return
    setBusy(d.id)
    try {
      await removePeriod(d.id)
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} (사용 중인 예약이 있는지 확인해 주세요)`
          : '삭제 실패',
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader
        title="교시 관리"
        description="1교시부터 몇 교시까지, 각 교시의 시작/종료 시간을 학교 시정표에 맞춰 커스터마이즈합니다."
        actions={
          <Button variant="secondary" onClick={addRow} icon={<Plus size={16} />}>
            교시 추가
          </Button>
        }
      />

      {error && (
        <div className="surface mb-3 border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="surface p-4 sm:p-6">
        <div className="mb-3 flex items-center gap-2 text-xs text-ink-500">
          <Clock size={13} />
          라벨과 시간을 수정한 뒤 <span className="font-semibold text-ink-700">저장</span>을 눌러야
          반영됩니다. 저장 즉시 오늘 현황·시간표·예약 화면에 반영돼요.
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs text-ink-500">
              <tr className="border-b border-ink-100">
                <th className="py-2 pr-3 text-left font-semibold">순서</th>
                <th className="py-2 pr-3 text-left font-semibold">라벨</th>
                <th className="py-2 pr-3 text-left font-semibold">시작</th>
                <th className="py-2 pr-3 text-left font-semibold">종료</th>
                <th className="py-2 pr-3 text-right font-semibold">동작</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d) => {
                const invalid = validate(d)
                return (
                  <tr key={d.id} className="border-b border-ink-100 last:border-0">
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={1}
                        value={d.order}
                        onChange={(e) => patch(d.id, { order: Number(e.target.value) })}
                        className="w-16 rounded-xl bg-ink-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) => patch(d.id, { label: e.target.value })}
                        placeholder="예: 1교시"
                        className="w-full rounded-xl bg-ink-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="time"
                        value={d.startTime}
                        onChange={(e) => patch(d.id, { startTime: e.target.value })}
                        className="rounded-xl bg-ink-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="time"
                        value={d.endTime}
                        onChange={(e) => patch(d.id, { endTime: e.target.value })}
                        className="rounded-xl bg-ink-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => save(d)}
                          disabled={busy === d.id || !d.dirty || !!invalid}
                          title={invalid ?? '저장'}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
                            d.dirty && !invalid
                              ? 'bg-brand-500 text-white hover:bg-brand-600'
                              : 'bg-ink-100 text-ink-400',
                          )}
                        >
                          <Save size={13} /> 저장
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(d)}
                          disabled={busy === d.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 size={13} /> 삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {drafts.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-ink-400">
                    등록된 교시가 없어요. 우측 상단에서 추가해 주세요.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
