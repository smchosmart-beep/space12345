import { useState, type ReactNode } from 'react'
import {
  Bell,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  LayoutGrid,
  LogOut,
  Users,
  Wrench,
  BarChart3,
  CalendarCog,
  CalendarRange,
  Building2,
  Check,
  Clock,

} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { cn, relativeTime } from '@/lib/utils'
import type { Role } from '@/types'

export interface NavItem {
  to: string
  label: string
  icon: ReactNode
  roles: Role[]
  group: '내 공간' | '관리'
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: '오늘 현황', icon: <LayoutGrid size={18} />, roles: ['teacher', 'roomManager', 'admin'], group: '내 공간' },
  { to: '/rooms', label: '특별실', icon: <DoorOpen size={18} />, roles: ['teacher', 'roomManager', 'admin'], group: '내 공간' },
  { to: '/my', label: '내 예약', icon: <CalendarDays size={18} />, roles: ['teacher', 'roomManager', 'admin'], group: '내 공간' },
  { to: '/my/schedule', label: '내 시간표', icon: <CalendarRange size={18} />, roles: ['teacher', 'roomManager', 'admin'], group: '내 공간' },
  { to: '/manage/requests', label: '승인 대기함', icon: <ClipboardCheck size={18} />, roles: ['roomManager', 'admin'], group: '관리' },
  { to: '/manage/reports', label: '이슈 리포트', icon: <Wrench size={18} />, roles: ['roomManager', 'admin'], group: '관리' },
  { to: '/admin/users', label: '사용자 관리', icon: <Users size={18} />, roles: ['admin'], group: '관리' },
  { to: '/admin/rooms', label: '공간 관리', icon: <Building2 size={18} />, roles: ['admin'], group: '관리' },
  { to: '/admin/periods', label: '교시 관리', icon: <Clock size={18} />, roles: ['admin'], group: '관리' },
  { to: '/admin/schedule', label: '고정 시간표 현황', icon: <CalendarCog size={18} />, roles: ['admin'], group: '관리' },

  { to: '/admin/stats', label: '통계', icon: <BarChart3 size={18} />, roles: ['admin'], group: '관리' },
]

const ROLE_LABEL: Record<Role, string> = {
  teacher: '일반 교사',
  roomManager: '특별실 고정 사용자',
  admin: '시스템 관리자',
}

/**
 * 라우팅 방식(react-router Link / preview의 setState)에 의존하지 않도록
 * 이동은 navigate 콜백으로 주입받는다.
 */
