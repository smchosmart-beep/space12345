import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  AppNotification,
  AuthStatus,
  IssueReport,
  Period,
  Reservation,
  Role,
  Room,
  ScheduleEntry,
  Slot,
  User,
} from "@/types";
import { weekDates } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import {
  mapIssue,
  mapNotification,
  mapPeriod,
  mapProfileToUser,
  mapReservation,
  mapRoom,
  mapScheduleEntry,
  dbRoleToUi,
  uiRoleToDb,
} from "@/lib/db-mappers";

interface AppState {
  authStatus: AuthStatus;
  currentUser: User | null;
  signIn: (userId?: string) => void;
  signOut: () => void;
  verifyCode: (code: string) => Promise<boolean>;
  switchUser: (userId: string) => void;
  refreshCurrentUser: () => Promise<void>;

  rooms: Room[];
  periods: Period[];
  updateRoom: (roomId: string, patch: Partial<Room>) => void;
  addRoom: (room: Room) => void;
  removeRoom: (roomId: string) => void;
  upsertPeriod: (period: Period) => Promise<void>;
  removePeriod: (periodId: string) => Promise<void>;


  getSlots: (weekStart: string) => Slot[];
  updateSlot: (weekStart: string, slotId: string, patch: Partial<Slot>) => void;
  clearSlotOverride: (slotId: string) => void;

  reservations: Reservation[];
  pendingRequests: Reservation[];
  createReservation: (r: Reservation) => void;
  updateReservation: (id: string, patch: Partial<Reservation>) => void;
  decideRequest: (id: string, decision: "approved" | "rejected", reason?: string) => void;

  issueReports: IssueReport[];
  createIssue: (issue: IssueReport) => void;
  resolveIssue: (id: string, note?: string) => void;

  notifications: AppNotification[];
  unreadCount: number;
  markAllRead: () => void;
  markRead: (id: string) => void;

  scheduleEntries: ScheduleEntry[];
  upsertScheduleEntry: (entry: ScheduleEntry) => void;
  removeScheduleEntry: (id: string) => void;
  clearMySchedule: (userId: string) => void;
  assignScheduleEntriesRoom: (ids: string[], roomId: string) => Promise<boolean>;

  users: User[];
  updateUser: (id: string, patch: Partial<User>) => void;
  removeUser: (id: string) => void;
  addUser: (user: User) => void;
  schoolCode: string;
  reissueSchoolCode: () => void;

  bootLoading: boolean;
}


type RoomFixedSlotRow = {
  entry_id: string;
  room_id: string;
  day_idx: number;
  period_id: string;
  label: string;
};

/**
 * 내 시간표(본인/담당/관리자만 조회 가능한 원본)와 작성자 정보가 제거된
 * 특별실 고정 슬롯 목록을 합친다. 원본에 없는 슬롯은 userId 를 비워 둔다.
 */
function mergeScheduleEntries(
  ownRows: unknown[] | null,
  fixedRows: unknown[] | null,
): ScheduleEntry[] {
  const own = (ownRows ?? []).map((s) => mapScheduleEntry(s as never));
  const seen = new Set(own.map((e) => e.id));
  const extras: ScheduleEntry[] = [];
  for (const row of (fixedRows ?? []) as RoomFixedSlotRow[]) {
    if (seen.has(row.entry_id)) continue;
    extras.push({
      id: row.entry_id,
      userId: "",
      dayIdx: row.day_idx,
      periodId: row.period_id,
      label: row.label,
      kind: "class",
      roomId: row.room_id,
    });
  }
  return [...own, ...extras];
}

const AppContext = createContext<AppState | null>(null);

const PROFILE_PUBLIC_COLS = "id, name, avatar_url, verified_at";

