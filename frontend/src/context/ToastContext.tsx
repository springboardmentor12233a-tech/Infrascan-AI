import React, { createContext, useCallback, useContext, useRef, useState } from 'react'
import { Check, CircleAlert, Info, X } from 'lucide-react'

type ToastTone = 'success' | 'error' | 'info'

interface ToastMessage {
  id: number
  title: string
  description?: string
  tone: ToastTone
}

interface ToastContextValue {
  notify: (title: string, tone?: ToastTone, description?: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)
const ICONS = { success: Check, error: CircleAlert, info: Info }

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const notify = useCallback((title: string, tone: ToastTone = 'success', description?: string) => {
    if (timer.current) clearTimeout(timer.current)
    const nextToast = { id: Date.now(), title, tone, description }
    setToast(nextToast)
    timer.current = setTimeout(() => setToast(null), 4200)
  }, [])

  const Icon = toast ? ICONS[toast.tone] : Info

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="true">
        {toast && (
          <div key={toast.id} className={`toast-card toast-${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
            <span className="toast-icon"><Icon size={18} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-xs opacity-75">{toast.description}</p>}
            </div>
            <button type="button" onClick={() => setToast(null)} className="toast-dismiss" aria-label="Dismiss notification">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within ToastProvider')
  return context
}
