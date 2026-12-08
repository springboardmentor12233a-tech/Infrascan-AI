import React, { useState } from 'react'
import { Download, FileJson2, FileSpreadsheet, FileText, Table2 } from 'lucide-react'
import client from '../api/client'

interface Props {
  inspectionId: number
}

const FORMATS = [
  { key: 'pdf', label: 'PDF Report', icon: FileText, color: 'bg-red-700 hover:bg-red-600' },
  { key: 'csv', label: 'CSV Export', icon: Table2, color: 'bg-green-700 hover:bg-green-600' },
  { key: 'excel', label: 'Excel Export', icon: FileSpreadsheet, color: 'bg-blue-700 hover:bg-blue-600' },
  { key: 'json', label: 'JSON Data', icon: FileJson2, color: 'bg-teal-700 hover:bg-teal-600' },
]

const MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  csv: 'text/csv',
  excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  json: 'application/json',
}

const EXT: Record<string, string> = {
  pdf: 'pdf', csv: 'csv', excel: 'xlsx', json: 'json',
}

export const ReportButton: React.FC<Props> = ({ inspectionId }) => {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleDownload = async (format: string) => {
    setLoading(format)
    setError(null)
    setOpen(false)
    try {
      const res = await client.get(
        `/reports/inspections/${inspectionId}/generate?report_format=${format}`,
        { responseType: 'blob' }
      )
      const url = URL.createObjectURL(new Blob([res.data], { type: MIME_TYPES[format] }))
      const a = document.createElement('a')
      a.href = url
      a.download = `InfraScan_Inspection_${inspectionId}.${EXT[format]}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (e: any) {
      setError(e.response?.data?.detail || `Failed to generate ${format.toUpperCase()} report`)
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        disabled={!!loading}
        className="flex items-center gap-2 px-4 py-2 bg-indigo-700 hover:bg-indigo-600 disabled:bg-slate-600 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {loading ? (
          <>
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Generating {loading.toUpperCase()}…
          </>
        ) : (
          <><Download size={16} aria-hidden="true"/> Export report</>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-52 bg-slate-800 border border-slate-600 rounded-xl shadow-2xl z-20 overflow-hidden">
          {FORMATS.map(f => (
            <button
              key={f.key}
              onClick={() => handleDownload(f.key)}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <f.icon size={16} aria-hidden="true" />
              {f.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="absolute right-0 mt-2 w-72 p-3 bg-red-900/80 border border-red-700 rounded-lg text-red-300 text-xs z-20">
          {error}
        </div>
      )}
    </div>
  )
}
