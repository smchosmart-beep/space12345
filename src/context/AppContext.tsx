import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppNotification,
  AuthStatus,
  IssueReport,
  Period,
  Reservation,
  Room,
  ScheduleEntry,
  Slot,
  User,
} from '@/types'
import {
  mockIssueReports,
  mockNotifications,
  mockPendingRequests,
  mockPeriods,
  mockReservations,
  mockRooms,
  mockScheduleEntries,
  mockUsers,
  mockWeeklyOverrides,
  THIS_WEEK_START,
} from '@/mocks'
import { weekDates } from '@/lib/utils'

interface AppState {
  /* 인증 */
  authStatus: AuthStatus
  currentUser: User | null
  signIn: (userId?: string) => void
  signOut: () => void
  verifyCode: (code: string) => boolean
  switchUser: (userId: string) => void

  /* 마스터 데이터 */
  rooms: Room[]
  periods: Period[]
  updateRoom: (roomId: string, patch: Partial<Room>) => void
  addRoom: (room: Room) => void

  /* 슬롯 — 담당자 시간표에서 파생되고, 날짜 단위 예외만 따로 저장한다 */
  getSlots: (weekStart: string) => Slot[]
  updateSlot: (weekStart: string, slotId: string, patch: Partial<Slot>) => void
  clearSlotOverride: (slotId: string) => void

  /* 예약 */
  reservations: Reservation[]
  pendingRequests: Reservation[]
  createReservation: (r: Reservation) => void
  updateReservation: (id: string, patch: Partial<Reservation>) => void
  decideRequest: (id: string, decision: 'approved' | 'rejected', reason?: string) => void

  /* 이슈 */
  issueReports: IssueReport[]
  createIssue: (issue: IssueReport) => void
  resolveIssue: (id: string, note?: string) => void

  /* 알림 */
  notifications: AppNotification[]
  unreadCount: number
  markAllRead: () => void
  markRead: (id: string) => void

  /* 개인 시간표 */
  scheduleEntries: ScheduleEntry[]
  upsertScheduleEntry: (entry: ScheduleEntry) => void
  removeScheduleEntry: (id: string) => void
  clearMySchedule: (userId: string) => void

  /* 사용자 관리 */
  users: User[]
  updateUser: (id: string, patch: Partial<User>) => void
  removeUser: (id: string) => void
  addUser: (user: User) => void
  schoolCode: string
  reissueSchoolCode: () => void

  /* 전역 로딩 데모 */
  bootLoading: boolean
}

