import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import client from '../api/client'
import { useAuth } from '../context/AuthContext'

// ─── Types ───────────────────────────────────────────────────────────────────

type Priority =
  | 'routine_monitoring'
  | 'low_priority'
  | 'medium_priority'
  | 'high_priority'
  | 'urgent_engineering_review'

type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'

interface MaintenanceTask {
  task_id: number
  title: string
  description: string
  priority: Priority
  status: TaskStatus
  assigned_to: number | null
  assigned_to_name?: string
  asset_name?: string | null
  due_date: string | null
  follow_up_inspection_date: string | null
  inspection_id: number | null
  asset_id: number | null
  created_at: string
}

interface Inspection {
  inspection_id: number
  status: string
  created_at: string
  asset_id: number
  inspection_date?: string
}

interface Asset {
  asset_id: number
  name: string
  asset_type: string
}

interface User {
  user_id: number
  full_name: string
  email: string
  role: string
}

interface CreateTaskPayload {
  title: string
  description: string
  priority: Priority
  assigned_to: number | null
  due_date: string | null
  follow_up_inspection_date: string | null
  inspection_id: number | null
  asset_id: number | null
}

// ─── Priority helpers ─────────────────────────────────────────────────────────

const PRIORITY_LABELS: Record<Priority, string> = {
  routine_monitoring: 'Routine',
  low_priority: 'Low',
  medium_priority: 'Medium',
  high_priority: 'High',
  urgent_engineering_review: 'Urgent',
}

