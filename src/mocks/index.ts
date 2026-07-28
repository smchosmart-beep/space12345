import type {
  AppNotification,
  IssueReport,
  Period,
  Reservation,
  Room,
  RoomUsageStat,
  ScheduleEntry,
  Slot,
  User,
} from '@/types'
import { addDays, startOfWeek, toISODate } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* 기준 날짜                                                            */
/* ------------------------------------------------------------------ */

/**
 * 시간표가 월~금만 있어 주말에 데모를 열면 화면이 비어 보인다.
 * 데모에서만 주말이면 다음 월요일을 '오늘'로 잡는다. 러버블 이식 시 제거.
 */
const REAL_TODAY = new Date()
const wd = REAL_TODAY.getDay()
const DEMO_TODAY = wd === 0 ? addDays(REAL_TODAY, 1) : wd === 6 ? addDays(REAL_TODAY, 2) : REAL_TODAY

export const TODAY_ISO = toISODate(DEMO_TODAY)
export const THIS_WEEK_START = toISODate(startOfWeek(DEMO_TODAY))

/* ------------------------------------------------------------------ */
/* 사용자                                                               */
/* ------------------------------------------------------------------ */

export const mockUsers: User[] = [
  {
    id: 'u1',
    name: '김승현',
    email: 'shkim@sangmyung.es.kr',
    role: 'teacher',
    managedRoomIds: [],
    verifiedAt: '2026-03-02T08:10:00',
    lastSeenAt: '2026-07-26T08:40:00',
  },
  {
    id: 'u2',
    name: '박지우',
    email: 'jwpark@sangmyung.es.kr',
    role: 'roomManager',
    managedRoomIds: ['r1', 'r2'], // 정보·음악 전담 — 컴퓨터실과 음악실의 고정 사용자
    verifiedAt: '2026-03-02T09:22:00',
    lastSeenAt: '2026-07-25T15:02:00',
  },
  {
    id: 'u3',
    name: '이한별',
    email: 'hblee@sangmyung.es.kr',
    role: 'roomManager',
    managedRoomIds: ['r4', 'r5'], // 다목적실·강당 고정 사용자 겸 승인자
    verifiedAt: '2026-03-02T08:05:00',
    lastSeenAt: '2026-07-26T07:58:00',
  },
  {
    id: 'u4',
    name: '정민서',
    email: 'msjung@sangmyung.es.kr',
    role: 'admin',
    // 관리자는 고정 사용자가 아니지만 전체 공간을 감독한다
    managedRoomIds: ['r1', 'r2', 'r3', 'r4', 'r5'],
    verifiedAt: '2026-03-01T10:00:00',
    lastSeenAt: '2026-07-26T08:12:00',
  },
  {
    id: 'u5',
    name: '최도윤',
    email: 'dychoi@sangmyung.es.kr',
    role: 'teacher',
    managedRoomIds: [],
    verifiedAt: null, // /verify 화면 확인용
  },
]

/* ------------------------------------------------------------------ */
/* 교시                                                                 */
/* ------------------------------------------------------------------ */

export const mockPeriods: Period[] = [
  { id: 'p1', order: 1, label: '1교시', startTime: '09:00', endTime: '09:40' },
  { id: 'p2', order: 2, label: '2교시', startTime: '09:50', endTime: '10:30' },
  { id: 'p3', order: 3, label: '3교시', startTime: '10:40', endTime: '11:20' },
  { id: 'p4', order: 4, label: '4교시', startTime: '11:30', endTime: '12:10' },
  { id: 'p5', order: 5, label: '5교시', startTime: '13:00', endTime: '13:40' },
  { id: 'p6', order: 6, label: '6교시', startTime: '13:50', endTime: '14:30' },
  { id: 'p7', order: 7, label: '방과후 1', startTime: '14:40', endTime: '15:30' },
  { id: 'p8', order: 8, label: '방과후 2', startTime: '15:40', endTime: '16:30' },
]

/* ------------------------------------------------------------------ */
/* 공간                                                                 */
/* ------------------------------------------------------------------ */

