import { useMemo, useState } from 'react'
import { DoorOpen, MapPin, Search, Users2, Wrench } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useNav } from '@/context/NavContext'
import {
  Button,
  EmptyState,
  FilterChips,
  PageHeader,
  Skeleton,
  StatusBadge,
} from '@/components/ui/primitives'
import { TODAY_ISO, THIS_WEEK_START } from '@/mocks'

type Filter = 'all' | 'fcfs' | 'approval' | 'open'

export function RoomsPage() {
  const { rooms, getSlots, bootLoading } = useApp()
  const { navigate } = useNav()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const slots = getSlots(THIS_WEEK_START) ?? []

  const remainingByRoom = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of slots) {
      if (s.date !== TODAY_ISO) continue
      if (s.status === 'available' || s.status === 'released') {
        map.set(s.roomId, (map.get(s.roomId) ?? 0) + 1)
      }
    }
    return map
  }, [slots])

  const filtered = rooms.filter((room) => {
    if (query && !`${room.name}${room.location}`.includes(query)) return false
    if (filter === 'fcfs') return room.bookingMode === 'fcfs'
    if (filter === 'approval') return room.bookingMode === 'approval'
    if (filter === 'open') return (remainingByRoom.get(room.id) ?? 0) > 0
    return true
  })

  if (bootLoading) {
    return (
      <>
        <PageHeader title="특별실" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title="특별실" description="공간을 눌러 주간 시간표를 확인하고 바로 예약하세요." />

      <div className="mb-6 space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            className="field pl-11"
            placeholder="공간 이름이나 위치로 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <FilterChips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: '전체' },
            { value: 'fcfs', label: '선착순' },
            { value: 'approval', label: '승인제' },
            { value: 'open', label: '지금 비어 있음' },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<DoorOpen size={28} />}
          title="조건에 맞는 공간이 없어요"
          description="검색어를 지우거나 필터를 초기화하면 전체 공간을 볼 수 있어요."
          action={
            <Button
              variant="ghost"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              필터 초기화
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((room) => {
            const remaining = remainingByRoom.get(room.id) ?? 0
            return (
              <button
                key={room.id}
                onClick={() => navigate(`/rooms/${room.id}`)}
                className="surface surface-hover p-6 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-ink-900">{room.name}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-400">
                      <MapPin size={12} /> {room.location}
                    </p>
                  </div>
                  <StatusBadge status={room.bookingMode} />
                </div>

                <div className="mt-5 flex items-center gap-4 text-xs text-ink-500">
                  <span className="flex items-center gap-1.5">
                    <Users2 size={13} /> {room.capacity}명
                  </span>
                  {room.managerName ? (
                    <span>고정 {room.managerName}</span>
                  ) : (
                    <span className="text-brand-600">고정 사용자 없음</span>
                  )}
                  {room.openIssueCount > 0 && (
                    <span className="flex items-center gap-1 font-semibold text-rose-500">
                      <Wrench size={13} /> {room.openIssueCount}
                    </span>
                  )}
                </div>

                <div className="mt-4 border-t border-ink-100 pt-4">
                  {!room.isActive ? (
                    <p className="text-xs text-ink-400">사용 중지된 공간</p>
                  ) : remaining > 0 ? (
                    <p className="text-xs font-semibold text-brand-600">오늘 {remaining}교시 비어 있어요</p>
                  ) : (
                    <p className="text-xs text-ink-400">오늘은 남은 자리가 없어요</p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}
