import { useEffect, useState } from 'react'
import { AlertTriangle, CalendarClock, CheckCircle2, Info, Paperclip } from 'lucide-react'
import { Dialog } from '@/components/ui/overlay'
import { Button, StatusBadge } from '@/components/ui/primitives'
import type { BookingConflict, Period, Reservation, Room, Slot } from '@/types'
import { cn, formatKoreanDate } from '@/lib/utils'

/* --------------------------- ReservationDialog -------------------------- */

export function ReservationDialog({
  open,
  room,
  slot,
  period,
  conflictError,
  conflicts = [],
  onOpenSchedule,
  onClose,
  onSubmit,
}: {
  open: boolean
  room: Room | null
  slot: Slot | null
  period: Period | null
  conflictError: string | null
  /** 내 시간표·기존 예약과의 겹침 */
  conflicts?: BookingConflict[]
  onOpenSchedule?: () => void
  onClose: () => void
  onSubmit: (payload: { purpose: string; headcount: number }) => void
}) {
  const [purpose, setPurpose] = useState('')
  const [headcount, setHeadcount] = useState(24)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setPurpose('')
      setHeadcount(24)
      setSubmitting(false)
    }
  }, [open])

  if (!room || !slot || !period) return null
  const isApproval = room.bookingMode === 'approval'
  const hasWarn = conflicts.some((c) => c.level === 'warn')

  const submit = () => {
    if (!purpose.trim()) return
    setSubmitting(true)
    setTimeout(() => onSubmit({ purpose: purpose.trim(), headcount }), 350)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isApproval ? '사용 신청' : '예약하기'}
      description={
        isApproval
          ? '담당 선생님의 승인 후 확정됩니다.'
          : '선착순 공간입니다. 예약하면 바로 확정돼요.'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button
            variant={hasWarn ? 'danger' : 'primary'}
            onClick={submit}
            disabled={!purpose.trim() || submitting}
          >
            {submitting
              ? '처리 중…'
              : hasWarn
                ? '겹치지만 진행하기'
                : isApproval
                  ? '신청하기'
                  : '예약하기'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-ink-100/60 p-5">
          <div className="flex items-center justify-between">
            <p className="text-base font-bold text-ink-900">{room.name}</p>
            <StatusBadge status={room.bookingMode} />
          </div>
          <p className="mt-1.5 text-sm text-ink-500">
            {formatKoreanDate(slot.date)} · {period.label} ({period.startTime}–{period.endTime})
          </p>
          {slot.status === 'released' && (
            <p className="mt-2 text-xs font-semibold text-sky-700">
              고정 시간표에서 반납된 자리입니다.
            </p>
          )}
        </div>

        {conflicts.length > 0 && (
          <div className="space-y-2">
            {conflicts.map((c, i) => (
              <div
                key={i}
                className={cn(
                  'flex items-start gap-2.5 rounded-2xl p-4',
                  c.level === 'warn' ? 'bg-amber-50' : 'bg-sky-50',
                )}
              >
                {c.level === 'warn' ? (
                  <CalendarClock size={16} className="mt-0.5 shrink-0 text-amber-600" />
                ) : (
                  <Info size={16} className="mt-0.5 shrink-0 text-sky-600" />
                )}
                <div className="min-w-0">
                  <p
                    className={cn(
                      'text-sm font-semibold',
                      c.level === 'warn' ? 'text-amber-800' : 'text-sky-800',
                    )}
                  >
                    {c.title}
                  </p>
                  <p
                    className={cn(
                      'mt-0.5 text-xs leading-relaxed',
                      c.level === 'warn' ? 'text-amber-700' : 'text-sky-700',
                    )}
                  >
                    {c.detail}
                  </p>
                </div>
              </div>
            ))}
            {onOpenSchedule && (
              <button
                onClick={onOpenSchedule}
                className="px-1 text-xs font-semibold text-brand-600 transition-opacity duration-200 hover:opacity-70"
              >
                내 시간표 수정하기
              </button>
            )}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink-700">사용 목적</label>
          <input
            className="field"
            placeholder="예) 5학년 학년 다모임"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            autoFocus
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink-700">사용 인원</label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={room.capacity}
              value={headcount}
              onChange={(e) => setHeadcount(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-ink-200 accent-brand-500"
            />
            <span className="w-20 shrink-0 text-right text-sm font-semibold text-ink-900">
              {headcount}명
              <span className="ml-1 text-xs font-normal text-ink-400">/{room.capacity}</span>
            </span>
          </div>
        </div>

        {conflictError && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 p-4">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-500" />
            <p className="text-sm leading-relaxed text-rose-600">{conflictError}</p>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/* --------------------------- IssueReportDialog -------------------------- */

export function IssueReportDialog({
  open,
  room,
  reservations,
  onClose,
  onSubmit,
}: {
  open: boolean
  room: Room | null
  reservations: Reservation[]
  onClose: () => void
  onSubmit: (payload: { content: string; reservationId?: string; attachmentName?: string }) => void
}) {
  const [content, setContent] = useState('')
  const [reservationId, setReservationId] = useState('')
  const [attachment, setAttachment] = useState('')

  useEffect(() => {
    if (open) {
      setContent('')
      setReservationId('')
      setAttachment('')
    }
  }, [open])

  if (!room) return null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="이슈 신고"
      description={`${room.name}에서 발견한 고장이나 특이사항을 담당 선생님께 전달합니다.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button
            onClick={() =>
              onSubmit({
                content: content.trim(),
                reservationId: reservationId || undefined,
                attachmentName: attachment || undefined,
              })
            }
            disabled={!content.trim()}
          >
            신고하기
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {reservations.length > 0 && (
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink-700">
              관련 예약 <span className="font-normal text-ink-400">(선택)</span>
            </label>
            <select
              className="field"
              value={reservationId}
              onChange={(e) => setReservationId(e.target.value)}
            >
              <option value="">선택 안 함</option>
              {reservations.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatKoreanDate(r.date)} {r.periodLabels.join(', ')} · {r.purpose}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink-700">내용</label>
          <textarea
            className="field min-h-[120px] resize-none"
            placeholder="예) 3번 PC 마우스가 클릭되지 않습니다."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>

        <button
          onClick={() => setAttachment(attachment ? '' : 'photo_2026-07-26.jpg')}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-medium transition-all duration-200 active:scale-95',
            attachment ? 'bg-brand-50 text-brand-700' : 'bg-ink-100 text-ink-500 hover:bg-ink-200',
          )}
        >
          <Paperclip size={15} />
          {attachment || '사진 첨부 (선택)'}
        </button>
      </div>
    </Dialog>
  )
}

/* ---------------------------- ChecklistDialog --------------------------- */

export function ChecklistDialog({
  open,
  roomName,
  items,
  onLater,
  onComplete,
}: {
  open: boolean
  roomName: string
  items: string[]
  onLater: () => void
  onComplete: () => void
}) {
  const [checked, setChecked] = useState<string[]>([])

  useEffect(() => {
    if (open) setChecked([])
  }, [open])

  const allDone = items.length > 0 && checked.length === items.length

  return (
    <Dialog
      open={open}
      onClose={onLater}
      title={`${roomName} 사용이 10분 뒤 종료돼요`}
      description="다음 선생님을 위해 아래 항목을 확인해 주세요."
      footer={
        <>
          <Button variant="ghost" onClick={onLater}>
            나중에
          </Button>
          <Button onClick={onComplete} disabled={!allDone}>
            완료
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {items.map((item) => {
          const on = checked.includes(item)
          return (
            <button
              key={item}
              onClick={() => setChecked((prev) => (on ? prev.filter((i) => i !== item) : [...prev, item]))}
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl px-5 py-4 text-left text-sm font-medium transition-all duration-200 active:scale-[0.98]',
                on ? 'bg-brand-50 text-brand-800' : 'bg-ink-100 text-ink-700 hover:bg-ink-200',
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                  on ? 'bg-brand-500 text-white' : 'bg-white text-transparent',
                )}
              >
                <CheckCircle2 size={13} />
              </span>
              {item}
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}

/* ----------------------------- ConfirmDialog ---------------------------- */

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '확인',
  danger,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  danger?: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            닫기
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}

/* ------------------------------ RejectDialog ---------------------------- */

export function RejectDialog({
  open,
  request,
  onClose,
  onSubmit,
}: {
  open: boolean
  request: Reservation | null
  onClose: () => void
  onSubmit: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) setReason('')
  }, [open])

  if (!request) return null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="신청 반려"
      description={`${request.userName} 선생님의 ${request.roomName} 신청을 반려합니다. 사유는 신청자에게 그대로 전달돼요.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="danger" onClick={() => onSubmit(reason.trim())} disabled={!reason.trim()}>
            반려하기
          </Button>
        </>
      }
    >
      <textarea
        className="field min-h-[100px] resize-none"
        placeholder="예) 같은 시간 전교 행사 리허설이 예정되어 있습니다."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        autoFocus
      />
    </Dialog>
  )
}
