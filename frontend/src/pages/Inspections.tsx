import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Search } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import {
  assetsApi,
  inspectionsApi,
  usersApi,
  type InfrastructureAsset,
  type Inspection,
  type User,
} from '../api/client'

const STATUS_OPTIONS = ['assigned', 'in_progress', 'completed', 'reviewed']

export const Inspections: React.FC = () => {
  const { user, role } = useAuth()
  const [inspections, setInspections] = useState<Inspection[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [query, setQuery] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState<'date' | 'id'>('date')
  const [sortDescending, setSortDescending] = useState(true)
  const [selected, setSelected] = useState<number[]>([])
  const [loading, setLoading] = useState(true)

  // Feedback alerts
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // New Inspection Modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [assetsList, setAssetsList] = useState<InfrastructureAsset[]>([])
  const [inspectorsList, setInspectorsList] = useState<User[]>([])
  const [modalForm, setModalForm] = useState({
    asset_id: 0,
    inspector_id: 0,
    inspection_date: new Date().toISOString().split('T')[0],
  })
  const [modalError, setModalError] = useState<string | null>(null)
  const [modalSubmitting, setModalSubmitting] = useState(false)

  const canCreateInspection =
    role === 'admin' || role === 'manager' || role === 'civil_engineer'

  // Fetch inspections based on current user role & filter
  const fetchInspections = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await inspectionsApi.list({
        status: statusFilter || undefined,
      })
      setInspections(data)
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Failed to load inspections registry.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInspections()
  }, [statusFilter])

  // Open modal and load asset and inspector dropdown options
  const openNewInspectionModal = async () => {
    setModalError(null)
    try {
      const [assetsData, inspectorsData] = await Promise.all([
        assetsApi.list({ page_size: 100 }),
        usersApi.getInspectors(),
      ])
      setAssetsList(assetsData.items)
      setInspectorsList(inspectorsData)

      setModalForm({
        asset_id: assetsData.items[0]?.asset_id || 0,
        inspector_id: inspectorsData[0]?.user_id || 0,
        inspection_date: new Date().toISOString().split('T')[0],
      })
      setIsModalOpen(true)
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          'Failed to load assets or inspectors list for scheduling.',
      )
    }
  }

  // Submit new inspection
  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setModalError(null)

    if (!modalForm.asset_id || !modalForm.inspector_id) {
      setModalError('Please select both an asset and an inspector.')
      return
    }

    try {
      setModalSubmitting(true)
      await inspectionsApi.create({
        asset_id: Number(modalForm.asset_id),
        inspector_id: Number(modalForm.inspector_id),
        inspection_date: modalForm.inspection_date,
        status: 'assigned',
      })
      setSuccess('Inspection scheduled successfully.')
      setIsModalOpen(false)
      fetchInspections()
    } catch (err: any) {
      setModalError(
        err.response?.data?.detail || 'Failed to schedule inspection.',
      )
    } finally {
      setModalSubmitting(false)
    }
  }

  // Update inspection status
  const handleStatusChange = async (inspectionId: number, newStatus: string) => {
    try {
      setError(null)
      setSuccess(null)
      await inspectionsApi.updateStatus(inspectionId, newStatus)
      setSuccess(`Inspection #${inspectionId} marked as ${newStatus.replace('_', ' ')}.`)
      fetchInspections()
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          'Not authorized or invalid status transition.',
      )
    }
  }

  const filtered = inspections.filter(i => {
    const text = `${i.inspection_id} ${i.asset_name || ''} ${i.inspector_name || ''}`.toLowerCase()
    return (!query || text.includes(query.toLowerCase())) && (!fromDate || i.inspection_date >= fromDate) && (!toDate || i.inspection_date <= toDate)
  }).sort((a,b)=>{const compare=sortBy==='date'?a.inspection_date.localeCompare(b.inspection_date):a.inspection_id-b.inspection_id;return sortDescending?-compare:compare})
  const pageSize = 10
  const pageItems = filtered.slice((page-1)*pageSize,page*pageSize)
  const exportCsv = () => {
    const rows = selected.length ? filtered.filter(i=>selected.includes(i.inspection_id)) : filtered
    const csv = [['Inspection ID','Asset','Date','Inspector','Status'], ...rows.map(i=>[i.inspection_id,i.asset_name||`Asset #${i.asset_id}`,i.inspection_date,i.inspector_name||`User #${i.inspector_id}`,i.status])].map(row=>row.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); const link=document.createElement('a');link.href=url;link.download='infrascan-inspections.csv';link.click();URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-6 border-b border-slate-200 mb-6 gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
              Inspections Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {role === 'inspector'
                ? 'Your assigned field crack inspection tasks.'
                : 'Schedule, track, and review infrastructure inspection workflows.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">{canCreateInspection && (<Link to="/new-inspection" className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-soft)]">New inspection wizard</Link>)}{canCreateInspection && (
            <button
              onClick={openNewInspectionModal}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm transition-colors"
            >
              + New Inspection
            </button>
          )}</div>
        </div>

        {/* Feedback alerts */}
        {success && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg flex justify-between">
            <span>{success}</span>
            <button onClick={() => setSuccess(null)} className="text-emerald-500 hover:text-emerald-800">&times;</button>
          </div>
        )}
        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-800">&times;</button>
          </div>
        )}

        {/* Filter bar */}
        <div className="app-card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative sm:col-span-2"><Search size={15} className="absolute left-3 top-3 text-slate-400"/><input aria-label="Search inspections" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="Search ID, asset or inspector" className="app-input pl-9 text-xs" /></label>
          <label className="text-[10px] font-semibold uppercase text-slate-500">Status
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="app-input mt-1 text-xs"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[10px] font-semibold uppercase text-slate-500">From<input type="date" value={fromDate} onChange={e=>{setFromDate(e.target.value);setPage(1)}} className="app-input mt-1 text-xs"/></label>
          <label className="text-[10px] font-semibold uppercase text-slate-500">To<input type="date" value={toDate} onChange={e=>{setToDate(e.target.value);setPage(1)}} className="app-input mt-1 text-xs"/></label>
          <button
            onClick={exportCsv}
            className="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-soft)]"
          >
            <Download size={14}/>Export {selected.length ? `(${selected.length})` : 'CSV'}
          </button>
        </div>

        {/* Table (Screen 4 style) */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500 animate-pulse">
              Loading inspections registry...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {inspections.length ? 'No inspections match these filters.' : 'No inspections found. Create an inspection to get started.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-3 py-3"><input aria-label="Select visible inspections" type="checkbox" checked={pageItems.length>0&&pageItems.every(i=>selected.includes(i.inspection_id))} onChange={e=>setSelected(e.target.checked?Array.from(new Set([...selected,...pageItems.map(i=>i.inspection_id)])):selected.filter(id=>!pageItems.some(i=>i.inspection_id===id)))}/></th>
                    <th className="px-5 py-3.5"><button type="button" onClick={()=>{setSortBy('id');setSortDescending(v=>sortBy==='id'?!v:true)}}>ID {sortBy==='id'?(sortDescending?'↓':'↑'):''}</button></th>
                    <th className="px-5 py-3.5">Asset</th>
                    <th className="px-5 py-3.5"><button type="button" onClick={()=>{setSortBy('date');setSortDescending(v=>sortBy==='date'?!v:true)}}>Scheduled date {sortBy==='date'?(sortDescending?'↓':'↑'):''}</button></th>
                    <th className="px-5 py-3.5">Assigned Inspector</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions / Transition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {pageItems.map((insp) => (
                    <tr key={insp.inspection_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3 py-4"><input aria-label={`Select inspection ${insp.inspection_id}`} type="checkbox" checked={selected.includes(insp.inspection_id)} onChange={e=>setSelected(e.target.checked?[...selected,insp.inspection_id]:selected.filter(id=>id!==insp.inspection_id))}/></td>
                      <td className="px-5 py-4 font-mono text-xs">
                        <Link
                          to={`/inspections/${insp.inspection_id}`}
                          className="font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          #{insp.inspection_id}
                        </Link>
                      </td>
                      <td className="px-5 py-4 font-medium text-indigo-600 hover:text-indigo-800">
                        <Link to={`/assets/${insp.asset_id}`}>
                          {insp.asset_name || `Asset #${insp.asset_id}`}
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-xs">
                        {new Date(insp.inspection_date).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {insp.inspector_name || `User #${insp.inspector_id}`}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-xs font-semibold uppercase ${
                            insp.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : insp.status === 'in_progress'
                              ? 'bg-amber-50 text-amber-700'
                              : insp.status === 'reviewed'
                              ? 'bg-purple-50 text-purple-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {insp.status.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Status actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center space-x-2">
                          <Link
                            to={`/inspections/${insp.inspection_id}`}
                            className="px-2.5 py-1 text-xs font-medium rounded bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                            title="View inspection photos and details"
                          >
                             Photos
                          </Link>
                          {role === 'inspector' && insp.inspector_id === user?.user_id ? (
                            <div className="inline-flex space-x-2">
                              {insp.status === 'assigned' && (
                                <button
                                  onClick={() =>
                                    handleStatusChange(insp.inspection_id, 'in_progress')
                                  }
                                  className="px-2.5 py-1 text-xs font-medium rounded bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                >
                                  Start Inspection
                                </button>
                              )}
                              {insp.status === 'in_progress' && (
                                <button
                                  onClick={() =>
                                    handleStatusChange(insp.inspection_id, 'completed')
                                  }
                                  className="px-2.5 py-1 text-xs font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                >
                                  Mark Completed
                                </button>
                              )}
                              {insp.status === 'completed' && (
                                <span className="text-xs text-slate-400 italic">
                                  Awaiting Review
                                </span>
                              )}
                              {insp.status === 'reviewed' && (
                                <span className="text-xs text-purple-700 font-medium">
                                  Finalized
                                </span>
                              )}
                            </div>
                          ) : canCreateInspection ? (
                            <select
                              value={insp.status}
                              onChange={(e) =>
                                handleStatusChange(insp.inspection_id, e.target.value)
                              }
                              className="text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            >
                              {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  Set to: {st.replace('_', ' ')}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading&&filtered.length>0&&<div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)]"><span>{filtered.length} record(s) · Page {page} of {Math.max(1,Math.ceil(filtered.length/pageSize))}</span><div className="flex gap-2"><button disabled={page===1} onClick={()=>setPage(p=>Math.max(1,p-1))} className="rounded border border-[var(--border)] px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page>=Math.ceil(filtered.length/pageSize)} onClick={()=>setPage(p=>p+1)} className="rounded border border-[var(--border)] px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
        </div>
      </main>

      {/* New Inspection Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4">
              Schedule New Inspection
            </h2>

            {modalError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {modalError}
              </div>
            )}

            <form onSubmit={handleModalSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Select Infrastructure Asset *
                </label>
                <select
                  required
                  value={modalForm.asset_id}
                  onChange={(e) =>
                    setModalForm({
                      ...modalForm,
                      asset_id: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {assetsList.map((a) => (
                    <option key={a.asset_id} value={a.asset_id}>
                      {a.name} ({a.asset_type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Assigned Inspector *
                </label>
                <select
                  required
                  value={modalForm.inspector_id}
                  onChange={(e) =>
                    setModalForm({
                      ...modalForm,
                      inspector_id: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {inspectorsList.length === 0 ? (
                    <option value="0">No active inspectors found</option>
                  ) : (
                    inspectorsList.map((insp) => (
                      <option key={insp.user_id} value={insp.user_id}>
                        {insp.full_name} ({insp.email})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Inspection Date *
                </label>
                <input
                  type="date"
                  required
                  value={modalForm.inspection_date}
                  onChange={(e) =>
                    setModalForm({
                      ...modalForm,
                      inspection_date: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting || inspectorsList.length === 0}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
                >
                  {modalSubmitting ? 'Scheduling...' : 'Assign Inspection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
