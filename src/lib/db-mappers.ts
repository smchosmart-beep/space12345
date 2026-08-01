import type {
  AppNotification,
  IssueReport,
  Period,
  Reservation,
  ReservationStatus,
  Room,
  ScheduleEntry,
  User,
  Role,
} from "@/types";

// Row 타입은 supabase types.ts가 이 파일보다 커서 부분적으로 재사용
export type ProfileRow = {
  id: string;
  name: string;
  email?: string | null;
  avatar_url: string | null;
  verified_at: string | null;
  last_seen_at?: string | null;
};


export type RoomRow = {
  id: string;
  name: string;
  location: string;
  capacity: number;
  booking_mode: "fcfs" | "approval";
  checklist: string[];
  is_active: boolean;
};

export type PeriodRow = {
  id: string;
  order_no: number;
  label: string;
  start_time: string;
  end_time: string;
};

export type ReservationRow = {
  id: string;
  room_id: string;
  user_id: string;
  date: string;
  period_ids: string[];
  purpose: string;
  headcount: number | null;
  status: ReservationStatus;
  reject_reason: string | null;
  checklist_done_at: string | null;
  decided_at: string | null;
  created_at: string;
};

export type IssueReportRow = {
  id: string;
  room_id: string;
  reservation_id: string | null;
  reporter_id: string;
  content: string;
  attachment_name: string | null;
  status: "open" | "resolved";
  resolved_at: string | null;
  resolve_note: string | null;
  created_at: string;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  created_at: string;
};

export type ScheduleEntryRow = {
  id: string;
  user_id: string;
  day_idx: number;
  period_id: string;
  label: string;
  kind: "class" | "duty";
  room_id: string | null;
};

export function mapPeriod(r: PeriodRow): Period {
  return { id: r.id, order: r.order_no, label: r.label, startTime: r.start_time, endTime: r.end_time };
}

export function mapRoom(
  r: RoomRow,
  managerId: string | null,
  managerName: string | null,
  openIssueCount = 0,
): Room {
  return {
    id: r.id,
    name: r.name,
    location: r.location,
    capacity: r.capacity,
    bookingMode: r.booking_mode,
    managerId,
    managerName,
    checklist: r.checklist ?? [],
    isActive: r.is_active,
    openIssueCount,
  };
}

export function mapProfileToUser(
  p: ProfileRow,
  roles: Role[],
  managedRoomIds: string[],
): User {
  const highest: Role = roles.includes("admin")
    ? "admin"
    : roles.includes("roomManager")
      ? "roomManager"
      : "teacher";
  return {
    id: p.id,
    name: p.name,
    email: p.email ?? "",
    avatarUrl: p.avatar_url ?? undefined,
    role: highest,
    managedRoomIds,
    verifiedAt: p.verified_at,
    lastSeenAt: p.last_seen_at ?? undefined,
  };
}

export function dbRoleToUi(r: string): Role {
  if (r === "admin") return "admin";
  if (r === "room_manager") return "roomManager";
  return "teacher";
}

export function uiRoleToDb(r: Role): "teacher" | "room_manager" | "admin" {
  if (r === "admin") return "admin";
  if (r === "roomManager") return "room_manager";
  return "teacher";
}

export function mapReservation(
  r: ReservationRow,
  roomName: string,
  userName: string,
  periodLabels: string[],
): Reservation {
  return {
    id: r.id,
    roomId: r.room_id,
    roomName,
    date: r.date,
    periodIds: r.period_ids,
    periodLabels,
    userId: r.user_id,
    userName,
    purpose: r.purpose,
    headcount: r.headcount ?? undefined,
    status: r.status,
    createdAt: r.created_at,
    decidedAt: r.decided_at ?? undefined,
    rejectReason: r.reject_reason ?? undefined,
    checklistDoneAt: r.checklist_done_at,
  };
}

export function mapIssue(
  r: IssueReportRow,
  roomName: string,
  reporterName: string,
): IssueReport {
  return {
    id: r.id,
    roomId: r.room_id,
    roomName,
    reservationId: r.reservation_id ?? undefined,
    reporterId: r.reporter_id,
    reporterName,
    content: r.content,
    attachmentName: r.attachment_name ?? undefined,
    status: r.status,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at ?? undefined,
    resolveNote: r.resolve_note ?? undefined,
  };
}

export function mapNotification(r: NotificationRow): AppNotification {
  const t = r.type as AppNotification["type"];
  return {
    id: r.id,
    type: (["approved", "rejected", "slotOpened", "issueReported"].includes(t) ? t : "slotOpened") as AppNotification["type"],
    title: r.title,
    body: r.body,
    link: r.link,
    read: r.read,
    createdAt: r.created_at,
  };
}

export function mapScheduleEntry(r: ScheduleEntryRow): ScheduleEntry {
  return {
    id: r.id,
    userId: r.user_id,
    dayIdx: r.day_idx,
    periodId: r.period_id,
    label: r.label,
    kind: r.kind,
    roomId: r.room_id,
  };
}