export const mockRooms: Room[] = [
  {
    id: 'r1',
    name: '컴퓨터실',
    location: '본관 3층',
    capacity: 30,
    bookingMode: 'fcfs',
    managerId: 'u2',
    managerName: '박지우',
    checklist: ['모든 PC 전원 종료', '에어컨 / 히터 OFF', '창문 잠금', '출입문 시건'],
    isActive: true,
    openIssueCount: 2,
  },
  {
    id: 'r2',
    name: '음악실',
    location: '본관 2층',
    capacity: 35,
    bookingMode: 'fcfs',
    managerId: 'u2',
    managerName: '박지우',
    checklist: ['악기 제자리 정리', '피아노 덮개 닫기', '조명 OFF', '출입문 시건'],
    isActive: true,
    openIssueCount: 0,
  },
  {
    id: 'r3',
    name: '세미나실',
    location: '별관 1층',
    capacity: 20,
    bookingMode: 'fcfs',
    managerId: null, // 고정 사용자 없음 — 전 교시가 열려 있다
    managerName: null,
    checklist: ['책상 원위치', '빔프로젝터 OFF', '출입문 시건'],
    isActive: true,
    openIssueCount: 0,
  },
  {
    id: 'r4',
    name: '다목적실',
    location: '별관 2층',
    capacity: 60,
    bookingMode: 'approval',
    managerId: 'u3',
    managerName: '이한별',
    checklist: ['매트 정리', '음향 장비 전원 OFF', '에어컨 OFF', '출입문 시건'],
    isActive: true,
    openIssueCount: 1,
  },
  {
    id: 'r5',
    name: '강당',
    location: '별관 3층',
    capacity: 200,
    bookingMode: 'approval',
    managerId: 'u3',
    managerName: '이한별',
    checklist: ['의자 정리', '무대 조명 OFF', '음향 콘솔 전원 OFF', '출입문 시건'],
    isActive: false,
    openIssueCount: 0,
  },
]

/* ------------------------------------------------------------------ */
/* 개인 시간표                                                          */
/* roomId가 붙은 항목이 곧 그 특별실의 주간 고정 점유가 된다.             */
/* ------------------------------------------------------------------ */

let seq = 0
const se = (
  userId: string,
  dayIdx: number,
  periodId: string,
  label: string,
  kind: ScheduleEntry['kind'],
  roomId: string | null = null,
): ScheduleEntry => ({ id: `se${++seq}`, userId, dayIdx, periodId, label, kind, roomId })

export const mockScheduleEntries: ScheduleEntry[] = [
  /* --- 김승현(u1) 담임 시간표 — 특별실과 무관 --- */
  se('u1', 0, 'p1', '국어', 'class'),
  se('u1', 0, 'p2', '수학', 'class'),
  se('u1', 0, 'p4', '동학년 협의회', 'duty'),
  se('u1', 1, 'p1', '수학', 'class'),
  se('u1', 1, 'p3', '사회', 'class'),
  se('u1', 1, 'p5', '학년 업무', 'duty'),
  se('u1', 2, 'p2', '국어', 'class'),
  se('u1', 2, 'p3', '과학', 'class'),
  se('u1', 3, 'p2', '수학', 'class'),
  se('u1', 3, 'p4', '출장', 'duty'),
  se('u1', 4, 'p1', '국어', 'class'),
  se('u1', 4, 'p6', '전문적 학습공동체', 'duty'),

  /* --- 박지우(u2) 정보·음악 전담 — 컴퓨터실 --- */
  se('u2', 0, 'p1', '5-2 정보', 'class', 'r1'),
  se('u2', 0, 'p2', '5-1 정보', 'class', 'r1'),
  se('u2', 1, 'p3', '6-1 정보', 'class', 'r1'),
  se('u2', 1, 'p4', '6-2 정보', 'class', 'r1'),
  se('u2', 2, 'p1', '4-1 정보', 'class', 'r1'),
  se('u2', 3, 'p7', '방과후 코딩', 'class', 'r1'),
  se('u2', 4, 'p7', '방과후 코딩', 'class', 'r1'),
  /* --- 박지우(u2) 음악실 --- */
  se('u2', 0, 'p3', '3-1 음악', 'class', 'r2'),
  se('u2', 2, 'p4', '4-2 음악', 'class', 'r2'),
  se('u2', 3, 'p3', '5-1 음악', 'class', 'r2'),
  /* --- 박지우(u2) 특별실 무관 일정 --- */
  se('u2', 4, 'p4', '전담 협의회', 'duty'),

  /* --- 이한별(u3) 다목적실 --- */
  se('u3', 1, 'p1', '전교 학생회', 'class', 'r4'),
  se('u3', 4, 'p2', '학년 다모임 준비', 'class', 'r4'),
  se('u3', 0, 'p5', '체육부 업무', 'duty'),
]

/* ------------------------------------------------------------------ */
/* 슬롯 예외(override)                                                  */
/* 고정 점유는 시간표에서 파생되므로, 여기엔 날짜 단위 예외만 남긴다.       */
/* ------------------------------------------------------------------ */

export interface WeeklyOverride {
  roomId: string
  dayIdx: number
  periodId: string
  patch: Partial<Slot>
}

