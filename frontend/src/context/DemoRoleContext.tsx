import React, { createContext, useContext, useState } from 'react'

export type DemoRole = 'inspector' | 'engineer' | 'manager' | 'public'
interface DemoRoleContextValue { demoRole: DemoRole; setDemoRole: (role: DemoRole) => void }
const DemoRoleContext = createContext<DemoRoleContextValue | null>(null)
const validRoles: DemoRole[] = ['inspector', 'engineer', 'manager', 'public']

export const DemoRoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [demoRole, setRole] = useState<DemoRole>(() => {
    const saved = localStorage.getItem('infrascan-demo-role') as DemoRole | null
    return saved && validRoles.includes(saved) ? saved : 'manager'
  })
  const setDemoRole = (role: DemoRole) => { localStorage.setItem('infrascan-demo-role', role); setRole(role) }
  return <DemoRoleContext.Provider value={{ demoRole, setDemoRole }}>{children}</DemoRoleContext.Provider>
}

export function useDemoRole() {
  const context = useContext(DemoRoleContext)
  if (!context) throw new Error('useDemoRole must be used within DemoRoleProvider')
  return context
}
