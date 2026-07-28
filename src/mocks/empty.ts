import type {
  AppNotification,
  IssueReport,
  Reservation,
  Room,
  RoomUsageStat,
  ScheduleEntry,
} from '@/types'

/** 빈 상태 화면 확인용 — 개발 중 mocks/index의 export와 갈아끼워서 쓴다 */
export const emptyRooms: Room[] = []
export const emptyScheduleEntries: ScheduleEntry[] = []
export const emptyReservations: Reservation[] = []
export const emptyIssueReports: IssueReport[] = []
export const emptyNotifications: AppNotification[] = []
export const emptyStats: RoomUsageStat[] = []