export function AppShell({
  currentPath,
  onNavigate,
  children,
}: {
  currentPath: string
  onNavigate: (to: string) => void
  children: ReactNode
}) {
  const { currentUser, notifications, unreadCount, markAllRead, markRead, signOut, users, switchUser } =
    useApp()
  const [panelOpen, setPanelOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  if (!currentUser) return <>{children}</>

  const visible = NAV_ITEMS.filter((i) => i.roles.includes(currentUser.role))
  const groups = ['내 공간', '관리'] as const

  return (
    <div className="min-h-screen bg-canvas">
      {/* 헤더 */}
      <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <button onClick={() => onNavigate('/')} className="flex items-center gap-2.5 active:scale-95">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-500 text-sm font-black text-white shadow-sm">
              S
            </span>
            <span className="text-lg font-bold tracking-tight text-ink-900">Space1234</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => {
                  setPanelOpen((v) => !v)
                  setUserMenuOpen(false)
                }}
                className="relative rounded-2xl bg-white p-2.5 text-ink-500 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:text-ink-900 hover:shadow-md active:scale-95"
                aria-label="알림"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {panelOpen && (
                <div className="absolute right-0 top-14 z-40 w-[min(88vw,360px)] animate-fade-up rounded-2xl bg-white p-4 shadow-md">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-bold text-ink-900">알림</p>
                    <button
                      onClick={markAllRead}
                      className="text-xs font-semibold text-brand-600 transition-opacity hover:opacity-70"
                    >
                      모두 읽음
                    </button>
                  </div>
                  <div className="max-h-80 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 && (
                      <p className="py-8 text-center text-sm text-ink-400">새 알림이 없어요.</p>
                    )}
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          markRead(n.id)
                          setPanelOpen(false)
                          onNavigate(n.link)
                        }}
                        className={cn(
                          'w-full rounded-2xl px-4 py-3 text-left transition-all duration-200 hover:bg-ink-100',
                          !n.read && 'bg-brand-50/60',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-ink-900">{n.title}</p>
                          {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-ink-500">{n.body}</p>
                        <p className="mt-1.5 text-[11px] text-ink-400">{relativeTime(n.createdAt)}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setUserMenuOpen((v) => !v)
                  setPanelOpen(false)
                }}
                className="flex items-center gap-2.5 rounded-2xl bg-white py-2 pl-2 pr-3.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                  {currentUser.name.slice(-2)}
                </span>
                <span className="hidden text-sm font-semibold text-ink-700 sm:block">{currentUser.name}</span>
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 top-14 z-40 w-[min(88vw,280px)] animate-fade-up rounded-2xl bg-white p-4 shadow-md">
                  <p className="px-1 text-sm font-bold text-ink-900">{currentUser.name}</p>
                  <p className="mt-0.5 px-1 text-xs text-ink-500">{currentUser.email}</p>
                  <p className="mt-2 px-1 text-xs font-semibold text-brand-600">
                    {ROLE_LABEL[currentUser.role]}
                  </p>

                  <div className="my-3 h-px bg-ink-100" />
                  <p className="mb-2 px-1 text-[11px] font-semibold text-ink-400">
                    데모 계정 전환 (러버블 이식 시 제거)
                  </p>
                  <div className="space-y-1">
                    {users
                      .filter((u) => u.verifiedAt)
                      .map((u) => (
                        <button
                          key={u.id}
                          onClick={() => {
                            switchUser(u.id)
                            setUserMenuOpen(false)
                            onNavigate('/')
                          }}
                          className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left transition-colors duration-200 hover:bg-ink-100"
                        >
                          <span className="text-sm text-ink-700">
                            {u.name}
                            <span className="ml-2 text-xs text-ink-400">{ROLE_LABEL[u.role]}</span>
                          </span>
                          {u.id === currentUser.id && <Check size={14} className="text-brand-500" />}
                        </button>
                      ))}
                  </div>

                  <div className="my-3 h-px bg-ink-100" />
                  <button
                    onClick={signOut}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold text-rose-600 transition-colors duration-200 hover:bg-rose-50"
                  >
                    <LogOut size={15} /> 로그아웃
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-4 pb-24 sm:px-6 lg:pb-10">
        {/* 데스크톱 사이드 네비 */}
        <aside className="hidden w-52 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-6">
            {groups.map((g) => {
              const items = visible.filter((i) => i.group === g)
              if (items.length === 0) return null
              return (
                <div key={g}>
                  <p className="mb-2 px-4 text-[11px] font-bold uppercase tracking-wider text-ink-400">
                    {g}
                  </p>
                  <div className="space-y-1">
                    {items.map((item) => (
                      <button
                        key={item.to}
                        onClick={() => onNavigate(item.to)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-all duration-200 active:scale-95',
                          currentPath === item.to
                            ? 'bg-white text-brand-600 shadow-sm'
                            : 'text-ink-500 hover:bg-white/70 hover:text-ink-900',
                        )}
                      >
                        {item.icon}
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 pt-2">{children}</main>
      </div>

      {/* 모바일 하단 탭 */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-ink-100 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
          {visible.slice(0, 5).map((item) => (
            <button
              key={item.to}
              onClick={() => onNavigate(item.to)}
              className={cn(
                'flex flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-2 transition-all duration-200 active:scale-95',
                currentPath === item.to ? 'text-brand-600' : 'text-ink-400',
              )}
            >
              {item.icon}
              <span className="text-[10px] font-semibold">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