async function loadCurrentUser(userId: string, authEmail: string): Promise<User | null> {
  const [profileRes, rolesRes, managerRes] = await Promise.all([
    supabase.from("profiles").select(PROFILE_PUBLIC_COLS).eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.from("room_managers").select("room_id").eq("user_id", userId),
  ]);
  if (!profileRes.data) return null;
  const roles: Role[] = (rolesRes.data ?? []).map((r) => dbRoleToUi(r.role as string));
  const managed = (managerRes.data ?? []).map((r) => r.room_id as string);
  return mapProfileToUser({ ...(profileRes.data as object), email: authEmail } as never, roles, managed);
}

async function loadAllUsers(): Promise<User[]> {
  const [profiles, roles, managers] = await Promise.all([
    supabase.from("profiles").select(PROFILE_PUBLIC_COLS),
    supabase.from("user_roles").select("user_id, role"),
    supabase.from("room_managers").select("user_id, room_id"),
  ]);

  const byUser: Record<string, { roles: Role[]; rooms: string[] }> = {};
  for (const r of roles.data ?? []) {
    const uid = r.user_id as string;
    byUser[uid] ??= { roles: [], rooms: [] };
    byUser[uid].roles.push(dbRoleToUi(r.role as string));
  }
  for (const m of managers.data ?? []) {
    const uid = m.user_id as string;
    byUser[uid] ??= { roles: [], rooms: [] };
    byUser[uid].rooms.push(m.room_id as string);
  }
  return (profiles.data ?? []).map((p) => {
    const b = byUser[(p as { id: string }).id] ?? { roles: [], rooms: [] };
    return mapProfileToUser(p as never, b.roles, b.rooms);
  });
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [slotOverrides, setSlotOverrides] = useState<Record<string, Partial<Slot>>>({});
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [issueReports, setIssueReports] = useState<IssueReport[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);
  const [schoolCode, setSchoolCode] = useState("");
  const [bootLoading, setBootLoading] = useState(true);

  const initializedRef = useRef(false);

  const roomsRef = useRef(rooms);
  const usersRef = useRef(users);
  const periodsRef = useRef(periods);
  useEffect(() => { roomsRef.current = rooms; }, [rooms]);
  useEffect(() => { usersRef.current = users; }, [users]);
  useEffect(() => { periodsRef.current = periods; }, [periods]);

  const pendingRequests = useMemo(
    () => reservations.filter((r) => r.status === "pending"),
    [reservations],
  );

  const loadAllData = useCallback(async (user: User) => {
    const [roomsRes, periodsRes, mgrRes, issuesOpenRes, resRes, schedRes, fixedRes, notifRes, overridesRes, allUsers] =
      await Promise.all([
        supabase.from("rooms").select("*").order("name"),
        supabase.from("periods").select("*").order("order_no"),
        supabase.from("room_managers").select("room_id, user_id"),
        supabase.from("issue_reports").select("room_id").eq("status", "open"),
        supabase.from("reservations").select("*").order("date", { ascending: false }).limit(500),
        supabase.from("schedule_entries").select("*"),
        supabase.from("room_fixed_slots").select("*"),
        supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
        supabase.from("slot_overrides").select("*"),
        loadAllUsers(),
      ]);

    const uById = new Map(allUsers.map((u) => [u.id, u]));
    const periodsMapped = (periodsRes.data ?? []).map((p) => mapPeriod(p as never));
    const openCount: Record<string, number> = {};
    for (const i of issuesOpenRes.data ?? []) {
      const rid = (i as { room_id: string }).room_id;
      openCount[rid] = (openCount[rid] ?? 0) + 1;
    }
    const mgrMap: Record<string, { id: string; name: string | null }> = {};
    for (const m of mgrRes.data ?? []) {
      const rid = (m as { room_id: string; user_id: string }).room_id;
      const uid = (m as { user_id: string }).user_id;
      if (!mgrMap[rid]) mgrMap[rid] = { id: uid, name: uById.get(uid)?.name ?? null };
    }
    const roomsMapped = (roomsRes.data ?? []).map((r) => {
      const m = mgrMap[(r as { id: string }).id];
      return mapRoom(r as never, m?.id ?? null, m?.name ?? null, openCount[(r as { id: string }).id] ?? 0);
    });
    const roomById = new Map(roomsMapped.map((r) => [r.id, r]));
    const periodById = new Map(periodsMapped.map((p) => [p.id, p]));

    const reservationsMapped = (resRes.data ?? []).map((r) => {
      const row = r as never as { room_id: string; user_id: string; period_ids: string[] };
      const labels = row.period_ids.map((pid) => periodById.get(pid)?.label ?? "");
      return mapReservation(
        r as never,
        roomById.get(row.room_id)?.name ?? "",
        uById.get(row.user_id)?.name ?? "",
        labels,
      );
    });

    // Slot overrides: DB row -> in-memory patch keyed by slot id
    const overrides: Record<string, Partial<Slot>> = {};
    for (const o of overridesRes.data ?? []) {
      const row = o as never as { room_id: string; date: string; period_id: string; owner_id: string; status: "released" | "blocked" };
      overrides[`${row.room_id}_${row.date}_${row.period_id}`] = {
        status: row.status,
        fixedOwnerId: row.owner_id,
      };
    }
    for (const r of reservationsMapped) {
      if (r.status !== "confirmed" && r.status !== "pending") continue;
      for (const pid of r.periodIds) {
        overrides[`${r.roomId}_${r.date}_${pid}`] = {
          status: r.status === "pending" ? "pending" : "reserved",
          reservationId: r.id,
          reservedByName: r.userName,
          purpose: r.purpose,
        };
      }
    }

    setUsers(allUsers);
    setPeriods(periodsMapped);
    setRooms(roomsMapped);
    setReservations(reservationsMapped);
    setScheduleEntries(mergeScheduleEntries(schedRes.data as never[], fixedRes.data as never[]));
    setNotifications((notifRes.data ?? []).map((n) => mapNotification(n as never)));
    setSlotOverrides(overrides);

    // Issues need reporter/room names too; keep second query small
    const { data: issueData } = await supabase
      .from("issue_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    setIssueReports(
      (issueData ?? []).map((i) => {
        const row = i as never as { room_id: string; reporter_id: string };
        return mapIssue(
          i as never,
          roomById.get(row.room_id)?.name ?? "",
          uById.get(row.reporter_id)?.name ?? "",
        );
      }),
    );
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setCurrentUser(null);
      setAuthStatus("anonymous");
      return;
    }
    const user = await loadCurrentUser(data.user.id, data.user.email ?? "");
    setCurrentUser(user);
    if (!user) return;
    const isVerified = Boolean(user.verifiedAt) || user.role === "admin";
    setAuthStatus(isVerified ? "verified" : "unverified");
    if (isVerified) {
      await loadAllData(user);
    }
  }, [loadAllData]);

  // 초기 세션 확인 + 인증 변경 구독
  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshCurrentUser();
      if (mounted) setBootLoading(false);
      initializedRef.current = true;
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        refreshCurrentUser();
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshCurrentUser]);

  // 알림 실시간 구독 (로그인 후만)
  useEffect(() => {
    if (!currentUser) return;
    const ch = supabase
      .channel(`notifications:${currentUser.id}`)
      .on(
        "postgres_changes" as never,
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${currentUser.id}` } as never,
        (payload: { new: unknown }) => {
          setNotifications((prev) => [mapNotification(payload.new as never), ...prev]);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [currentUser]);

  const signIn = useCallback(async () => {
    await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setAuthStatus("anonymous");
  }, []);

  const verifyCode = useCallback(async (code: string) => {
    const { verifySchoolCode } = await import("@/lib/school.functions");
    const res = await verifySchoolCode({ data: { code } });
    if (res.ok) {
      await refreshCurrentUser();
      return true;
    }
    return false;
  }, [refreshCurrentUser]);

  const switchUser = useCallback((_userId: string) => {
    // 데모 계정 전환 기능은 백엔드 이식 후 비활성화 (실 계정만 사용)
  }, []);

  const getSlots = useCallback(
    (weekStart: string): Slot[] => {
      const dates = weekDates(weekStart);
      const out: Slot[] = [];
      for (const room of rooms) {
        dates.forEach((date, dayIdx) => {
          for (const period of periods) {
            const id = `${room.id}_${date}_${period.id}`;
            const base: Slot = {
              id,
              roomId: room.id,
              date,
              periodId: period.id,
              status: room.isActive ? "available" : "blocked",
            };
            if (room.isActive) {
              const owner = scheduleEntries.find(
                (e) => e.roomId === room.id && e.dayIdx === dayIdx && e.periodId === period.id,
              );
              if (owner) {
                base.status = "fixed";
                base.fixedLabel = owner.label;
                base.fixedOwnerId = owner.userId;
              }
            }
            out.push(slotOverrides[id] ? { ...base, ...slotOverrides[id] } : base);
          }
        });
      }
      return out;
    },
    [rooms, periods, scheduleEntries, slotOverrides],
  );

  const updateSlot = useCallback((_weekStart: string, slotId: string, patch: Partial<Slot>) => {
    setSlotOverrides((prev) => ({ ...prev, [slotId]: { ...(prev[slotId] ?? {}), ...patch } }));
    // released 상태만 slot_overrides에 영구 저장. 예약 완료(reserved/pending)는
    // reservations 테이블 데이터로부터 재계산되므로 별도 저장하지 않는다.
    if (patch.status === "released") {
      const [roomId, date, periodId] = slotId.split("_");
      if (currentUser) {
        supabase
          .from("slot_overrides")
          .upsert({ room_id: roomId, date, period_id: periodId, owner_id: currentUser.id, status: "released" }, { onConflict: "room_id,date,period_id" })
          .then(() => void 0);
      }
    }
  }, [currentUser]);

  const clearSlotOverride = useCallback((slotId: string) => {
    setSlotOverrides((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    const [roomId, date, periodId] = slotId.split("_");
    supabase.from("slot_overrides")
      .delete()
      .eq("room_id", roomId).eq("date", date).eq("period_id", periodId)
      .then(() => void 0);
  }, []);

  const createReservation = useCallback((r: Reservation) => {
    setReservations((prev) => [r, ...prev]);
    if (!currentUser) return;
    supabase.from("reservations").insert({
      room_id: r.roomId,
      user_id: currentUser.id,
      date: r.date,
      period_ids: r.periodIds,
      purpose: r.purpose,
      headcount: r.headcount ?? null,
      status: r.status,
    }).select("id").maybeSingle().then(({ data }) => {
      if (data?.id) {
        setReservations((prev) => prev.map((x) => x.id === r.id ? { ...x, id: data.id as string } : x));
      }
    });
  }, [currentUser]);

  const updateReservation = useCallback((id: string, patch: Partial<Reservation>) => {
    setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const dbPatch: Record<string, unknown> = {};
    if (patch.status) dbPatch.status = patch.status;
    if (patch.rejectReason !== undefined) dbPatch.reject_reason = patch.rejectReason;
    if (patch.checklistDoneAt !== undefined) dbPatch.checklist_done_at = patch.checklistDoneAt;
    if (Object.keys(dbPatch).length) {
      supabase.from("reservations").update(dbPatch as never).eq("id", id).then(() => void 0);
    }
  }, []);

  const decideRequest = useCallback((id: string, decision: "approved" | "rejected", reason?: string) => {
    const now = new Date().toISOString();
    const status = decision === "approved" ? "confirmed" : "rejected";
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status, decidedAt: now, rejectReason: reason } : r)),
    );
    supabase.from("reservations").update({
      status,
      decided_at: now,
      decided_by: currentUser?.id ?? null,
      reject_reason: reason ?? null,
    }).eq("id", id).then(() => void 0);
  }, [currentUser]);

  const createIssue = useCallback((issue: IssueReport) => {
    setIssueReports((prev) => [issue, ...prev]);
    setRooms((prev) => prev.map((r) => (r.id === issue.roomId ? { ...r, openIssueCount: r.openIssueCount + 1 } : r)));
    if (!currentUser) return;
    supabase.from("issue_reports").insert({
      room_id: issue.roomId,
      reservation_id: issue.reservationId ?? null,
      reporter_id: currentUser.id,
      content: issue.content,
      attachment_name: issue.attachmentName ?? null,
    }).then(() => void 0);
  }, [currentUser]);

  const resolveIssue = useCallback((id: string, note?: string) => {
    const now = new Date().toISOString();
    setIssueReports((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        setRooms((rs) => rs.map((r) => r.id === target.roomId ? { ...r, openIssueCount: Math.max(0, r.openIssueCount - 1) } : r));
      }
      return prev.map((i) => i.id === id ? { ...i, status: "resolved" as const, resolvedAt: now, resolveNote: note } : i);
    });
    supabase.from("issue_reports").update({ status: "resolved", resolved_at: now, resolve_note: note ?? null }).eq("id", id).then(() => void 0);
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (currentUser) {
      supabase.from("notifications").update({ read: true }).eq("user_id", currentUser.id).eq("read", false).then(() => void 0);
    }
  }, [currentUser]);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    supabase.from("notifications").update({ read: true }).eq("id", id).then(() => void 0);
  }, []);

  const upsertScheduleEntry = useCallback((entry: ScheduleEntry) => {
    setScheduleEntries((prev) => {
      const idx = prev.findIndex(
        (e) => e.userId === entry.userId && e.dayIdx === entry.dayIdx && e.periodId === entry.periodId,
      );
      if (idx === -1) return [...prev, entry];
      const next = [...prev];
      next[idx] = { ...next[idx], ...entry };
      return next;
    });
    supabase.from("schedule_entries").upsert({
      id: entry.id.startsWith("se_") ? undefined : entry.id,
      user_id: entry.userId,
      day_idx: entry.dayIdx,
      period_id: entry.periodId,
      label: entry.label,
      kind: entry.kind,
      room_id: entry.roomId ?? null,
    } as never).then(() => void 0);
  }, []);

  const removeScheduleEntry = useCallback((id: string) => {
    setScheduleEntries((prev) => prev.filter((e) => e.id !== id));
    supabase.from("schedule_entries").delete().eq("id", id).then(() => void 0);
  }, []);

  const clearMySchedule = useCallback((userId: string) => {
    setScheduleEntries((prev) => prev.filter((e) => e.userId !== userId));
    supabase.from("schedule_entries").delete().eq("user_id", userId).then(() => void 0);
  }, []);

  // 선택한 여러 시간표 칸의 장소를 한 번의 요청으로 일괄 지정
  const assignScheduleEntriesRoom = useCallback(async (ids: string[], roomId: string) => {
    if (!ids.length) return true;
    const { error } = await supabase
      .from("schedule_entries")
      .update({ room_id: roomId } as never)
      .in("id", ids);
    if (error) {
      // 실패 시 서버 상태로 재조회
      const [own, fixed] = await Promise.all([
        supabase.from("schedule_entries").select("*"),
        supabase.from("room_fixed_slots").select("*"),
      ]);
      setScheduleEntries(mergeScheduleEntries(own.data as never[], fixed.data as never[]));
      return false;
    }
    setScheduleEntries((prev) =>
      prev.map((e) => (ids.includes(e.id) ? { ...e, roomId } : e)),
    );
    return true;
  }, []);

  const updateRoom = useCallback((roomId: string, patch: Partial<Room>) => {
    setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...r, ...patch } : r)));
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.location !== undefined) dbPatch.location = patch.location;
    if (patch.capacity !== undefined) dbPatch.capacity = patch.capacity;
    if (patch.bookingMode !== undefined) dbPatch.booking_mode = patch.bookingMode;
    if (patch.checklist !== undefined) dbPatch.checklist = patch.checklist;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
    if (Object.keys(dbPatch).length) {
      supabase.from("rooms").update(dbPatch as never).eq("id", roomId).then(() => void 0);
    }
  }, []);

  const addRoom = useCallback((room: Room) => {
    setRooms((prev) => [...prev, room]);
    supabase.from("rooms").insert({
      name: room.name,
      location: room.location,
      capacity: room.capacity,
      booking_mode: room.bookingMode,
      checklist: room.checklist,
      is_active: room.isActive,
    }).select("id").maybeSingle().then(({ data }) => {
      if (data?.id) setRooms((prev) => prev.map((r) => r.id === room.id ? { ...r, id: data.id as string } : r));
    });
  }, []);

  const removeRoom = useCallback((roomId: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    setReservations((prev) => prev.filter((r) => r.roomId !== roomId));
    setIssueReports((prev) => prev.filter((i) => i.roomId !== roomId));
    setScheduleEntries((prev) => prev.map((e) => (e.roomId === roomId ? { ...e, roomId: null } : e)));
    supabase.from("rooms").delete().eq("id", roomId).then(() => void 0);
  }, []);

  const upsertPeriod = useCallback(async (period: Period) => {
    const row = {
      id: period.id,
      order_no: period.order,
      label: period.label,
      start_time: period.startTime,
      end_time: period.endTime,
    };
    const { error } = await supabase.from("periods").upsert(row as never, { onConflict: "id" });
    if (error) throw error;
    setPeriods((prev) => {
      const exists = prev.some((p) => p.id === period.id);
      const next = exists ? prev.map((p) => (p.id === period.id ? period : p)) : [...prev, period];
      return next.slice().sort((a, b) => a.order - b.order);
    });
  }, []);

  const removePeriod = useCallback(async (periodId: string) => {
    const { error } = await supabase.from("periods").delete().eq("id", periodId);
    if (error) throw error;
    setPeriods((prev) => prev.filter((p) => p.id !== periodId));
  }, []);


  const updateUser = useCallback((id: string, patch: Partial<User>) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
    if (patch.role) {
      // 역할 재설정: user_roles에 upsert
      supabase.from("user_roles").insert({ user_id: id, role: uiRoleToDb(patch.role) as never })
        .then(() => void 0);
    }
    if (patch.managedRoomIds) {
      (async () => {
        await supabase.from("room_managers").delete().eq("user_id", id);
        if (patch.managedRoomIds!.length) {
          await supabase.from("room_managers").insert(
            patch.managedRoomIds!.map((rid) => ({ user_id: id, room_id: rid })),
          );
        }
      })();
    }
  }, []);

  const removeUser = useCallback((id: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
    // auth.users 삭제는 admin API 필요. 여기서는 프로필/역할만 정리.
    supabase.from("user_roles").delete().eq("user_id", id).then(() => void 0);
    supabase.from("room_managers").delete().eq("user_id", id).then(() => void 0);
  }, []);

  const addUser = useCallback((user: User) => {
    setUsers((prev) => [...prev, user]);
  }, []);

  const reissueSchoolCode = useCallback(async () => {
    const { reissueSchoolCode: fn } = await import("@/lib/school.functions");
    const res = await fn({});
    setSchoolCode(res.code);
  }, []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value: AppState = {
    authStatus,
    currentUser,
    signIn,
    signOut,
    verifyCode,
    switchUser,
    refreshCurrentUser,
    rooms,
    periods,
    updateRoom,
    addRoom,
    removeRoom,
    upsertPeriod,
    removePeriod,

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
    assignScheduleEntriesRoom,
    users,
    updateUser,
    removeUser,
    addUser,
    schoolCode,
    reissueSchoolCode,
    bootLoading,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
