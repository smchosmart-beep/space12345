import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { ReservationStatus, SlotStatus, IssueStatus } from '@/types'

/* -------------------------------- Button -------------------------------- */

type Variant = 'primary' | 'ghost' | 'danger' | 'outline' | 'subtle'

export function Button({
  variant = 'primary',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: 'bg-brand-500 text-white shadow-sm hover:bg-brand-600 hover:shadow-md',
    ghost: 'bg-ink-100 text-ink-700 hover:bg-ink-200',
    danger: 'bg-rose-50 text-rose-600 hover:bg-rose-100',
    outline: 'bg-white text-ink-700 shadow-sm hover:shadow-md',
    subtle: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  }
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-50',
        styles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

/* --------------------------------- Badge -------------------------------- */

const BADGE_MAP: Record<string, { label: string; className: string }> = {
  confirmed: { label: '확정', className: 'bg-brand-50 text-brand-700' },
  pending: { label: '승인 대기', className: 'bg-amber-50 text-amber-700' },
  rejected: { label: '반려', className: 'bg-rose-50 text-rose-600' },
  cancelled: { label: '취소됨', className: 'bg-ink-100 text-ink-500' },
  available: { label: '예약 가능', className: 'bg-brand-50 text-brand-700' },
  fixed: { label: '고정 시간표', className: 'bg-ink-100 text-ink-500' },
  released: { label: '반납됨', className: 'bg-sky-50 text-sky-700' },
  reserved: { label: '예약됨', className: 'bg-brand-50 text-brand-700' },
  blocked: { label: '사용 불가', className: 'bg-ink-200 text-ink-500' },
  open: { label: '미조치', className: 'bg-rose-50 text-rose-600' },
  resolved: { label: '조치 완료', className: 'bg-ink-100 text-ink-500' },
  fcfs: { label: '선착순', className: 'bg-brand-50 text-brand-700' },
  approval: { label: '승인제', className: 'bg-violet-50 text-violet-700' },
}

export function StatusBadge({
  status,
  className,
}: {
  status: ReservationStatus | SlotStatus | IssueStatus | 'fcfs' | 'approval'
  className?: string
}) {
  const cfg = BADGE_MAP[status] ?? { label: status, className: 'bg-ink-100 text-ink-500' }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold',
        cfg.className,
        className,
      )}
    >
      {cfg.label}
    </span>
  )
}

/* ------------------------------- Skeleton ------------------------------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />
}

export function CardSkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="surface p-6">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-3 h-3 w-2/3" />
          <Skeleton className="mt-2 h-3 w-1/2" />
        </div>
      ))}
    </div>
  )
}

/* ------------------------------ EmptyState ------------------------------ */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-14 text-center shadow-sm">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
        {icon}
      </div>
      <p className="text-base font-semibold text-ink-900">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ onRetry, message }: { onRetry: () => void; message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-14 text-center shadow-sm">
      <p className="text-base font-semibold text-ink-900">
        {message ?? '정보를 불러오지 못했어요'}
      </p>
      <p className="mt-1.5 text-sm text-ink-500">잠시 후 다시 시도해 주세요.</p>
      <Button variant="ghost" className="mt-5" onClick={onRetry}>
        다시 불러오기
      </Button>
    </div>
  )
}

/* ------------------------------ PageHeader ------------------------------ */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/* ------------------------------- Section -------------------------------- */

export function Section({
  title,
  action,
  children,
  className,
}: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('mb-8', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between">
          {title && <h2 className="text-sm font-bold text-ink-700">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/* ------------------------------- DataTable ------------------------------ */

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  className?: string
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  emptyState,
}: {
  columns: Column<T>[]
  rows: T[]
  emptyState?: ReactNode
}) {
  if (rows.length === 0 && emptyState) return <>{emptyState}</>
  return (
    <div className="surface overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-ink-100/60 text-left text-xs font-semibold text-ink-500">
              {columns.map((c) => (
                <th key={c.key} className={cn('whitespace-nowrap px-6 py-3.5', c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="transition-colors duration-200 hover:bg-ink-100/40">
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-6 py-4 align-middle', c.className)}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* -------------------------------- Select -------------------------------- */

export function Select({
  value,
  onChange,
  options,
  className,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  className?: string
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-ink-700 shadow-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-brand-400',
        className,
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

/* ------------------------------ FilterChips ----------------------------- */

export function FilterChips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-95',
            value === o.value
              ? 'bg-brand-500 text-white shadow-sm'
              : 'bg-white text-ink-500 shadow-sm hover:-translate-y-0.5 hover:text-ink-700 hover:shadow-md',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