export const mockWeeklyOverrides: WeeklyOverride[] = [
  // 박지우 선생님이 화요일 4교시 컴퓨터실을 반납한 상태
  { roomId: 'r1', dayIdx: 1, periodId: 'p4', patch: { status: 'released' } },
  // 세미나실 화요일 5교시는 이한별 선생님이 선점
  {
    roomId: 'r3',
    dayIdx: 1,
    periodId: 'p5',
    patch: { status: 'reserved', reservedByName: '이한별', purpose: '학년 협의회' },
  },
  // 다목적실 목요일 4교시에 승인 대기 3건이 몰려 있음
  { roomId: 'r4', dayIdx: 3, periodId: 'p4', patch: { status: 'pending', pendingCount: 3 } },
]

/* ------------------------------------------------------------------ */
/* 예약                                                                 */
/* ------------------------------------------------------------------ */

const yesterday = toISODate(addDays(DEMO_TODAY, -1))
const lastWeek = toISODate(addDays(DEMO_TODAY, -8))
const thursday = toISODate(addDays(new Date(THIS_WEEK_START), 3))

export const mockReservations: Reservation[] = [
  {
    id: 'rv1',
    roomId: 'r3',
    roomName: '세미나실',
    date: TODAY_ISO,
    periodIds: ['p6'],
    periodLabels: ['6교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '동학년 수업 나눔',
    headcount: 6,
    status: 'confirmed',
    createdAt: '2026-07-24T10:12:00',
    checklistDoneAt: null,
  },
  {
    id: 'rv2',
    roomId: 'r1',
    roomName: '컴퓨터실',
    date: thursday,
    periodIds: ['p5'],
    periodLabels: ['5교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '학급 타자 연습',
    headcount: 24,
    status: 'confirmed',
    createdAt: '2026-07-25T09:30:00',
    checklistDoneAt: null,
  },
  {
    id: 'rv3',
    roomId: 'r4',
    roomName: '다목적실',
    date: thursday,
    periodIds: ['p4'],
    periodLabels: ['4교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '5학년 학년 다모임',
    headcount: 58,
    status: 'pending',
    createdAt: '2026-07-25T14:20:00',
  },
  {
    id: 'rv4',
    roomId: 'r4',
    roomName: '다목적실',
    date: yesterday,
    periodIds: ['p3'],
    periodLabels: ['3교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '체육 대체 수업',
    headcount: 26,
    status: 'rejected',
    createdAt: '2026-07-22T11:00:00',
    decidedAt: '2026-07-22T16:30:00',
    rejectReason: '같은 시간 전교 행사 리허설이 예정되어 있습니다. 4교시로 옮겨 주세요.',
  },
  {
    id: 'rv5',
    roomId: 'r2',
    roomName: '음악실',
    date: yesterday,
    periodIds: ['p5', 'p6'],
    periodLabels: ['5교시', '6교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '학예회 합창 연습',
    headcount: 25,
    status: 'confirmed',
    createdAt: '2026-07-20T08:40:00',
    checklistDoneAt: null, // 체크리스트 미완료 표시 확인용
  },
  {
    id: 'rv6',
    roomId: 'r1',
    roomName: '컴퓨터실',
    date: lastWeek,
    periodIds: ['p5'],
    periodLabels: ['5교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '디지털 리터러시 수업',
    headcount: 24,
    status: 'confirmed',
    createdAt: '2026-07-15T09:00:00',
    checklistDoneAt: '2026-07-18T09:38:00',
  },
  {
    id: 'rv7',
    roomId: 'r3',
    roomName: '세미나실',
    date: lastWeek,
    periodIds: ['p6'],
    periodLabels: ['6교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '학부모 상담',
    headcount: 3,
    status: 'cancelled',
    createdAt: '2026-07-14T13:20:00',
  },
]

/** 담당자 승인 대기함용 — 다목적실 목요일 4교시에 경쟁 3건 */
export const mockPendingRequests: Reservation[] = [
  {
    id: 'rv3',
    roomId: 'r4',
    roomName: '다목적실',
    date: thursday,
    periodIds: ['p4'],
    periodLabels: ['4교시'],
    userId: 'u1',
    userName: '김승현',
    purpose: '5학년 학년 다모임',
    headcount: 58,
    status: 'pending',
    createdAt: '2026-07-25T14:20:00',
  },
  {
    id: 'rq2',
    roomId: 'r4',
    roomName: '다목적실',
    date: thursday,
    periodIds: ['p4'],
    periodLabels: ['4교시'],
    userId: 'u2',
    userName: '박지우',
    purpose: '3학년 안전교육',
    headcount: 52,
    status: 'pending',
    createdAt: '2026-07-25T15:05:00',
  },
  {
    id: 'rq3',
    roomId: 'r4',
    roomName: '다목적실',
    date: thursday,
    periodIds: ['p4'],
    periodLabels: ['4교시'],
    userId: 'u5',
    userName: '최도윤',
    purpose: '6학년 졸업 앨범 촬영',
    headcount: 40,
    status: 'pending',
    createdAt: '2026-07-25T16:41:00',
  },
  {
    id: 'rq4',
    roomId: 'r4',
    roomName: '다목적실',
    date: toISODate(addDays(new Date(THIS_WEEK_START), 11)),
    periodIds: ['p3'],
    periodLabels: ['3교시'],
    userId: 'u2',
    userName: '박지우',
    purpose: '학부모 공개수업 준비',
    headcount: 30,
    status: 'pending',
    createdAt: '2026-07-24T09:15:00',
  },
]

/* ------------------------------------------------------------------ */
/* 이슈 리포트                                                          */
/* ------------------------------------------------------------------ */

export const mockIssueReports: IssueReport[] = [
  {
    id: 'is1',
    roomId: 'r1',
    roomName: '컴퓨터실',
    reservationId: 'rv2',
    reporterId: 'u1',
    reporterName: '김승현',
    content: '3번 PC 마우스가 클릭이 안 됩니다. 무선 수신기 인식이 끊기는 것 같아요.',
    status: 'open',
    createdAt: '2026-07-25T10:32:00',
  },
  {
    id: 'is2',
    roomId: 'r1',
    roomName: '컴퓨터실',
    reporterId: 'u1',
    reporterName: '김승현',
    content: '창가 쪽 블라인드 줄이 끊어졌습니다.',
    attachmentName: 'blind.jpg',
    status: 'open',
    createdAt: '2026-07-24T14:05:00',
  },
  {
    id: 'is3',
    roomId: 'r4',
    roomName: '다목적실',
    reporterId: 'u1',
    reporterName: '김승현',
    content: '무선 마이크 2번 채널에서 잡음이 심합니다. 건전지 교체해도 동일해요.',
    status: 'open',
    createdAt: '2026-07-23T11:20:00',
  },
  {
    id: 'is4',
    roomId: 'r2',
    roomName: '음악실',
    reporterId: 'u1',
    reporterName: '김승현',
    content: '피아노 페달 하나가 헐거워졌습니다.',
    status: 'resolved',
    createdAt: '2026-07-10T15:40:00',
    resolvedAt: '2026-07-16T10:10:00',
    resolveNote: '조율사 방문 시 함께 점검했습니다.',
  },
]

/* ------------------------------------------------------------------ */
/* 알림                                                                 */
/* ------------------------------------------------------------------ */

export const mockNotifications: AppNotification[] = [
  {
    id: 'n1',
    type: 'slotOpened',
    title: '반납된 자리가 있어요',
    body: '컴퓨터실 화요일 4교시가 예약 가능 상태로 바뀌었습니다.',
    link: '/rooms/r1',
    read: false,
    createdAt: '2026-07-25T13:02:00',
  },
  {
    id: 'n2',
    type: 'approved',
    title: '예약이 확정되었습니다',
    body: '세미나실 6교시 예약이 확정되었습니다.',
    link: '/my',
    read: false,
    createdAt: '2026-07-25T09:31:00',
  },
  {
    id: 'n3',
    type: 'rejected',
    title: '신청이 반려되었습니다',
    body: '다목적실 3교시 신청이 반려되었습니다. 사유를 확인해 주세요.',
    link: '/my',
    read: true,
    createdAt: '2026-07-22T16:30:00',
  },
  {
    id: 'n4',
    type: 'issueReported',
    title: '새 이슈가 접수되었습니다',
    body: '다목적실 무선 마이크 잡음 신고가 등록되었습니다.',
    link: '/manage/reports',
    read: true,
    createdAt: '2026-07-23T11:21:00',
  },
  {
    id: 'n5',
    type: 'approved',
    title: '예약이 확정되었습니다',
    body: '컴퓨터실 목요일 5교시 예약이 확정되었습니다.',
    link: '/my',
    read: true,
    createdAt: '2026-07-25T09:31:00',
  },
]

/* ------------------------------------------------------------------ */
/* 통계                                                                 */
/* ------------------------------------------------------------------ */

const buckets = ['2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07']
const usageSeed: Record<string, number[]> = {
  r1: [38, 62, 71, 66, 74, 58],
  r2: [21, 44, 39, 47, 52, 33],
  r3: [30, 55, 61, 58, 63, 49],
  r4: [18, 40, 46, 51, 57, 42],
  r5: [4, 12, 9, 14, 18, 7],
}

export const mockStats: RoomUsageStat[] = mockRooms.flatMap((room) =>
  buckets.map((bucket, i) => ({
    roomId: room.id,
    roomName: room.name,
    bucket,
    reservationCount: usageSeed[room.id][i],
    occupancyRate: Math.min(1, usageSeed[room.id][i] / 80),
    byGrade: [1, 2, 3, 4, 5, 6].map((grade) => ({
      grade,
      count: Math.max(1, Math.round(usageSeed[room.id][i] / (6 + ((grade + i) % 4)))),
    })),
  })),
)

export const statBuckets = buckets
