import React, { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import client from '../api/client'

interface InspectionSummary {
  inspection_id: number
  inspection_date: string
  status: string
  image_count: number
  analyzed_count: number
  cracked_count: number
  max_severity_level: number
  max_severity_label: string
  avg_confidence: number
  damage_categories: string[]
}

interface ComparisonResult {
  asset_id: number
  inspection_a: InspectionSummary & { date: string }
  inspection_b: InspectionSummary & { date: string }
  comparison: {
    severity_change: number
    severity_trend: string
    crack_area_change_px: number
    new_defects: string[]
    resolved_defects: string[]
    note: string
  }
}

const SEVERITY_COLORS: Record<number, string> = {
  0: 'bg-green-100 text-green-800',
  1: 'bg-yellow-100 text-yellow-800',
  2: 'bg-orange-100 text-orange-800',
  3: 'bg-red-100 text-red-800',
  4: 'bg-red-200 text-red-900',
}

export const HistoryPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const assetId = searchParams.get('asset_id')
  const { role } = useAuth()

  const [timeline, setTimeline] = useState<InspectionSummary[]>([])
  const [comparison, setComparison] = useState<ComparisonResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // For comparison selection
  const [selectedA, setSelectedA] = useState<number | null>(null)
  const [selectedB, setSelectedB] = useState<number | null>(null)
  const [comparing, setComparing] = useState(false)

  useEffect(() => {
    if (!assetId) return
    setLoading(true)
    client
      .get(`/history/assets/${assetId}/inspections`)
      .then((r) => {
        setTimeline(r.data.inspections || [])
      })
      .catch((e) => setError(e.response?.data?.detail || 'Failed to load history'))
      .finally(() => setLoading(false))
  }, [assetId])

  const handleCompare = async () => {
    if (!selectedA || !selectedB) return
    setComparing(true)
    setError(null)
    try {
      const r = await client.get(`/history/compare?inspection_a=${selectedA}&inspection_b=${selectedB}`)
      setComparison(r.data)
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Comparison failed')
    } finally {
      setComparing(false)
    }
  }

  if (!assetId) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-5xl mx-auto px-6 py-12 text-center text-sm text-slate-500">
          <p>Please select an asset from the <Link to="/assets" className="text-indigo-600 underline">Assets page</Link> and click "View History" to compare inspections.</p>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <Link to="/assets" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">&larr; Back to Assets</Link>
          <h1 className="text-xl font-bold text-slate-900 mt-2">Inspection History — Asset #{assetId}</h1>
          <p className="text-xs text-slate-500 mt-1">Compare inspection results over time. Select two inspections to view changes.</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center text-sm text-slate-500 animate-pulse">
            Loading inspection history...
          </div>
        ) : timeline.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center text-sm text-slate-500">
            No inspections found for this asset.
          </div>
        ) : (
          <>
            {/* Timeline */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Inspection Timeline ({timeline.length} inspections)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2 pr-3 text-left">Select</th>
                      <th className="py-2 pr-3 text-left">ID</th>
                      <th className="py-2 pr-3 text-left">Date</th>
                      <th className="py-2 pr-3 text-left">Status</th>
                      <th className="py-2 pr-3 text-center">Images</th>
                      <th className="py-2 pr-3 text-center">Analyzed</th>
                      <th className="py-2 pr-3 text-center">Cracked</th>
                      <th className="py-2 pr-3 text-left">Max Severity</th>
                      <th className="py-2 pr-3 text-center">Confidence</th>
                      <th className="py-2 text-left">Categories</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeline.map((insp) => (
                      <tr key={insp.inspection_id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-2 pr-3">
                          <div className="flex space-x-2">
                            <label className="flex items-center space-x-1 cursor-pointer">
                              <input
                                type="radio"
                                name="cmp_a"
                                checked={selectedA === insp.inspection_id}
                                onChange={() => setSelectedA(insp.inspection_id)}
                                className="accent-indigo-600"
                              />
                              <span className="text-[10px] text-slate-400">A</span>
                            </label>
                            <label className="flex items-center space-x-1 cursor-pointer">
                              <input
                                type="radio"
                                name="cmp_b"
                                checked={selectedB === insp.inspection_id}
                                onChange={() => setSelectedB(insp.inspection_id)}
                                className="accent-teal-600"
                              />
                              <span className="text-[10px] text-slate-400">B</span>
                            </label>
                          </div>
                        </td>
                        <td className="py-2 pr-3 font-mono font-semibold">
                          <Link to={`/inspections/${insp.inspection_id}`} className="text-indigo-600 hover:underline">#{insp.inspection_id}</Link>
                        </td>
                        <td className="py-2 pr-3 text-slate-700">{insp.inspection_date}</td>
                        <td className="py-2 pr-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            insp.status === 'completed' ? 'bg-emerald-100 text-emerald-700'
                            : insp.status === 'reviewed' ? 'bg-purple-100 text-purple-700'
                            : 'bg-blue-100 text-blue-700'
                          }`}>{insp.status}</span>
                        </td>
                        <td className="py-2 pr-3 text-center text-slate-700">{insp.image_count}</td>
                        <td className="py-2 pr-3 text-center text-slate-700">{insp.analyzed_count}</td>
                        <td className="py-2 pr-3 text-center text-slate-700">{insp.cracked_count}</td>
                        <td className="py-2 pr-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${SEVERITY_COLORS[insp.max_severity_level] || 'bg-slate-100 text-slate-600'}`}>
                            {insp.max_severity_label}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-center font-mono text-slate-700">{(insp.avg_confidence * 100).toFixed(1)}%</td>
                        <td className="py-2 text-slate-600">{insp.damage_categories?.join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex items-center space-x-3">
                <button
                  onClick={handleCompare}
                  disabled={!selectedA || !selectedB || selectedA === selectedB || comparing}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  {comparing ? 'Comparing...' : '📊 Compare Selected Inspections'}
                </button>
                {selectedA && selectedB && selectedA === selectedB && (
                  <span className="text-[10px] text-rose-500">Select two different inspections.</span>
                )}
              </div>
            </div>

            {/* Comparison Result */}
            {comparison && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-sm font-bold text-slate-900 mb-4">
                  Comparison: Inspection #{comparison.inspection_a.inspection_id} vs #{comparison.inspection_b.inspection_id}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  {/* Inspection A */}
                  <div className="bg-indigo-50 rounded-lg p-4">
                    <div className="text-[10px] font-bold text-indigo-600 uppercase mb-2">Inspection A (Earlier)</div>
                    <div className="text-xs space-y-1 text-slate-700">
                      <div>Date: <span className="font-semibold">{comparison.inspection_a.date}</span></div>
                      <div>Cracked: <span className="font-semibold">{comparison.inspection_a.cracked_count}/{comparison.inspection_a.analyzed_count}</span></div>
                      <div>Severity: <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${SEVERITY_COLORS[comparison.inspection_a.max_severity_level]}`}>{comparison.inspection_a.max_severity_label}</span></div>
                      <div>Confidence: <span className="font-mono font-semibold">{(comparison.inspection_a.avg_confidence * 100).toFixed(1)}%</span></div>
                    </div>
                  </div>

                  {/* Trend */}
                  <div className="bg-slate-50 rounded-lg p-4 flex flex-col items-center justify-center">
                    <div className={`text-2xl mb-1 ${
                      comparison.comparison.severity_trend === 'worsening' ? 'text-red-600'
                      : comparison.comparison.severity_trend === 'improving' ? 'text-green-600'
                      : 'text-slate-500'
                    }`}>
                      {comparison.comparison.severity_trend === 'worsening' ? '📈' : comparison.comparison.severity_trend === 'improving' ? '📉' : '➡️'}
                    </div>
                    <div className={`text-xs font-bold uppercase ${
                      comparison.comparison.severity_trend === 'worsening' ? 'text-red-600'
                      : comparison.comparison.severity_trend === 'improving' ? 'text-green-600'
                      : 'text-slate-600'
                    }`}>
                      {comparison.comparison.severity_trend}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">
                      Severity {comparison.comparison.severity_change > 0 ? '+' : ''}{comparison.comparison.severity_change} level(s)
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Crack area {comparison.comparison.crack_area_change_px > 0 ? '+' : ''}{comparison.comparison.crack_area_change_px.toLocaleString()} px
                    </div>
                  </div>

                  {/* Inspection B */}
                  <div className="bg-teal-50 rounded-lg p-4">
                    <div className="text-[10px] font-bold text-teal-600 uppercase mb-2">Inspection B (Later)</div>
                    <div className="text-xs space-y-1 text-slate-700">
                      <div>Date: <span className="font-semibold">{comparison.inspection_b.date}</span></div>
                      <div>Cracked: <span className="font-semibold">{comparison.inspection_b.cracked_count}/{comparison.inspection_b.analyzed_count}</span></div>
                      <div>Severity: <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${SEVERITY_COLORS[comparison.inspection_b.max_severity_level]}`}>{comparison.inspection_b.max_severity_label}</span></div>
                      <div>Confidence: <span className="font-mono font-semibold">{(comparison.inspection_b.avg_confidence * 100).toFixed(1)}%</span></div>
                    </div>
                  </div>
                </div>

                {/* New / Resolved defects */}
                {(comparison.comparison.new_defects.length > 0 || comparison.comparison.resolved_defects.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    {comparison.comparison.new_defects.length > 0 && (
                      <div className="bg-rose-50 rounded-lg p-3">
                        <div className="text-[10px] font-bold text-rose-700 uppercase mb-1">New Defects Detected</div>
                        <div className="flex flex-wrap gap-1">
                          {comparison.comparison.new_defects.map((d) => (
                            <span key={d} className="px-2 py-0.5 bg-rose-100 text-rose-700 rounded text-[10px] font-medium">{d}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {comparison.comparison.resolved_defects.length > 0 && (
                      <div className="bg-green-50 rounded-lg p-3">
                        <div className="text-[10px] font-bold text-green-700 uppercase mb-1">Resolved Defects</div>
                        <div className="flex flex-wrap gap-1">
                          {comparison.comparison.resolved_defects.map((d) => (
                            <span key={d} className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-[10px] font-medium">{d}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="text-[10px] text-slate-500 italic bg-amber-50 p-2 rounded border border-amber-100">
                  ⚠️ {comparison.comparison.note}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default HistoryPage