const PRIORITY_BADGE: Record<Priority, string> = {
  routine_monitoring:
    'bg-green-900/50 text-green-300 border border-green-700/50',
  low_priority: 'bg-teal-900/50 text-teal-300 border border-teal-700/50',
  medium_priority:
    'bg-yellow-900/50 text-yellow-300 border border-yellow-700/50',
  high_priority: 'bg-orange-900/50 text-orange-300 border border-orange-700/50',
  urgent_engineering_review:
    'bg-red-900/50 text-red-300 border border-red-700/50',
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const STATUS_BADGE: Record<TaskStatus, string> = {
  pending: 'bg-slate-700 text-slate-300 border border-slate-600',
  in_progress: 'bg-blue-900/50 text-blue-300 border border-blue-700/50',
  completed: 'bg-green-900/50 text-green-300 border border-green-700/50',
  cancelled: 'bg-slate-800 text-slate-400 border border-slate-700',
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus | null> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: null,
  cancelled: null,
}

const NEXT_STATUS_LABEL: Record<TaskStatus, string | null> = {
  pending: 'Start',
  in_progress: 'Complete',
  completed: null,
  cancelled: null,
}

const PRIORITY_OPTIONS: Priority[] = [
  'routine_monitoring',
  'low_priority',
  'medium_priority',
  'high_priority',
  'urgent_engineering_review',
]

type FilterTab = 'all' | Priority | TaskStatus

// ─── Create Task Modal ────────────────────────────────────────────────────────

interface CreateTaskModalProps {
  onClose: () => void
  onCreated: () => void
  inspections: Inspection[]
  assets: Asset[]
  users: User[]
}

const EMPTY_FORM: CreateTaskPayload = {
  title: '',
  description: '',
  priority: 'routine_monitoring',
  assigned_to: null,
  due_date: null,
  follow_up_inspection_date: null,
  inspection_id: null,
  asset_id: null,
}

function CreateTaskModal({
  onClose,
  onCreated,
  inspections,
  assets,
  users,
}: CreateTaskModalProps) {
  const [form, setForm] = useState<CreateTaskPayload>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const overlayRef = useRef<HTMLDivElement>(null)

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current) onClose()
  }

  const setField = <K extends keyof CreateTaskPayload>(
    key: K,
    value: CreateTaskPayload[K],
  ) => setForm((f) => ({ ...f, [key]: value }))

  const linkedInspections = inspections.filter(
    (inspection) => !form.asset_id || inspection.asset_id === form.asset_id,
  )

  const chooseAsset = (assetId: number | null) => {
    setForm((current) => ({
      ...current,
      asset_id: assetId,
      inspection_id:
        current.inspection_id &&
        inspections.some((inspection) =>
          inspection.inspection_id === current.inspection_id && inspection.asset_id === assetId,
        )
          ? current.inspection_id
          : null,
    }))
  }

  const chooseInspection = (inspectionId: number | null) => {
    const inspection = inspections.find((item) => item.inspection_id === inspectionId)
    setForm((current) => ({
      ...current,
      inspection_id: inspectionId,
      asset_id: inspection?.asset_id ?? current.asset_id,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) {
      setError('Title is required.')
      return
    }
    if (!form.asset_id || !form.inspection_id) {
      setError('Choose an asset and a linked inspection to create this work order.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await client.post('/maintenance', {
        ...form,
        title: form.title.trim(),
        assigned_to: form.assigned_to || undefined,
        inspection_id: form.inspection_id || undefined,
        asset_id: form.asset_id || undefined,
        due_date: form.due_date || undefined,
        follow_up_inspection_date: form.follow_up_inspection_date || undefined,
      })
      onCreated()
      onClose()
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } }; message?: string })
          .response?.data?.detail || 'Could not create this work order. Check the required fields and try again.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-teal-600/20 border border-teal-600/40 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-white">New Maintenance Task</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">
          {error && (
            <div className="flex items-center gap-2 bg-red-900/30 border border-red-700/50 text-red-300 rounded-lg px-4 py-3 text-sm">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Title <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="e.g., Repair expansion joint on Span 3"
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              rows={3}
              placeholder="Describe the maintenance work required..."
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm resize-none"
            />
          </div>

          {/* Priority + Assigned To */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setField('priority', e.target.value as Priority)}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Assign To</label>
              <select
                value={form.assigned_to ?? ''}
                onChange={(e) =>
                  setField('assigned_to', e.target.value ? Number(e.target.value) : null)
                }
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              >
                <option value="">Leave unassigned</option>
                {users.map((u) => (
                  <option key={u.user_id} value={u.user_id}>
                    {u.full_name} ({u.role.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
              {users.length === 0 && (
                <p className="mt-1.5 text-xs text-slate-500">No active maintenance engineers are available yet.</p>
              )}
            </div>
          </div>

          {/* Due Date + Follow-Up Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Due Date</label>
                <input
                type="date"
                value={form.due_date ?? ''}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setField('due_date', e.target.value || null)}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Follow-Up Inspection Date
              </label>
              <input
                type="date"
                value={form.follow_up_inspection_date ?? ''}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) =>
                  setField('follow_up_inspection_date', e.target.value || null)
                }
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              />
            </div>
          </div>

          {/* Inspection + Asset */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Linked Inspection <span className="text-red-400">*</span>
              </label>
              <select
                value={form.inspection_id ?? ''}
                onChange={(e) => chooseInspection(e.target.value ? Number(e.target.value) : null)}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              >
                <option value="">Choose an inspection</option>
                {linkedInspections.map((i) => (
                  <option key={i.inspection_id} value={i.inspection_id}>
                    #{i.inspection_id} — {i.status} ({new Date(i.inspection_date || i.created_at).toLocaleDateString()})
                  </option>
                ))}
              </select>
              {form.asset_id && linkedInspections.length === 0 && (
                <p className="mt-1.5 text-xs text-amber-400">No inspections exist for this asset. Create an inspection first.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Linked Asset <span className="text-red-400">*</span>
              </label>
              <select
                value={form.asset_id ?? ''}
                onChange={(e) => chooseAsset(e.target.value ? Number(e.target.value) : null)}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              >
                <option value="">Choose an asset</option>
                {assets.map((a) => (
                  <option key={a.asset_id} value={a.asset_id}>
                    {a.name} ({a.asset_type})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-teal-600 hover:bg-teal-500 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting && (
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
              )}
              {submitting ? 'Creating…' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export const MaintenancePage: React.FC = () => {
  const { role, user } = useAuth()
  const canManageTasks = role === 'admin' || role === 'manager' || role === 'civil_engineer'
  const [tasks, setTasks] = useState<MaintenanceTask[]>([])
  const [inspections, setInspections] = useState<Inspection[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [filterTab, setFilterTab] = useState<FilterTab>('all')
  const [search, setSearch] = useState('')
  const [success, setSuccess] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  // ── Fetch data ──────────────────────────────────────────────────────────────

  const fetchTasks = useCallback(async () => {
    try {
      const res = await client.get<MaintenanceTask[]>('/maintenance')
      setTasks(res.data)
      setError(null)
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setError(detail || 'Could not load work orders. Refresh the page or sign in again.')
    }
  }, [])

  useEffect(() => {
    const init = async () => {
      setLoading(true)
      try {
          const usersRequest = canManageTasks
            ? client.get<User[]>('/users/maintenance-engineers')
            : Promise.resolve({ data: [] as User[] })
          const [tasksRes, inspRes, assetsRes, usersRes] = await Promise.all([
          client.get<MaintenanceTask[]>('/maintenance'),
          client.get<Inspection[]>('/inspections'),
            client.get<{ items: Asset[] }>('/assets', { params: { page_size: 100 } }),
            usersRequest,
        ])
        setTasks(tasksRes.data)
        setInspections(inspRes.data)
          setAssets(assetsRes.data.items)
          setUsers(usersRes.data)
          setError(null)
        } catch (err: unknown) {
          const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          setError(detail || 'Could not load the maintenance workspace. Refresh the page or sign in again.')
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [canManageTasks])

  // ── Status update ───────────────────────────────────────────────────────────

  const handleStatusAdvance = async (task: MaintenanceTask) => {
    const next = NEXT_STATUS[task.status]
    if (!next) return
    setUpdatingId(task.task_id)
    setError(null)
    setSuccess(null)
    try {
      await client.put(`/maintenance/${task.task_id}`, { status: next })
      await fetchTasks()
      setSuccess(`“${task.title}” moved to ${STATUS_LABEL[next].toLowerCase()}.`)
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setError(detail || 'Could not update this work order. Your change was not saved.')
    } finally {
      setUpdatingId(null)
    }
  }

  // ── Filtering ───────────────────────────────────────────────────────────────

  const priorityTabs: Priority[] = [...PRIORITY_OPTIONS]
  const statusTabs: TaskStatus[] = ['pending', 'in_progress', 'completed', 'cancelled']
  const normalizedSearch = search.trim().toLowerCase()

  const filteredTasks = tasks.filter((t) => {
    const matchesTab =
      filterTab === 'all' ||
      (priorityTabs.includes(filterTab as Priority) && t.priority === filterTab) ||
      (statusTabs.includes(filterTab as TaskStatus) && t.status === filterTab)
    const searchText = [t.title, t.description, t.asset_name, t.assigned_to_name, String(t.task_id)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return matchesTab && (!normalizedSearch || searchText.includes(normalizedSearch))
  })

  // ── Stats cards ─────────────────────────────────────────────────────────────

  const stats = {
    total: tasks.length,
    pending: tasks.filter((t) => t.status === 'pending').length,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    urgent: tasks.filter((t) => t.priority === 'urgent_engineering_review').length,
    overdue: tasks.filter((t) => t.due_date && t.due_date < new Date().toISOString().slice(0, 10) && !['completed', 'cancelled'].includes(t.status)).length,
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400 mb-2">Operations / Work orders</p>
            <h1 className="text-3xl font-bold tracking-tight text-white">Maintenance</h1>
            <p className="text-slate-400 text-sm mt-1.5">
              Keep repairs moving, assign clear ownership, and close the loop with inspections.
            </p>
          </div>
          {canManageTasks && (
            <button
              onClick={() => { setError(null); setSuccess(null); setShowCreate(true) }}
              disabled={assets.length === 0 || inspections.length === 0}
              title={assets.length === 0 ? 'Add an asset first' : inspections.length === 0 ? 'Create an inspection first' : undefined}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold rounded-xl transition-all shadow-lg shadow-teal-950/30 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              Create work order
            </button>
          )}
        </div>

        {canManageTasks && (assets.length === 0 || inspections.length === 0) && !loading && (
          <div className="rounded-xl border border-amber-700/40 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
            {assets.length === 0
              ? 'Add an infrastructure asset before creating a maintenance work order.'
              : 'Create an inspection for an asset before creating a maintenance work order.'}
            <Link to={assets.length === 0 ? '/assets' : '/inspections'} className="ml-2 font-semibold text-amber-100 underline underline-offset-2">
              Go to {assets.length === 0 ? 'assets' : 'inspections'}
            </Link>
          </div>
        )}

        {/* Stats cards */}
        <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
          {[
            { label: 'All work orders', value: stats.total, icon: '01', color: 'text-white', hint: 'Across your portfolio' },
            { label: 'Needs action', value: stats.pending, icon: '02', color: 'text-amber-300', hint: 'Ready to be started' },
            { label: 'In progress', value: stats.inProgress, icon: '03', color: 'text-sky-300', hint: 'Work underway' },
            { label: 'Overdue', value: stats.overdue, icon: '04', color: 'text-rose-300', hint: 'Past the due date' },
            { label: 'Urgent', value: stats.urgent, icon: '!', color: 'text-red-300', hint: 'Engineering review' },
          ].map((s) => (
            <div
              key={s.label}
              className="relative overflow-hidden bg-slate-900/80 border border-slate-800 rounded-2xl p-4 min-h-28"
            >
              <span className="absolute right-4 top-3 text-[10px] font-bold tracking-widest text-slate-600">{s.icon}</span>
              <div className="relative">
                <p className={`text-3xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
                <p className="text-slate-200 text-xs font-semibold mt-1">{s.label}</p>
                <p className="text-slate-500 text-[11px] mt-1">{s.hint}</p>
              </div>
            </div>
          ))}
        </div>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Work order queue</h2>
              <p className="text-xs text-slate-500 mt-1">Search, filter, and update field work without leaving this view.</p>
            </div>
            <label className="relative block w-full lg:w-80">
              <span className="sr-only">Search work orders</span>
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" strokeWidth="2" />
                <path strokeLinecap="round" strokeWidth="2" d="m16 16 4 4" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, asset, assignee..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-teal-500/70"
              />
              {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">×</button>}
            </label>
          </div>

        {/* Filter tabs */}
        <div className="border-t border-slate-800 pt-3 flex flex-wrap gap-2">
          <button
            onClick={() => setFilterTab('all')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              filterTab === 'all'
                ? 'bg-teal-400 text-slate-950'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            All <span className="ml-1 opacity-70">{tasks.length}</span>
          </button>

          {/* Status filters */}
          {statusTabs.map((s) => {
            const count = tasks.filter((t) => t.status === s).length
            return (
              <button
                key={s}
                onClick={() => setFilterTab(s)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  filterTab === s
                    ? 'bg-teal-400 text-slate-950'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {STATUS_LABEL[s]} ({count})
              </button>
            )
          })}

          {/* Priority filters */}
          {priorityTabs.map((p) => {
            const count = tasks.filter((t) => t.priority === p).length
            return (
              <button
                key={p}
                onClick={() => setFilterTab(p)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  filterTab === p
                    ? 'bg-teal-400 text-slate-950'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {PRIORITY_LABELS[p]} ({count})
              </button>
            )
          })}
        </div>
        </section>

        {/* Error state */}
        {error && (
          <div className="bg-red-900/30 border border-red-700/50 text-red-300 rounded-xl px-5 py-4 flex items-center gap-3 text-sm">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="rounded-xl border border-emerald-700/40 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
            {success}
          </div>
        )}

        {/* Loading skeleton */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="bg-slate-800 border border-slate-700 rounded-xl h-16 animate-pulse" />
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="bg-slate-800/50 border border-slate-700 rounded-2xl flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center">
              <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-slate-300 font-medium">No tasks found</p>
              <p className="text-slate-500 text-sm mt-1">
                 {search
                  ? `No work orders match “${search}”. Try another search.`
                  : filterTab === 'all'
                    ? canManageTasks
                      ? 'Once an inspection identifies work, create a linked work order and assign an engineer.'
                      : 'No work orders are assigned to you yet. Your coordinator can assign one from this workspace.'
                    : 'No work orders match the selected filter.'}
              </p>
            </div>
            {(filterTab !== 'all' || search) && (
              <button
                onClick={() => { setFilterTab('all'); setSearch('') }}
                className="text-teal-400 hover:text-teal-300 text-sm font-medium transition-colors"
              >
                Clear filter
              </button>
            )}
          </div>
        ) : (
          /* Task table */
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-700 bg-slate-800/80">
                    <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-16">
                      ID
                    </th>
                    <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5">
                      Title
                    </th>
                    <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-36">
                      Priority
                    </th>
                    <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-32">
                      Status
                    </th>
                    <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-40">
                      Assigned To
                    </th>
                    <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-32">
                      Due Date
                    </th>
                    <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-32">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {filteredTasks.map((task) => {
                    const nextStatus = NEXT_STATUS[task.status]
                    const nextLabel = NEXT_STATUS_LABEL[task.status]
                    const isUpdating = updatingId === task.task_id

                    return (
                      <tr
                        key={task.task_id}
                        className="hover:bg-slate-700/30 transition-colors group"
                      >
                        {/* ID */}
                        <td className="px-5 py-4">
                          <span className="text-slate-500 text-sm font-mono">#{task.task_id}</span>
                        </td>

                        {/* Title + description */}
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-white group-hover:text-teal-300 transition-colors">
                            {task.title}
                          </p>
                          {task.description && (
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {task.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-1">
                            {task.inspection_id && (
                              <Link to={`/inspections/${task.inspection_id}`} className="text-xs text-teal-500 hover:text-teal-300 transition-colors">
                                Insp #{task.inspection_id}
                              </Link>
                            )}
                            {task.asset_id && (
                              <Link to={`/assets/${task.asset_id}`} className="text-xs text-slate-500 hover:text-teal-300 transition-colors">
                                {task.asset_name || `Asset #${task.asset_id}`}
                              </Link>
                            )}
                          </div>
                        </td>

                        {/* Priority badge */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${PRIORITY_BADGE[task.priority]}`}
                          >
                            {PRIORITY_LABELS[task.priority]}
                          </span>
                        </td>

                        {/* Status badge */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_BADGE[task.status]}`}
                          >
                            {STATUS_LABEL[task.status]}
                          </span>
                        </td>

                        {/* Assigned to */}
                        <td className="px-5 py-4">
                          {task.assigned_to ? (
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 bg-teal-700 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0">
                                {(task.assigned_to_name ?? String(task.assigned_to))
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                              <span className="text-sm text-slate-300 truncate max-w-[100px]">
                                {task.assigned_to_name ?? `User #${task.assigned_to}`}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-600 text-sm">Unassigned</span>
                          )}
                        </td>

                        {/* Due date */}
                        <td className="px-5 py-4">
                          {task.due_date ? (
                            <span
                              className={`text-sm ${
                                new Date(task.due_date) < new Date() &&
                                task.status !== 'completed'
                                  ? 'text-red-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {new Date(task.due_date).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          ) : (
                                    <span className="text-slate-600 text-sm">No due date</span>
                          )}
                        </td>

                        {/* Action */}
                        <td className="px-5 py-4 text-right">
                          {nextStatus && nextLabel && (canManageTasks || (role === 'maintenance_engineer' && task.assigned_to === user?.user_id)) ? (
                            <button
                              onClick={() => handleStatusAdvance(task)}
                              disabled={isUpdating}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                nextStatus === 'in_progress'
                                  ? 'bg-blue-900/40 hover:bg-blue-800/60 text-blue-300 border border-blue-700/50'
                                  : 'bg-green-900/40 hover:bg-green-800/60 text-green-300 border border-green-700/50'
                              }`}
                            >
                              {isUpdating ? (
                                <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                              ) : (
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                              )}
                              {nextLabel}
                            </button>
                          ) : (
                            <span className="text-slate-600 text-xs">{task.status === 'cancelled' ? 'Cancelled' : 'Complete'}</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Table footer */}
            <div className="border-t border-slate-700 px-5 py-3 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Showing {filteredTasks.length} of {tasks.length} work orders
              </p>
              <button
                onClick={() => { setSuccess(null); fetchTasks() }}
                disabled={loading}
                className="text-xs text-teal-500 hover:text-teal-400 font-medium transition-colors flex items-center gap-1"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh queue
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Create task modal */}
      {showCreate && canManageTasks && (
        <CreateTaskModal
          onClose={() => setShowCreate(false)}
          onCreated={fetchTasks}
          inspections={inspections}
          assets={assets}
          users={users}
        />
      )}
    </div>
  )
}

export default MaintenancePage
