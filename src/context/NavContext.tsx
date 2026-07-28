import { createContext, useContext, type ReactNode } from 'react'

interface NavState {
  path: string
  params: Record<string, string | undefined>
  navigate: (to: string) => void
}

const NavContext = createContext<NavState | null>(null)

export function NavProvider({ value, children }: { value: NavState; children: ReactNode }) {
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>
}

export function useNav() {
  const ctx = useContext(NavContext)
  if (!ctx) throw new Error('useNav must be used within NavProvider')
  return ctx
}
