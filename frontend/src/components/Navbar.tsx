import React, { useState } from 'react'
import { Activity, Building2, ChevronDown, ClipboardCheck, FileText, LayoutDashboard, LogOut, LogIn, Menu, Moon, Sun, Users, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { NotificationBell } from './NotificationBell'
import { useDemoRole, type DemoRole } from '../context/DemoRoleContext'

export const Navbar: React.FC = () => {
  const { user, role, logout } = useAuth(); const { theme, toggleTheme } = useTheme(); const location = useLocation(); const navigate = useNavigate()
  const [open, setOpen] = useState(false); const [userMenu, setUserMenu] = useState(false)
  const [demoMenu, setDemoMenu] = useState(false); const { demoRole, setDemoRole } = useDemoRole()
  const selectDemoRole = (value: DemoRole) => { setDemoRole(value); setDemoMenu(false); navigate(value === 'public' ? '/public-check' : '/dashboard') }
  const items = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'New inspection', to: '/new-inspection', icon: ClipboardCheck, roles: ['admin', 'manager', 'civil_engineer'] },
    { label: 'Inspections', to: '/inspections', icon: Activity },
    { label: 'Assets', to: '/assets', icon: Building2 },
    { label: 'Reports', to: '/inspections', icon: FileText },
  ].filter(item => !item.roles || item.roles.includes(role || ''))
  const active = (to: string) => location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to + '/'))
  const linkClass = (to: string) => `inline-flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${active(to) ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`

  return <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B2545] text-white shadow-sm">
    <div className="mx-auto flex min-h-[64px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-7">
        <Link to={user ? '/dashboard' : '/'} className="flex shrink-0 items-center gap-2.5" aria-label="InfraScan AI home">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-[#007CC3] text-white"><Activity size={20} strokeWidth={2.2} /></span>
          <span className="text-[15px] font-bold tracking-tight">InfraScan <span className="font-normal text-slate-300">AI</span></span>
        </Link>
        {user && <nav aria-label="Primary navigation" className="hidden items-center gap-1 xl:flex">{items.map(item => <Link key={item.label} to={item.to} className={linkClass(item.to)}><item.icon size={15} aria-hidden="true" />{item.label}</Link>)}</nav>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {user && <button type="button" onClick={() => setOpen(!open)} aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={open} className="grid h-10 w-10 place-items-center rounded-md text-slate-200 hover:bg-white/10 xl:hidden">{open ? <X size={20} /> : <Menu size={20} />}</button>}
        {user && <NotificationBell />}
        <div className="relative"><button type="button" onClick={()=>setDemoMenu(v=>!v)} aria-label="Select demo role" aria-expanded={demoMenu} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 px-2 text-[11px] font-semibold text-slate-200 hover:bg-white/10 sm:px-3"><Users size={14}/><span className="hidden sm:inline">Demo roles</span></button>{demoMenu&&<div className="absolute right-0 top-11 z-50 w-52 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text-primary)] shadow-lg"><p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Demo roles · local only</p>{(['inspector','engineer','manager','public'] as DemoRole[]).map(item=><button key={item} onClick={()=>selectDemoRole(item)} className={`block w-full rounded px-2 py-2 text-left text-xs capitalize hover:bg-[var(--surface-soft)] ${demoRole===item?'font-bold text-[#007CC3]':''}`}>{item==='public'?'Public owner':item==='engineer'?'Civil / structural engineer':item==='manager'?'Manager / planner':'Site inspector'}</button>)}<p className="px-2 pt-1 text-[10px] text-[var(--text-muted)]">Changes labels and demo screens only. API access still uses your signed-in account.</p></div>}</div>
        <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} className="grid h-9 w-9 place-items-center rounded-md border border-white/15 text-slate-200 hover:bg-white/10">{theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}</button>
        {user ? <div className="relative"><button type="button" onClick={() => setUserMenu(!userMenu)} aria-expanded={userMenu} className="flex h-10 items-center gap-2 rounded-md px-2 text-left hover:bg-white/10"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#DDEFFA] text-xs font-bold text-[#0B2545]">{user.full_name?.slice(0, 1).toUpperCase() || 'U'}</span><span className="hidden max-w-36 sm:block"><span className="block truncate text-xs font-semibold">{user.full_name}</span><span className="block text-[10px] capitalize text-slate-300">{role?.replace(/_/g, ' ')}</span></span><ChevronDown size={14} className="hidden text-slate-300 sm:block" /></button>{userMenu && <div className="absolute right-0 top-12 z-50 w-44 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--text-primary)] shadow-lg"><Link onClick={() => setUserMenu(false)} to="/profile" className="block rounded px-3 py-2 text-sm hover:bg-[var(--surface-soft)]">Profile and settings</Link><button onClick={() => { logout(); navigate('/login') }} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"><LogOut size={15} />Sign out</button></div>}</div> : <div className="flex items-center gap-1 sm:gap-2"><Link to="/login" aria-label="Sign in" className="grid h-9 w-9 place-items-center rounded-md text-slate-200 hover:bg-white/10 sm:h-auto sm:w-auto sm:px-3 sm:py-2 sm:text-sm"> <LogIn size={16} className="sm:hidden" aria-hidden="true"/><span className="hidden sm:inline">Sign in</span></Link><Link to="/register" className="rounded-md bg-[#007CC3] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[#006AA8] sm:px-3 sm:text-sm"><span className="sm:hidden">Register</span><span className="hidden sm:inline">Create account</span></Link></div>}
      </div>
    </div>
    {user && open && <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1 border-t border-white/10 px-4 py-3 md:grid-cols-3 xl:hidden">{items.map(item => <Link key={item.label} onClick={() => setOpen(false)} to={item.to} className={linkClass(item.to)}><item.icon size={15} />{item.label}</Link>)}</nav>}
    {user && location.pathname !== '/dashboard' && <div className="border-t border-white/10 px-4 py-2 text-[11px] text-slate-300 sm:px-6 lg:px-8"><span className="text-slate-400">Workspace</span><span className="mx-2 text-slate-500">/</span><span className="text-white">{items.find(x => active(x.to))?.label || 'Inspection details'}</span></div>}
  </header>
}
