import { Activity, ShieldCheck } from 'lucide-react'

export function AppFooter() {
  return (
    <footer className="app-footer">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <Activity size={14} className="text-teal-500" aria-hidden="true" />
          <span>InfraScan AI <span className="text-[var(--text-muted)]">- Infrastructure condition intelligence</span></span>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Engineering review remains part of every critical decision.</span>
        </div>
      </div>
    </footer>
  )
}