const AppContext = createContext<AppState | null>(null)

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function makeCode() {
  return Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('anonymous')
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [users, setUsers] = useState<User[]>(mockUsers)
  const [rooms, setRooms] = useState<Room[]>(mockRooms)
  const [slotOverrides, setSlotOverrides] = useState<Record<string, Partial<Slot>>>({})
  const [reservations, setReservations] = useState<Reservation[]>(mockReservations)
  const [pendingRequests, setPendingRequests] = useState<Reservation[]>(mockPendingRequests)
  const [issueReports, setIssueReports] = useState<IssueReport[]>(mockIssueReports)
  const [notifications, setNotifications] = useState<AppNotification[]>(mockNotifications)
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>(mockScheduleEntries)
  const [schoolCode, setSchoolCode] = useState('SM2026')
  const [bootLoading, setBootLoading] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => setBootLoading(false), 600)
    return () => clearTimeout(t)
  }, [])

  // 이번 주 데모용 예외를 슬롯 id로 변환해 주입한다
  useEffect(() => {
    const dates = weekDates(THIS_WEEK_START)
    const seeded: Record<string, Partial<Slot>> = {}
    for (const o of mockWeeklyOverrides) {
      const date = dates[o.dayIdx]
      if (!date) continue
      seeded[`${o.roomId}_${date}_${o.periodId}`] = o.patch
    }
    for (const r of mockReservations) {
      if (r.status !== 'confirmed' && r.status !== 'pending') continue
      for (const pid of r.periodIds) {
        seeded[`${r.roomId}_${r.date}_${pid}`] = {
          status: r.status === 'pending' ? 'pending' : 'reserved',
          reservationId: r.id,
          reservedByName: r.userName,
          purpose: r.purpose,
        }
      }
    }
    setSlotOverrides((prev) => ({ ...seeded, ...prev }))
  }, [])

  const signIn = useCallback(
    (userId = 'u1') => {
      const user = users.find((u) => u.id === userId) ?? users[0]
      setCurrentUser(user)
      setAuthStatus(user.verifiedAt ? 'verified' : 'unverified')
    },
    [users],
  )

  const signOut = useCallback(() => {
    setCurrentUser(null)
    setAuthStatus('anonymous')
  }, [])

  const verifyCode = useCallback(
    (code: string) => {
      if (code.trim().toUpperCase() !== schoolCode) return false
      const stamped = new Date().toISOString()
      setCurrentUser((u) => (u ? { ...u, verifiedAt: stamped } : u))
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser?.id ? { ...u, verifiedAt: stamped } : u)),
      )
      setAuthStatus('verified')
      return true
    },
    [schoolCode, currentUser?.id],
  )

  const switchUser = useCallback(
    (userId: string) => {
      const user = users.find((u) => u.id === userId)
      if (!user) return
      setCurrentUser(user)
      setAuthStatus(user.verifiedAt ? 'verified' : 'unverified')
    },
    [users],
  )

  /**
   * 슬롯은 저장된 레코드가 아니라 계산 결과다.
   *   1) 공간이 비활성이면 blocked
   *   2) 담당자(고정 사용자) 시간표에 그 공간 항목이 있으면 fixed
   *   3) 아니면 available
   *   4) 마지막에 날짜 단위 예외(예약·반납 등)를 덮어씌운다
   */
  const getSlots = useCallback(
    (weekStart: string): Slot[] => {
      const dates = weekDates(weekStart)
      const out: Slot[] = []
      for (const room of rooms) {
        dates.forEach((date, dayIdx) => {
          for (const period of mockPeriods) {
            const id = `${room.id}_${date}_${period.id}`
            const base: Slot = {
              id,
              roomId: room.id,
              date,
              periodId: period.id,
              status: room.isActive ? 'available' : 'blocked',
            }

            if (room.isActive) {
              const owner = scheduleEntries.find(
                (e) => e.roomId === room.id && e.dayIdx === dayIdx && e.periodId === period.id,
              )
              if (owner) {
                base.status = 'fixed'
                base.fixedLabel = owner.label
                base.fixedOwnerId = owner.userId
              }
            }

            out.push(slotOverrides[id] ? { ...base, ...slotOverrides[id] } : base)
          }
        })
      }
      return out
    },
    [rooms, scheduleEntries, slotOverrides],
  )

  const updateSlot = useCallback((_weekStart: string, slotId: string, patch: Partial<Slot>) => {
    setSlotOverrides((prev) => ({ ...prev, [slotId]: { ...(prev[slotId] ?? {}), ...patch } }))
  }, [])

  const clearSlotOverride = useCallback((slotId: string) => {
    setSlotOverrides((prev) => {
      const next = { ...prev }
      delete next[slotId]
      return next
    })
  }, [])

  const createReservation = useCallback((r: Reservation) => {
    setReservations((prev) => [r, ...prev])
    if (r.status === 'pending') setPendingRequests((prev) => [r, ...prev])
  }, [])

  const updateReservation = useCallback((id: string, patch: Partial<Reservation>) => {
    setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }, [])

  const decideRequest = useCallback(
    (id: string, decision: 'approved' | 'rejected', reason?: string) => {
      const now = new Date().toISOString()
      const status = decision === 'approved' ? 'confirmed' : 'rejected'
      setPendingRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status, decidedAt: now, rejectReason: reason } : r)),
      )
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status, decidedAt: now, rejectReason: reason } : r)),
      )
    },
    [],
  )

  const createIssue = useCallback((issue: IssueReport) => {
    setIssueReports((prev) => [issue, ...prev])
    setRooms((prev) =>
      prev.map((r) => (r.id === issue.roomId ? { ...r, openIssueCount: r.openIssueCount + 1 } : r)),
    )
  }, [])

  const resolveIssue = useCallback((id: string, note?: string) => {
    setIssueReports((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) {
        setRooms((rs) =>
          rs.map((r) =>
            r.id === target.roomId
              ? { ...r, openIssueCount: Math.max(0, r.openIssueCount - 1) }
              : r,
          ),
        )
      }
      return prev.map((i) =>
        i.id === id
          ? { ...i, status: 'resolved' as const, resolvedAt: new Date().toISOString(), resolveNote: note }
          : i,
      )
    })
  }, [])

  const markAllRead = useCallback(
    () => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))),
    [],
  )
  const markRead = useCallback(
    (id: string) => setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n))),
    [],
  )

  const upsertScheduleEntry = useCallback((entry: ScheduleEntry) => {
    setScheduleEntries((prev) => {
      const idx = prev.findIndex(
        (e) => e.userId === entry.userId && e.dayIdx === entry.dayIdx && e.periodId === entry.periodId,
      )
      if (idx === -1) return [...prev, entry]
      const next = [...prev]
      next[idx] = { ...next[idx], ...entry }
      return next
    })
  }, [])

  const removeScheduleEntry = useCallback(
    (id: string) => setScheduleEntries((prev) => prev.filter((e) => e.id !== id)),
    [],
  )

  const clearMySchedule = useCallback(
    (userId: string) => setScheduleEntries((prev) => prev.filter((e) => e.userId !== userId)),
    [],
  )

  const updateRoom = useCallback((roomId: string, patch: Partial<Room>) => {
    setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...r, ...patch } : r)))
  }, [])
  const addRoom = useCallback((room: Room) => setRooms((prev) => [...prev, room]), [])

  const updateUser = useCallback((id: string, patch: Partial<User>) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)))
  }, [])
  const removeUser = useCallback(
    (id: string) => setUsers((prev) => prev.filter((u) => u.id !== id)),
    [],
  )
  const addUser = useCallback((user: User) => setUsers((prev) => [...prev, user]), [])
  const reissueSchoolCode = useCallback(() => setSchoolCode(makeCode()), [])

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

  const value: AppState = {
    authStatus,
    currentUser,
    signIn,
    signOut,
    verifyCode,
    switchUser,
    rooms,
    periods: mockPeriods,
    updateRoom,
    addRoom,
    getSlots,
    updateSlot,
    clearSlotOverride,
    reservations,
    pendingRequests,
    createReservation,
    updateReservation,
    decideRequest,
    issueReports,
    createIssue,
    resolveIssue,
    notifications,
    unreadCount,
    markAllRead,
    markRead,
    scheduleEntries,
    upsertScheduleEntry,
    removeScheduleEntry,
    clearMySchedule,
    users,
    updateUser,
    removeUser,
    addUser,
    schoolCode,
    reissueSchoolCode,
    bootLoading,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
