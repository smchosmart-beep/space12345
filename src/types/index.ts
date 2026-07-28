export type Role = 'teacher' | 'roomManager' | 'admin'
export type BookingMode = 'fcfs' | 'approval'

export type SlotStatus =
  | 'available'
  | 'fixed'
  | 'released'
  | 'reserved'
  | 'pending'
  | 'blocked'

export type ReservationStatus = 'confirmed' | 'pending' | 'rejected' | 'cancelled'
export type IssueStatus = 'open' | 'resolved'
export type AuthStatus = 'loading' | 'anonymous' | 'unverified' | 'verified'

export interface User {
  id: string
  name: string
  email: string
  avatarUrl?: string
  role: Role
  managedRoomIds: string[]
  verifiedAt: string | null
  lastSeenAt?: string
}

export interface Room {
  id: string
  name: string
  location: string
  capacity: number
  bookingMode: BookingMode
  managerId: string | null
  managerName: string | null
  checklist: string[]
  isActive: boolean
  openIssueCount: number
}

export interface Period {
  id: string
  order: number
  label: string
  startTime: string
  endTime: string
}

export interface Slot {
  id: string
  roomId: string
  date: string
  periodId: string
  status: SlotStatus
  fixedLabel?: string
  fixedOwnerId?: string
  reservationId?: string
  reservedByName?: string
  purpose?: string
  pendingCount?: number
}

export interface Reservation {
  id: string
  roomId: string
  roomName: string
  date: string
  periodIds: string[]
  periodLabels: string[]
  userId: string
  userName: string
  purpose: string
  headcount?: number
  status: ReservationStatus
  createdAt: string
  decidedAt?: string
  rejectReason?: string
  checklistDoneAt?: string | null
}

export interface IssueReport {
  id: string
  roomId: string
  roomName: string
  reservationId?: string
  reporterId: string
  reporterName: string
  content: string
  attachmentName?: string
  status: IssueStatus
  createdAt: string
  resolvedAt?: string
  resolveNote?: string
}

export interface AppNotification {
  id: string
  type: 'approved' | 'rejected' | 'slotOpened' | 'issueReported'
  title: string
  body: string
  link: string
  read: boolean
  createdAt: string
}

export interface RoomUsageStat {
  roomId: string
  roomName: string
  bucket: string
  reservationCount: number
  occupancyRate: number
  byGrade: { grade: number; count: number }[]
}

/* --------------------- 개인 시간표 (교사 본인 일정) --------------------- */

/**
 * class = 내 수업 (담임 수업). 특별실로 옮겨 진행하는 것이 정상이므로 안내만 한다.
 * duty  = 수업 외 일정 (전담 시간 업무, 협의회, 출장 등). 자리를 비울 수 없으므로 경고한다.
 */
export type ScheduleEntryKind = 'class' | 'duty'

export interface ScheduleEntry {
  id: string
  userId: string
  dayIdx: number // 0=월 … 4=금
  periodId: string
  label: string
  kind: ScheduleEntryKind
  /**
   * 이 시간에 사용하는 특별실. null이면 자기 교실 등 특별실과 무관한 일정.
   * 값이 있으면 그 특별실의 해당 요일·교시가 매주 고정 점유된다 —
   * 즉 특별실 담당자의 시간표가 곧 그 공간의 고정 시간표다.
   */
  roomId: string | null
}

export type ConflictLevel = 'warn' | 'info'

export interface BookingConflict {
  level: ConflictLevel
  title: string
  detail: string
}
