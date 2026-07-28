import { useEffect, useState } from 'react'
import { Building2, Plus, Trash2, X } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import {
  Button,
  DataTable,
  EmptyState,
  PageHeader,
  Skeleton,
  StatusBadge,
  type Column,
} from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/dialogs'
import { Dialog, useToast } from '@/components/ui/overlay'
import type { BookingMode, Room } from '@/types'
import { cn } from '@/lib/utils'

const BLANK: Room = {
  id: '',
  name: '',
  location: '',
  capacity: 30,
  bookingMode: 'fcfs',
  managerId: null,
  managerName: null,
  checklist: ['에어컨 / 히터 OFF', '창문 잠금', '출입문 시건'],
  isActive: true,
  openIssueCount: 0,
}

export function AdminRoomsPage() {
  const { rooms, updateRoom, addRoom, removeRoom, users, bootLoading } = useApp()
  const toast = useToast()
  const [editing, setEditing] = useState<Room | null>(null)
  const [draft, setDraft] = useState<Room>(BLANK)
  const [newItem, setNewItem] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null)

  useEffect(() => {
    if (editing) setDraft(editing)
  }, [editing])

  const managers = users.filter((u) => u.role === 'roomManager' || u.role === 'admin')

  const columns: Column<Room>[] = [
    {
      key: 'name',
      header: '공간',
      render: (r) => (
        <div>
          <p className="font-semibold text-ink-900">{r.name}</p>
          <p className="mt-0.5 text-xs text-ink-400">{r.location}</p>
        </div>
      ),
    },
    { key: 'capacity', header: '정원', render: (r) => <span className="text-ink-700">{r.capacity}명</span> },
    { key: 'mode', header: '예약 방식', render: (r) => <StatusBadge status={r.bookingMode} /> },
    {
      key: 'manager',
      header: '고정 사용자',
      render: (r) => <span className="text-ink-700">{r.managerName ?? '—'}</span>,
    },
    {
      key: 'active',
      header: '사용 여부',
      render: (r) => (
        <button
          onClick={() => {
            updateRoom(r.id, { isActive: !r.isActive })
            toast(r.isActive ? `${r.name} 사용을 중지했어요.` : `${r.name} 사용을 재개했어요.`)
          }}
          className={cn(
            'relative h-6 w-11 rounded-full transition-colors duration-200 active:scale-95',
            r.isActive ? 'bg-brand-500' : 'bg-ink-200',
          )}
          aria-label="사용 여부"
        >
          <span
            className={cn(
              'absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-200',
              r.isActive ? 'left-6' : 'left-1',
            )}
          />
        </button>
      ),
    },
    {
      key: 'action',
      header: '',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" onClick={() => setEditing(r)}>
            수정
          </Button>
          <button
            onClick={() => setDeleteTarget(r)}
            className="rounded-full p-2 text-ink-400 transition-colors duration-200 hover:bg-rose-50 hover:text-rose-600"
            aria-label={`${r.name} 삭제`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ]

  const save = () => {
    const manager = managers.find((m) => m.id === draft.managerId)
    const payload = { ...draft, managerName: manager?.name ?? null }
    if (draft.id) {
      updateRoom(draft.id, payload)
      toast('공간 정보를 저장했어요.')
    } else {
      addRoom({ ...payload, id: `r_${Date.now()}` })
      toast('새 공간을 등록했어요.')
    }
    setEditing(null)
  }

  return (
    <>
      <PageHeader
        title="공간 관리"
        description="예약 방식과 인수인계 체크리스트를 공간마다 다르게 설정할 수 있어요."
        actions={
          <Button
            onClick={() => {
              setEditing({ ...BLANK })
              setDraft({ ...BLANK })
            }}
          >
            <Plus size={15} /> 공간 추가
          </Button>
        }
      />

      {bootLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <DataTable
          columns={columns}
          rows={rooms}
          emptyState={
            <EmptyState
              icon={<Building2 size={28} />}
              title="등록된 공간이 없어요"
              description="공간을 먼저 등록해야 선생님들이 시간표를 볼 수 있어요."
              action={
                <Button
                  onClick={() => {
                    setEditing({ ...BLANK })
                    setDraft({ ...BLANK })
                  }}
                >
                  첫 공간 등록하기
                </Button>
              }
            />
          }
        />
      )}

      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={draft.id ? `${draft.name} 수정` : '공간 추가'}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              취소
            </Button>
            <Button onClick={save} disabled={!draft.name.trim()}>
              저장
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">공간명</label>
              <input
                className="field"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">위치</label>
              <input
                className="field"
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">정원</label>
              <input
                type="number"
                className="field"
                value={draft.capacity}
                onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">고정 사용자</label>
              <select
                className="field"
                value={draft.managerId ?? ''}
                onChange={(e) => setDraft({ ...draft, managerId: e.target.value || null })}
              >
                <option value="">지정 안 함</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-ink-700">예약 방식</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  { v: 'fcfs' as BookingMode, t: '선착순', d: '누르면 즉시 확정' },
                  { v: 'approval' as BookingMode, t: '승인제', d: '담당자 승인 후 확정' },
                ]
              ).map((o) => (
                <button
                  key={o.v}
                  onClick={() => setDraft({ ...draft, bookingMode: o.v })}
                  className={cn(
                    'rounded-2xl p-5 text-left transition-all duration-200 active:scale-95',
                    draft.bookingMode === o.v
                      ? 'bg-brand-50 ring-2 ring-brand-400'
                      : 'bg-ink-100 hover:bg-ink-200',
                  )}
                >
                  <p className="text-sm font-bold text-ink-900">{o.t}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{o.d}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-ink-700">인수인계 체크리스트</label>
            <div className="space-y-2">
              {draft.checklist.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 rounded-2xl bg-ink-100 px-4 py-3">
                  <span className="flex-1 text-sm text-ink-700">{item}</span>
                  <button
                    onClick={() =>
                      setDraft({ ...draft, checklist: draft.checklist.filter((_, i) => i !== idx) })
                    }
                    className="rounded-full p-1.5 text-ink-400 transition-colors duration-200 hover:bg-white hover:text-rose-500"
                    aria-label="항목 삭제"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="field flex-1"
                placeholder="항목 추가 (예: 사물함 잠금)"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newItem.trim()) {
                    setDraft({ ...draft, checklist: [...draft.checklist, newItem.trim()] })
                    setNewItem('')
                  }
                }}
              />
              <Button
                variant="ghost"
                onClick={() => {
                  if (!newItem.trim()) return
                  setDraft({ ...draft, checklist: [...draft.checklist, newItem.trim()] })
                  setNewItem('')
                }}
              >
                추가
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `${deleteTarget.name} 삭제` : '공간 삭제'}
        description="이 공간의 예약·이슈 기록도 함께 삭제되고, 시간표에서는 연결이 해제됩니다. 되돌릴 수 없어요."
        confirmLabel="삭제"
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return
          const name = deleteTarget.name
          removeRoom(deleteTarget.id)
          toast(`${name} 공간을 삭제했어요.`)
          setDeleteTarget(null)
        }}
      />
    </>
  )
}
