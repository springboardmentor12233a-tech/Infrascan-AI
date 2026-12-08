import React, { useCallback, useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import client from '../api/client'
import { Copy, Link2, Printer } from 'lucide-react'
import { useToast } from '../context/ToastContext'

// ─── Types ───────────────────────────────────────────────────────────────────

type ReportFormat = 'pdf' | 'csv' | 'excel' | 'json'

interface InspectionSummary {
  inspection_id: number
  status: string
  created_at: string
  asset_id: number
  asset_name?: string
  inspector_name?: string
  findings_count?: number
  overall_condition?: string
}

interface ReportHistoryItem {
  report_id?: number
  format: ReportFormat
  status: string
  file_size_bytes: number | null
  created_at: string
  generated_by_name?: string
}

// ─── Format config ────────────────────────────────────────────────────────────

const FORMAT_CONFIG: {
  format: ReportFormat
  label: string
  ext: string
  mime: string
  icon: React.ReactNode
  colorClass: string
  hoverClass: string
  borderClass: string
  badgeClass: string
}[] = [
  {
    format: 'pdf',
    label: 'PDF Report',
    ext: 'pdf',
    mime: 'application/pdf',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    ),
    colorClass: 'text-red-400',
    hoverClass: 'hover:bg-red-900/30 hover:border-red-600/60',
    borderClass: 'border-red-800/40',
    badgeClass: 'bg-red-900/40 text-red-300 border-red-700/40',
  },
  {
    format: 'csv',
    label: 'CSV Export',
    ext: 'csv',
    mime: 'text/csv',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M3 14h18M10 3v18M14 3v18M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" />
      </svg>
    ),
    colorClass: 'text-green-400',
    hoverClass: 'hover:bg-green-900/30 hover:border-green-600/60',
    borderClass: 'border-green-800/40',
    badgeClass: 'bg-green-900/40 text-green-300 border-green-700/40',
  },
  {
    format: 'excel',
    label: 'Excel Workbook',
    ext: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    colorClass: 'text-blue-400',
    hoverClass: 'hover:bg-blue-900/30 hover:border-blue-600/60',
    borderClass: 'border-blue-800/40',
    badgeClass: 'bg-blue-900/40 text-blue-300 border-blue-700/40',
  },
  {
    format: 'json',
    label: 'JSON Data',
    ext: 'json',
    mime: 'application/json',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
    colorClass: 'text-teal-400',
    hoverClass: 'hover:bg-teal-900/30 hover:border-teal-600/60',
    borderClass: 'border-teal-800/40',
    badgeClass: 'bg-teal-900/40 text-teal-300 border-teal-700/40',
  },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ─── Report Page ──────────────────────────────────────────────────────────────

