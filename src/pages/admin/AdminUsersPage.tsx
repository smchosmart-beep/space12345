import { useEffect, useMemo, useState } from 'react'
import { KeyRound, Trash2, Upload, UserPlus, Users } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { supabase } from '@/integrations/supabase/client'

import {
  Button,
  DataTable,
  EmptyState,
  PageHeader,
  Skeleton,
  type Column,
} from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/dialogs'
import { Dialog, useToast } from '@/components/ui/overlay'
import { relativeTime } from '@/lib/utils'
import type { Role, User } from '@/types'

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'teacher', label: '일반 교사' },
  { value: 'roomManager', label: '특별실 고정 사용자' },
  { value: 'admin', label: '시스템 관리자' },
]

const CSV_PREVIEW = [
  { name: '한소율', email: 'syhan@sangmyung.es.kr' },
  { name: '오재현', email: 'jhoh@sangmyung.es.kr' },
  { name: '문가온', email: 'gamoon@sangmyung.es.kr' },
]

export function AdminUsersPage() {
  const { users, updateUser, removeUser, addUser, rooms, schoolCode, reissueSchoolCode, bootLoading } =
    useApp()
  const toast = useToast()
  const [addOpen, setAddOpen] = useState(false)
  const [csvOpen, setCsvOpen] = useState(false)
  const [reissueOpen, setReissueOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null)
  const [form, setForm] = useState({ name: '', email: '' })
  const [contacts, setContacts] = useState<Record<string, { email: string; lastSeenAt?: string }>>({})

  // 이메일/최근 접속은 관리자 전용 경로로만 조회 (일반 조회에서는 컬럼 차단됨)
  useEffect(() => {
    let alive = true
    supabase.rpc('admin_list_user_contacts').then(({ data }) => {
      if (!alive || !data) return
      const map: Record<string, { email: string; lastSeenAt?: string }> = {}
      for (const row of data as { id: string; email: string; last_seen_at: string | null }[]) {
        map[row.id] = { email: row.email, lastSeenAt: row.last_seen_at ?? undefined }
      }
      setContacts(map)
    })
    return () => {
      alive = false
    }
  }, [])

  const rows = useMemo(
    () =>
      users.map((u) => ({
        ...u,
        email: contacts[u.id]?.email ?? u.email,
        lastSeenAt: contacts[u.id]?.lastSeenAt ?? u.lastSeenAt,
      })),
    [users, contacts],
  )



  const columns: Column<User>[] = [
    {
      key: 'name',
      header: '이름',
      render: (u) => (
        <div>
          <p className="font-semibold text-ink-900">{u.name}</p>
          <p className="mt-0.5 text-xs text-ink-400">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: '역할',
      render: (u) => (
        <select
          value={u.role}
          onChange={(e) => {
            updateUser(u.id, { role: e.target.value as Role })
            toast(`${u.name} 선생님의 역할을 변경했어요.`)
          }}
          className="rounded-2xl bg-ink-100 px-3.5 py-2 text-xs font-semibold text-ink-700 outline-none transition-all duration-200 focus:ring-2 focus:ring-brand-400"
        >
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'rooms',
      header: '고정 사용 공간',
      render: (u) => (
        <div className="flex flex-wrap gap-1.5">
          {rooms.map((r) => {
            const on = u.managedRoomIds.includes(r.id)
            return (
              <button
                key={r.id}
                onClick={() =>
                  updateUser(u.id, {
                    managedRoomIds: on
                      ? u.managedRoomIds.filter((id) => id !== r.id)
                      : [...u.managedRoomIds, r.id],
                  })
                }
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 active:scale-95 ${
                  on ? 'bg-brand-50 text-brand-700' : 'bg-ink-100 text-ink-400 hover:bg-ink-200'
                }`}
              >
                {r.name}
              </button>
            )
          })}
        </div>
      ),
    },
    {
      key: 'status',
      header: '가입 상태',
      render: (u) =>
        u.verifiedAt ? (
          <span className="text-xs font-semibold text-brand-600">가입 완료</span>
        ) : (
          <span className="text-xs text-ink-400">미가입</span>
        ),
    },
    {
      key: 'lastSeen',
      header: '최근 접속',
      render: (u) => (
        <span className="text-xs text-ink-400">{u.lastSeenAt ? relativeTime(u.lastSeenAt) : '—'}</span>
      ),
    },
    {
      key: 'action',
      header: '',
      render: (u) => (
        <button
          onClick={() => setDeleteTarget(u)}
          className="rounded-2xl p-2 text-ink-400 transition-all duration-200 hover:bg-rose-50 hover:text-rose-500 active:scale-95"
          aria-label="삭제"
        >
          <Trash2 size={15} />
        </button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="사용자 관리"
        description="화이트리스트에 등록된 교직원만 서비스를 이용할 수 있어요."
        actions={
          <>
            <Button variant="ghost" onClick={() => setCsvOpen(true)}>
              <Upload size={15} /> CSV 일괄 등록
            </Button>
            <Button onClick={() => setAddOpen(true)}>
              <UserPlus size={15} /> 이메일 추가
            </Button>
          </>
        }
      />

      <div className="surface mb-6 flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
            <KeyRound size={19} />
          </span>
          <div>
            <p className="text-xs text-ink-500">현재 학교 인증 코드</p>
            <p className="mt-0.5 text-xl font-black tracking-[0.2em] text-ink-900">{schoolCode}</p>
          </div>
        </div>
        <Button variant="ghost" onClick={() => setReissueOpen(true)}>
          코드 재발급
        </Button>
      </div>

      {bootLoading ? (
        <Skeleton className="h-72" />
      ) : (
        <DataTable
          columns={columns}
          rows={users}
          emptyState={
            <EmptyState
              icon={<Users size={28} />}
              title="등록된 교직원이 없어요"
              description="CSV로 명단을 한 번에 올리면 학기 초 세팅이 금방 끝나요."
              action={
                <Button onClick={() => setCsvOpen(true)}>
                  <Upload size={15} /> CSV 일괄 등록
                </Button>
              }
            />
          }
        />
      )}

      {/* 이메일 추가 */}
      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="교직원 추가"
        description="추가된 이메일로 구글 로그인하면 인증 코드 없이 바로 통과합니다."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              취소
            </Button>
            <Button
              disabled={!form.name.trim() || !form.email.trim()}
              onClick={() => {
                addUser({
                  id: `u_${Date.now()}`,
                  name: form.name.trim(),
                  email: form.email.trim(),
                  role: 'teacher',
                  managedRoomIds: [],
                  verifiedAt: null,
                })
                setForm({ name: '', email: '' })
                setAddOpen(false)
                toast('화이트리스트에 추가했어요.')
              }}
            >
              추가
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <input
            className="field"
            placeholder="이름"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="field"
            placeholder="이메일"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
      </Dialog>

      {/* CSV 일괄 등록 */}
      <Dialog
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="CSV 일괄 등록"
        description="이름, 이메일 두 개 열로 구성된 파일을 올려 주세요."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCsvOpen(false)}>
              취소
            </Button>
            <Button
              onClick={() => {
                CSV_PREVIEW.forEach((row, i) =>
                  addUser({
                    id: `u_csv_${Date.now()}_${i}`,
                    name: row.name,
                    email: row.email,
                    role: 'teacher',
                    managedRoomIds: [],
                    verifiedAt: null,
                  }),
                )
                setCsvOpen(false)
                toast(`${CSV_PREVIEW.length}명을 등록했어요.`)
              }}
            >
              {CSV_PREVIEW.length}명 등록
            </Button>
          </>
        }
      >
        <div className="rounded-2xl bg-ink-100/60 p-5">
          <p className="mb-3 text-xs font-semibold text-ink-500">파싱 결과 미리보기 (mock)</p>
          <div className="space-y-2">
            {CSV_PREVIEW.map((r) => (
              <div key={r.email} className="flex items-center justify-between text-sm">
                <span className="font-semibold text-ink-900">{r.name}</span>
                <span className="text-ink-500">{r.email}</span>
              </div>
            ))}
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={reissueOpen}
        title="인증 코드를 재발급할까요?"
        description="기존 코드는 즉시 무효화됩니다. 아직 가입하지 않은 선생님들께 새 코드를 다시 공유해야 해요."
        confirmLabel="재발급"
        danger
        onClose={() => setReissueOpen(false)}
        onConfirm={() => {
          reissueSchoolCode()
          setReissueOpen(false)
          toast('새 인증 코드를 발급했어요.')
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`${deleteTarget?.name} 선생님을 삭제할까요?`}
        description="화이트리스트에서 제거되며 더 이상 로그인할 수 없습니다."
        confirmLabel="삭제"
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) removeUser(deleteTarget.id)
          setDeleteTarget(null)
          toast('삭제했어요.')
        }}
      />
    </>
  )
}
