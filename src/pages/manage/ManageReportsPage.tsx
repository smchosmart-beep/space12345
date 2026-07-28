import { useState } from 'react'
import { Paperclip, Sparkles } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import {
  Button,
  CardSkeletonList,
  EmptyState,
  FilterChips,
  PageHeader,
  Select,
  StatusBadge,
} from '@/components/ui/primitives'
import { Dialog, useToast } from '@/components/ui/overlay'
import { relativeTime } from '@/lib/utils'
import type { IssueReport } from '@/types'

export function ManageReportsPage() {
  const { issueReports, resolveIssue, currentUser, rooms, bootLoading } = useApp()
  const toast = useToast()
  const [roomFilter, setRoomFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'open' | 'resolved'>('open')
  const [resolveTarget, setResolveTarget] = useState<IssueReport | null>(null)
  const [note, setNote] = useState('')

  const managedRooms = rooms.filter((r) => currentUser?.managedRoomIds.includes(r.id))

  const rows = issueReports.filter((i) => {
    if (!currentUser?.managedRoomIds.includes(i.roomId)) return false
    if (roomFilter !== 'all' && i.roomId !== roomFilter) return false
    return i.status === statusFilter
  })

  return (
    <>
      <PageHeader
        title="이슈 리포트"
        description="선생님들이 남긴 기자재 고장·특이사항입니다."
        actions={
          <Select
            value={roomFilter}
            onChange={setRoomFilter}
            options={[
              { value: 'all', label: '내 공간 전체' },
              ...managedRooms.map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
        }
      />

      <div className="mb-6">
        <FilterChips
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'open' as const, label: '미조치' },
            { value: 'resolved' as const, label: '조치 완료' },
          ]}
        />
      </div>

      {bootLoading ? (
        <CardSkeletonList count={3} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={28} />}
          title={statusFilter === 'open' ? '접수된 이슈가 없어요' : '조치 완료된 이슈가 없어요'}
          description={
            statusFilter === 'open'
              ? '내 공간이 모두 멀쩡한 상태예요. 새 신고가 오면 알림으로 알려드릴게요.'
              : '조치를 완료하면 이곳에 기록으로 남습니다.'
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map((i) => (
            <div
              key={i.id}
              className={`surface overflow-hidden p-6 ${i.status === 'open' ? 'border-l-4 border-l-rose-400' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <p className="text-base font-bold text-ink-900">{i.roomName}</p>
                    <StatusBadge status={i.status} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-700">{i.content}</p>
                  <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-400">
                    <span>{i.reporterName} 선생님</span>
                    <span>{relativeTime(i.createdAt)}</span>
                    {i.attachmentName && (
                      <span className="flex items-center gap-1 text-brand-600">
                        <Paperclip size={11} /> {i.attachmentName}
                      </span>
                    )}
                  </p>
                  {i.resolveNote && (
                    <div className="mt-3 rounded-2xl bg-ink-100/70 p-4">
                      <p className="text-xs font-semibold text-ink-500">조치 내용</p>
                      <p className="mt-1 text-sm text-ink-700">{i.resolveNote}</p>
                    </div>
                  )}
                </div>

                {i.status === 'open' && (
                  <Button
                    onClick={() => {
                      setResolveTarget(i)
                      setNote('')
                    }}
                  >
                    조치 완료
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title="조치 완료 처리"
        description="어떻게 처리했는지 남겨 두면 다음에 같은 문제가 생겼을 때 도움이 돼요."
        footer={
          <>
            <Button variant="ghost" onClick={() => setResolveTarget(null)}>
              취소
            </Button>
            <Button
              onClick={() => {
                if (!resolveTarget) return
                resolveIssue(resolveTarget.id, note.trim() || undefined)
                toast('조치 완료로 처리했어요.')
                setResolveTarget(null)
              }}
            >
              완료 처리
            </Button>
          </>
        }
      >
        <textarea
          className="field min-h-[100px] resize-none"
          placeholder="예) 행정실에 요청하여 부품 교체 완료 (선택 입력)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Dialog>
    </>
  )
}
