import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3, Download } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import {
  Button,
  DataTable,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
  type Column,
} from '@/components/ui/primitives'
import { useToast } from '@/components/ui/overlay'
import { downloadCsv, monthLabel } from '@/lib/utils'
import { mockStats, statBuckets } from '@/mocks'

const PIE_COLORS = ['#10B981', '#34D399', '#6EE7B7', '#A7F3D0', '#059669', '#047857']

interface TableRow {
  id: string
  roomName: string
  bucket: string
  count: number
  rate: number
}

export function AdminStatsPage() {
  const { issueReports, bootLoading } = useApp()
  const toast = useToast()
  const [bucket, setBucket] = useState(statBuckets[statBuckets.length - 1])
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null)

  const current = useMemo(() => mockStats.filter((s) => s.bucket === bucket), [bucket])

  const summary = useMemo(() => {
    const total = current.reduce((a, s) => a + s.reservationCount, 0)
    const avgRate = current.length
      ? current.reduce((a, s) => a + s.occupancyRate, 0) / current.length
      : 0
    const top = [...current].sort((a, b) => b.reservationCount - a.reservationCount)[0]
    return { total, avgRate, top }
  }, [current])

  const byRoom = current.map((s) => ({ name: s.roomName, count: s.reservationCount, id: s.roomId }))

  const trend = statBuckets.map((b) => ({
    name: monthLabel(b),
    count: mockStats.filter((s) => s.bucket === b).reduce((a, s) => a + s.reservationCount, 0),
  }))

  const gradeData = useMemo(() => {
    const multi = current.find((s) => s.roomId === 'r4')
    return (multi?.byGrade ?? []).map((g) => ({ name: `${g.grade}학년`, value: g.count }))
  }, [current])

  const tableRows: TableRow[] = current
    .filter((s) => !selectedRoom || s.roomId === selectedRoom)
    .map((s) => ({
      id: `${s.roomId}_${s.bucket}`,
      roomName: s.roomName,
      bucket: s.bucket,
      count: s.reservationCount,
      rate: s.occupancyRate,
    }))

  const columns: Column<TableRow>[] = [
    { key: 'room', header: '공간', render: (r) => <span className="font-semibold">{r.roomName}</span> },
    { key: 'bucket', header: '기간', render: (r) => <span className="text-ink-500">{r.bucket}</span> },
    { key: 'count', header: '예약 건수', render: (r) => <span>{r.count}건</span> },
    {
      key: 'rate',
      header: '가동률',
      render: (r) => <span className="font-semibold text-brand-600">{Math.round(r.rate * 100)}%</span>,
    },
  ]

  const exportCsv = () => {
    downloadCsv(`space1234_${bucket}.csv`, [
      ['공간', '기간', '예약 건수', '가동률(%)'],
      ...tableRows.map((r) => [r.roomName, r.bucket, r.count, Math.round(r.rate * 100)]),
    ])
    toast('CSV 파일을 내려받았어요.')
  }

  if (bootLoading) {
    return (
      <>
        <PageHeader title="통계" />
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </>
    )
  }

  if (current.length === 0) {
    return (
      <>
        <PageHeader title="통계" />
        <EmptyState
          icon={<BarChart3 size={28} />}
          title="선택한 기간에 예약 데이터가 없어요"
          description="다른 기간을 선택하거나, 학기가 시작되면 다시 확인해 주세요."
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="통계"
        description="공간이 실제로 얼마나 쓰이는지 확인하고 학교 계획에 활용하세요."
        actions={
          <>
            <Select
              value={bucket}
              onChange={(v) => {
                setBucket(v)
                setSelectedRoom(null)
              }}
              options={statBuckets.map((b) => ({ value: b, label: `${b.split('-')[0]}년 ${monthLabel(b)}` }))}
            />
            <Button onClick={exportCsv}>
              <Download size={15} /> CSV 다운로드
            </Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: '총 예약 건수', value: `${summary.total}건` },
          { label: '평균 가동률', value: `${Math.round(summary.avgRate * 100)}%` },
          { label: '최다 사용 공간', value: summary.top?.roomName ?? '—' },
          {
            label: '미조치 리포트',
            value: `${issueReports.filter((i) => i.status === 'open').length}건`,
          },
        ].map((c) => (
          <div key={c.label} className="surface p-6">
            <p className="text-xs text-ink-500">{c.label}</p>
            <p className="mt-2 text-2xl font-black tracking-tight text-ink-900">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <div className="surface p-6">
          <p className="mb-5 text-sm font-bold text-ink-700">공간별 사용 빈도</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byRoom} layout="vertical" margin={{ left: 12 }}>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="name"
                width={72}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: '#64748B' }}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 4px 16px rgba(15,23,42,.08)' }}
                formatter={(v) => [`${v}건`, '예약']}
              />
              <Bar
                dataKey="count"
                radius={[8, 8, 8, 8]}
                onClick={(d: { id?: string }) => setSelectedRoom(d.id ?? null)}
                cursor="pointer"
              >
                {byRoom.map((r) => (
                  <Cell
                    key={r.id}
                    fill={!selectedRoom || selectedRoom === r.id ? '#10B981' : '#D1FAE5'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="surface p-6">
          <p className="mb-5 text-sm font-bold text-ink-700">월별 예약 추이</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trend}>
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94A3B8' }} width={32} />
              <Tooltip
                contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 4px 16px rgba(15,23,42,.08)' }}
                formatter={(v) => [`${v}건`, '예약']}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#10B981"
                strokeWidth={3}
                dot={{ r: 4, fill: '#10B981' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="surface p-6">
          <p className="mb-2 text-sm font-bold text-ink-700">다목적실 학년별 점유율</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={gradeData} dataKey="value" innerRadius={52} outerRadius={82} paddingAngle={3}>
                {gradeData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 4px 16px rgba(15,23,42,.08)' }}
                formatter={(v, n) => [`${v}건`, String(n)]}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
            {gradeData.map((g, i) => (
              <span key={g.name} className="flex items-center gap-1.5 text-xs text-ink-500">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                />
                {g.name}
              </span>
            ))}
          </div>
        </div>

        <div>
          {selectedRoom && (
            <button
              onClick={() => setSelectedRoom(null)}
              className="mb-2 text-xs font-semibold text-brand-600"
            >
              공간 필터 해제
            </button>
          )}
          <DataTable columns={columns} rows={tableRows} />
        </div>
      </div>
    </>
  )
}
