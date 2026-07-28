import { useEffect, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "@tanstack/react-router";
import { AppProvider, useApp } from "@/context/AppContext";
import { NavProvider } from "@/context/NavContext";
import { ToastProvider } from "@/components/ui/overlay";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/pages/LoginPage";
import { VerifyPage } from "@/pages/VerifyPage";
import { TodayPage } from "@/pages/TodayPage";
import { RoomsPage } from "@/pages/RoomsPage";
import { RoomTimetablePage } from "@/pages/RoomTimetablePage";
import { MyReservationsPage } from "@/pages/MyReservationsPage";
import { MySchedulePage } from "@/pages/MySchedulePage";
import { AdminUsersPage } from "@/pages/admin/AdminUsersPage";
import { AdminRoomsPage } from "@/pages/admin/AdminRoomsPage";
import { AdminSchedulePage } from "@/pages/admin/AdminSchedulePage";
import { AdminPeriodsPage } from "@/pages/admin/AdminPeriodsPage";

import { AdminStatsPage } from "@/pages/admin/AdminStatsPage";
// 관리자 대기함/리포트 페이지는 원본 소스에 pages/manage 하위로 존재
import { ManageRequestsPage } from "@/pages/manage/ManageRequestsPage";
import { ManageReportsPage } from "@/pages/manage/ManageReportsPage";

function resolveRoute(path: string, params: Record<string, string | undefined>) {
  if (path === "/" || path === "") return <TodayPage />;
  if (path === "/rooms") return <RoomsPage />;
  if (path.startsWith("/rooms/")) return <RoomTimetablePage />;
  if (path === "/my") return <MyReservationsPage />;
  if (path === "/my/schedule") return <MySchedulePage />;
  if (path === "/manage/requests") return <ManageRequestsPage />;
  if (path === "/manage/reports") return <ManageReportsPage />;
  if (path === "/admin/users") return <AdminUsersPage />;
  if (path === "/admin/rooms") return <AdminRoomsPage />;
  if (path === "/admin/schedule") return <AdminSchedulePage />;
  if (path === "/admin/periods") return <AdminPeriodsPage />;

  if (path === "/admin/stats") return <AdminStatsPage />;
  return <TodayPage />;
}

function Inner() {
  const { authStatus, bootLoading } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const routerParams = useParams({ strict: false }) as Record<string, string | undefined>;

  const pathOnly = location.pathname;

  // splat 라우트의 파라미터를 roomId 등으로 유추
  const params = useMemo(() => {
    const p: Record<string, string | undefined> = { ...routerParams };
    const m = pathOnly.match(/^\/rooms\/([^/?#]+)/);
    if (m) p.roomId = decodeURIComponent(m[1]);
    return p;
  }, [routerParams, pathOnly]);

  const nav = useMemo(
    () => ({
      path: location.href,
      params,
      navigate: (to: string) => navigate({ to, resetScroll: true } as never),
    }),
    [location.href, params, navigate],
  );

  if (bootLoading || authStatus === "loading") {
    return (
      <div className="min-h-screen grid place-items-center bg-canvas-50 text-ink-500">
        불러오는 중...
      </div>
    );
  }
  if (authStatus === "anonymous") return <LoginPage />;
  if (authStatus === "unverified") return <VerifyPage />;

  return (
    <NavProvider value={nav}>
      <AppShell currentPath={pathOnly} onNavigate={nav.navigate}>
        {resolveRoute(pathOnly, params)}
      </AppShell>
    </NavProvider>
  );
}

export function AppEntry() {
  return (
    <AppProvider>
      <ToastProvider>
        <Inner />
      </ToastProvider>
    </AppProvider>
  );
}