export const ReportPage: React.FC = () => {
  const { notify } = useToast()
  const { id } = useParams<{ id: string }>()
  const inspectionId = Number(id)

  const [inspection, setInspection] = useState<InspectionSummary | null>(null)
  const [history, setHistory] = useState<ReportHistoryItem[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [dataError, setDataError] = useState<string | null>(null)

  // Track generating state per format
  const [generatingFormat, setGeneratingFormat] = useState<ReportFormat | null>(null)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [lastGenerated, setLastGenerated] = useState<ReportFormat | null>(null)

  // ── Load inspection + history ───────────────────────────────────────────────

  const fetchHistory = useCallback(async () => {
    try {
      const res = await client.get<ReportHistoryItem[]>(
        `/reports/inspections/${inspectionId}/history`,
      )
      setHistory(res.data)
    } catch {
      // non-fatal
    }
  }, [inspectionId])

  useEffect(() => {
    if (!inspectionId || isNaN(inspectionId)) {
      setDataError('Invalid inspection ID.')
      setLoadingData(false)
      return
    }

    const load = async () => {
      setLoadingData(true)
      setDataError(null)
      try {
        const [inspRes, histRes] = await Promise.allSettled([
          client.get<InspectionSummary>(`/inspections/${inspectionId}`),
          client.get<ReportHistoryItem[]>(`/reports/inspections/${inspectionId}/history`),
        ])

        if (inspRes.status === 'fulfilled') {
          setInspection(inspRes.value.data)
        } else {
          setDataError('Failed to load inspection details.')
        }

        if (histRes.status === 'fulfilled') {
          setHistory(histRes.value.data)
        }
      } finally {
        setLoadingData(false)
      }
    }

    load()
  }, [inspectionId])

  // ── Generate + download report ──────────────────────────────────────────────

  const handleGenerate = async (format: ReportFormat) => {
    if (generatingFormat) return
    setGeneratingFormat(format)
    setGenerateError(null)
    setLastGenerated(null)

    try {
      const config = FORMAT_CONFIG.find((f) => f.format === format)!
      const response = await client.get(
        `/reports/inspections/${inspectionId}/generate`,
        {
          params: { report_format: format },
          responseType: 'blob',
        },
      )

      // Build a download link and trigger it
      const blob = new Blob([response.data], { type: config.mime })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `inspection_${inspectionId}_report.${config.ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)

      setLastGenerated(format)
      // Refresh history after successful generation
      await fetchHistory()
    } catch {
      setGenerateError(`Failed to generate ${format.toUpperCase()} report. Please try again.`)
    } finally {
      setGeneratingFormat(null)
    }
  }

  const copySummary = async () => {
    if (!inspection) return
    const hindi = localStorage.getItem('infrascan-language') === 'hi'
    const summary = [
      hindi ? `InfraScan निरीक्षण #${inspection.inspection_id}` : `InfraScan inspection #${inspection.inspection_id}`,
      `${hindi?'संपत्ति':'Asset'}: ${inspection.asset_name ?? `#${inspection.asset_id}`}`,
      `${hindi?'स्थिति':'Status'}: ${inspection.status.replace(/_/g, ' ')}`,
      `${hindi?'तारीख':'Date'}: ${new Date(inspection.created_at).toLocaleDateString(hindi?'hi-IN':'en-IN')}`,
      inspection.inspector_name ? `${hindi?'निरीक्षक':'Inspector'}: ${inspection.inspector_name}` : '',
      inspection.findings_count !== undefined ? `${hindi?'निष्कर्ष':'Findings'}: ${inspection.findings_count}` : '',
      inspection.overall_condition ? `${hindi?'समग्र स्थिति':'Overall condition'}: ${inspection.overall_condition}` : '',
      hindi ? 'AI निष्कर्षों की योग्य इंजीनियर द्वारा समीक्षा आवश्यक है।' : 'AI findings require qualified engineer review.',
    ].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(summary)
      notify('Summary copied', 'success', 'Inspection summary is on your clipboard.')
    } catch {
      notify('Could not copy summary', 'error', 'Clipboard access is unavailable in this browser context.')
    }
  }

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      notify('Inspection link copied', 'success', 'Recipients need an InfraScan account and access to this inspection.')
    } catch {
      notify('Could not copy inspection link', 'error', 'Clipboard access is unavailable in this browser context.')
    }
  }

  // ── Condition badge ─────────────────────────────────────────────────────────

  const conditionColor = (c: string | undefined) => {
    if (!c) return 'text-slate-400'
    switch (c.toLowerCase()) {
      case 'good': return 'text-green-400'
      case 'fair': return 'text-yellow-400'
      case 'poor': return 'text-orange-400'
      case 'critical': return 'text-red-400'
      default: return 'text-slate-300'
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

        {/* Back link */}
        <Link
          to="/inspections"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-teal-400 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Inspections
        </Link>

        {/* Page title */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-teal-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg shadow-teal-900/40">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Report Generation</h1>
            <p className="text-slate-400 text-sm">Inspection #{inspectionId}</p>
          </div>
        </div>

        {/* Loading / error */}
        {loadingData ? (
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 flex flex-col items-center gap-4">
            <svg className="animate-spin w-8 h-8 text-teal-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
            </svg>
            <p className="text-slate-400 text-sm">Loading inspection data…</p>
          </div>
        ) : dataError ? (
          <div className="bg-red-900/30 border border-red-700/50 text-red-300 rounded-xl px-5 py-4 flex items-center gap-3 text-sm">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {dataError}
          </div>
        ) : (
          <>
            {/* ── Inspection Summary Card ── */}
            {inspection && (
              <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Inspection Summary</h2><div className="flex flex-wrap gap-2"><button type="button" onClick={copySummary} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-slate-600 px-3 text-xs font-semibold text-slate-200 transition hover:border-[#007CC3] hover:text-[#007CC3]"><Copy size={14} aria-hidden="true" />Copy summary</button><button type="button" onClick={copyShareLink} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-slate-600 px-3 text-xs font-semibold text-slate-200 transition hover:border-[#007CC3] hover:text-[#007CC3]"><Link2 size={14} aria-hidden="true" />Copy link</button><button type="button" onClick={()=>window.print()} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-slate-600 px-3 text-xs font-semibold text-slate-200 transition hover:border-[#007CC3] hover:text-[#007CC3]"><Printer size={14} aria-hidden="true" />Print</button></div></div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Inspection ID</p>
                    <p className="text-white font-semibold font-mono">#{inspection.inspection_id}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Status</p>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-700 text-slate-200 border border-slate-600">
                      {inspection.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Asset</p>
                    <p className="text-white font-medium text-sm">
                      {inspection.asset_name ?? `#${inspection.asset_id}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Date</p>
                    <p className="text-white text-sm">{formatDate(inspection.created_at)}</p>
                  </div>
                  {inspection.inspector_name && (
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Inspector</p>
                      <p className="text-white text-sm">{inspection.inspector_name}</p>
                    </div>
                  )}
                  {inspection.findings_count !== undefined && (
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Findings</p>
                      <p className="text-white font-semibold">{inspection.findings_count}</p>
                    </div>
                  )}
                  {inspection.overall_condition && (
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Overall Condition</p>
                      <p className={`font-semibold capitalize ${conditionColor(inspection.overall_condition)}`}>
                        {inspection.overall_condition}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── AI Disclaimer ── */}
            <div className="flex items-start gap-3 bg-amber-900/20 border border-amber-700/40 rounded-xl px-5 py-4">
              <svg className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p className="text-amber-200 text-sm leading-relaxed">
                <span className="font-semibold text-amber-300">Engineer Review Required.</span>{' '}
                This is a screening and decision-support tool. Final safety decisions must be made by a qualified structural engineer. Reports contain AI-generated data and automated analysis. All findings, severity
                ratings, and recommendations must be reviewed and verified by a qualified civil or
                structural engineer before any maintenance or remediation action is taken.
                <span className="mt-2 block text-xs opacity-75">Hindi is available for the copied summary. The report API does not accept a language parameter, so the generated PDF follows the server template.</span>
              </p>
            </div>

            {/* ── Generate Buttons ── */}
            <div>
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
                Generate Report
              </h2>

              {generateError && (
                <div className="mb-4 flex items-center gap-2 bg-red-900/30 border border-red-700/50 text-red-300 rounded-xl px-5 py-3.5 text-sm">
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {generateError}
                </div>
              )}

              {lastGenerated && (
                <div className="mb-4 flex items-center gap-2 bg-green-900/30 border border-green-700/50 text-green-300 rounded-xl px-5 py-3.5 text-sm">
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {lastGenerated.toUpperCase()} report downloaded successfully.
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {FORMAT_CONFIG.map(({ format, label, icon, colorClass, hoverClass, borderClass }) => {
                  const isGenerating = generatingFormat === format
                  const isDisabled = !!generatingFormat

                  return (
                    <button
                      key={format}
                      onClick={() => handleGenerate(format)}
                      disabled={isDisabled}
                      className={`
                        group relative flex flex-col items-center gap-3 p-6 rounded-2xl border
                        bg-slate-800 ${borderClass} ${hoverClass}
                        transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed
                        hover:scale-[1.02] active:scale-[0.98]
                      `}
                    >
                      {/* Spinner overlay */}
                      {isGenerating && (
                        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-800/80">
                          <svg className="animate-spin w-7 h-7 text-slate-300" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                          </svg>
                        </div>
                      )}

                      <span className={`${colorClass} transition-transform group-hover:scale-110`}>
                        {icon}
                      </span>
                      <div className="text-center">
                        <p className="text-sm font-semibold text-white">{label}</p>
                        <p className="text-xs text-slate-500 mt-0.5 uppercase font-mono">.{format === 'excel' ? 'xlsx' : format}</p>
                      </div>

                      {/* Download arrow */}
                      {!isGenerating && (
                        <svg className={`w-4 h-4 ${colorClass} opacity-0 group-hover:opacity-100 transition-opacity`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      )}
                    </button>
                  )
                })}
              </div>

              <p className="text-xs text-slate-600 mt-3 text-center">
                Click a format to generate and download the report immediately
              </p>
            </div>

            {/* ── Report History ── */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
                  Report History
                </h2>
                <button
                  onClick={fetchHistory}
                  className="text-xs text-teal-500 hover:text-teal-400 font-medium transition-colors flex items-center gap-1"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
              </div>

              {history.length === 0 ? (
                <div className="bg-slate-800/50 border border-slate-700 rounded-2xl flex flex-col items-center justify-center py-12 gap-3">
                  <svg className="w-10 h-10 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-slate-500 text-sm">No reports generated yet for this inspection.</p>
                </div>
              ) : (
                <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-700 bg-slate-800/80">
                        <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-28">
                          Format
                        </th>
                        <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-28">
                          Status
                        </th>
                        <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5 w-28">
                          File Size
                        </th>
                        <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5">
                          Generated At
                        </th>
                        {history.some((h) => h.generated_by_name) && (
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3.5">
                            Generated By
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60">
                      {history.map((item, idx) => {
                        const fmtConfig = FORMAT_CONFIG.find((f) => f.format === item.format)
                        return (
                          <tr key={item.report_id ?? idx} className="hover:bg-slate-700/30 transition-colors">
                            {/* Format */}
                            <td className="px-5 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase border ${fmtConfig?.badgeClass ?? 'bg-slate-700 text-slate-300 border-slate-600'}`}
                              >
                                {item.format}
                              </span>
                            </td>

                            {/* Status */}
                            <td className="px-5 py-3.5">
                              <span
                                className={`text-xs font-medium ${
                                  item.status === 'completed' || item.status === 'success'
                                    ? 'text-green-400'
                                    : item.status === 'failed'
                                    ? 'text-red-400'
                                    : 'text-yellow-400'
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>

                            {/* File size */}
                            <td className="px-5 py-3.5">
                              <span className="text-sm text-slate-400 font-mono">
                                {formatBytes(item.file_size_bytes)}
                              </span>
                            </td>

                            {/* Created at */}
                            <td className="px-5 py-3.5">
                              <span className="text-sm text-slate-300">{formatDate(item.created_at)}</span>
                            </td>

                            {/* Generated by */}
                            {history.some((h) => h.generated_by_name) && (
                              <td className="px-5 py-3.5">
                                <span className="text-sm text-slate-400">
                                  {item.generated_by_name ?? '—'}
                                </span>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default ReportPage
