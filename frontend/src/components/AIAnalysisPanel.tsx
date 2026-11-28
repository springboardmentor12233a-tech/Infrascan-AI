import React, { useCallback, useEffect, useRef, useState } from 'react'
import client from '../api/client'

interface AnalysisResult {
  prediction_id: number
  status: string
  has_crack: boolean
  overall_confidence: number
  damage_categories: string[]
  damage_category_scores: Record<string, number>
  bounding_boxes: Array<{ x1: number; y1: number; x2: number; y2: number; confidence: number; category: string }>
  crack_pixel_count: number
  total_pixel_count: number
  crack_coverage_ratio: number
  inference_time_ms: number
  error_message?: string
  has_mask: boolean
  has_overlay: boolean
  has_xai: boolean
  measurements?: {
    crack_length_px: number
    crack_width_px: number
    crack_area_px: number
    crack_orientation_deg?: number
    crack_density: number
    branching_count: number
    crack_length_mm?: number
    crack_width_mm?: number
    measurement_notes: string
  }
  severity?: {
    severity_level: number
    severity_label: string
    severity_score: number
    maintenance_priority: string
    severity_explanation: string
    is_reviewed: boolean
    engineer_severity_override?: number
    engineer_notes?: string
  }
}

interface Props {
  imageId: number
  onAnalysisComplete?: (result: AnalysisResult) => void
}

const severityColors = ['bg-green-500', 'bg-teal-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-600']
const severityTextColors = ['text-green-400', 'text-teal-400', 'text-yellow-400', 'text-orange-400', 'text-red-400']
const priorityBadge: Record<string, string> = {
  routine_monitoring: 'bg-green-900 text-green-300',
  low_priority: 'bg-teal-900 text-teal-300',
  medium_priority: 'bg-yellow-900 text-yellow-300',
  high_priority: 'bg-orange-900 text-orange-300',
  urgent_engineering_review: 'bg-red-900 text-red-300',
}

type ViewMode = 'overlay' | 'mask' | 'xai'

export const AIAnalysisPanel: React.FC<Props> = ({ imageId, onAnalysisComplete }) => {
  const [loading, setLoading] = useState(false)
  const [polling, setPolling] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('overlay')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchResult = useCallback(async () => {
    try {
      const res = await client.get(`/analysis/images/${imageId}/results`)
      const data: AnalysisResult = res.data
      setResult(data)
      if (data.status === 'completed' || data.status === 'failed') {
        setPolling(false)
        if (pollRef.current) clearInterval(pollRef.current)
        if (data.status === 'completed' && onAnalysisComplete) onAnalysisComplete(data)
        // Load visualization
        loadVisualization(data, 'overlay')
      }
      return data
    } catch {
      return null
    }
  }, [imageId, onAnalysisComplete])

  const loadVisualization = async (data: AnalysisResult, mode: ViewMode) => {
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    const endpoint =
      mode === 'overlay' ? `/analysis/images/${imageId}/overlay`
      : mode === 'mask' ? `/analysis/images/${imageId}/mask`
      : `/analysis/images/${imageId}/xai`

    const hasFile = mode === 'overlay' ? data.has_overlay : mode === 'mask' ? data.has_mask : data.has_xai
    if (!hasFile) { setImageUrl(null); return }

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`http://localhost:8000${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const blob = await response.blob()
        setImageUrl(URL.createObjectURL(blob))
      }
    } catch {}
  }

  useEffect(() => {
    // Check if already analyzed
    fetchResult()
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [fetchResult])

  const handleAnalyze = async () => {
    setLoading(true)
    setError(null)
    setResult(null)
    setImageUrl(null)
    try {
      await client.post(`/analysis/images/${imageId}/analyze?conf_threshold=0.25`)
      setPolling(true)
      pollRef.current = setInterval(async () => {
        const data = await fetchResult()
        if (data && (data.status === 'completed' || data.status === 'failed')) {
          if (pollRef.current) clearInterval(pollRef.current)
          setPolling(false)
        }
      }, 2000)
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Failed to start analysis')
      setLoading(false)
    } finally {
      setLoading(false)
    }
  }

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode)
    if (result && result.status === 'completed') {
      loadVisualization(result, mode)
    }
  }

  const isRunning = result?.status === 'running' || result?.status === 'pending' || polling
  const isDone = result?.status === 'completed'
  const isFailed = result?.status === 'failed'

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 bg-slate-700/50 border-b border-slate-600">
        <div className="flex items-center gap-2">
          <span className="text-lg">🤖</span>
          <span className="font-semibold text-white">AI Crack Analysis</span>
          {isDone && (
            <span className="ml-2 px-2 py-0.5 bg-green-900 text-green-400 text-xs rounded-full">Complete</span>
          )}
          {isFailed && (
            <span className="ml-2 px-2 py-0.5 bg-red-900 text-red-400 text-xs rounded-full">Failed</span>
          )}
          {isRunning && (
            <span className="ml-2 px-2 py-0.5 bg-blue-900 text-blue-400 text-xs rounded-full animate-pulse">Running…</span>
          )}
        </div>
        <button
          onClick={handleAnalyze}
          disabled={isRunning || loading}
          className="px-4 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:bg-slate-600 disabled:text-slate-400 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
        >
          {isRunning ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Analyzing…
            </>
          ) : (
            <>▶ {isDone ? 'Re-analyze' : 'Analyze'}</>
          )}
        </button>
      </div>

      {error && (
        <div className="mx-5 mt-4 p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">{error}</div>
      )}

      {/* Not yet analyzed */}
      {!result && !isRunning && !error && (
        <div className="p-8 text-center text-slate-400">
          <div className="text-4xl mb-3">🔍</div>
          <p className="text-sm">Click <strong className="text-teal-400">Analyze</strong> to run AI crack detection on this image.</p>
          <p className="text-xs mt-1 text-slate-500">Uses YOLOv8 segmentation (confidence threshold: 0.25)</p>
        </div>
      )}

      {/* Loading skeleton */}
      {isRunning && !result && (
        <div className="p-6 space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-4 bg-slate-700 rounded animate-pulse" style={{ width: `${80 - i * 10}%` }} />
          ))}
        </div>
      )}

      {/* Results */}
      {isDone && result && (
        <div className="p-5 space-y-5">
          {/* Crack detected banner */}
          <div className={`flex items-center gap-3 p-3 rounded-lg ${result.has_crack ? 'bg-red-900/30 border border-red-700' : 'bg-green-900/30 border border-green-700'}`}>
            <span className="text-2xl">{result.has_crack ? '⚠️' : '✅'}</span>
            <div>
              <p className="font-semibold text-white text-sm">
                {result.has_crack ? 'Cracks / Damage Detected' : 'No Cracks Detected'}
              </p>
              <p className="text-xs text-slate-400">
                Confidence: {(result.overall_confidence * 100).toFixed(1)}% &bull;
                Coverage: {(result.crack_coverage_ratio * 100).toFixed(2)}% &bull;
                Time: {result.inference_time_ms}ms
              </p>
            </div>
          </div>

          {/* Severity badge */}
          {result.severity && (
            <div className="bg-slate-700/50 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium uppercase tracking-wide">Severity Assessment</span>
                {result.severity.is_reviewed && (
                  <span className="text-xs text-teal-400">✓ Engineer Reviewed</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg ${severityColors[result.severity.severity_level]}`}>
                  {result.severity.severity_level}
                </div>
                <div>
                  <p className={`font-semibold ${severityTextColors[result.severity.severity_level]}`}>
                    {result.severity.severity_label}
                  </p>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${priorityBadge[result.severity.maintenance_priority] || 'bg-slate-700 text-slate-300'}`}>
                    {result.severity.maintenance_priority.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                  </span>
                </div>
              </div>
              {/* Severity bar */}
              <div className="relative h-2 bg-slate-600 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${severityColors[result.severity.severity_level]}`}
                  style={{ width: `${(result.severity.severity_level / 4) * 100}%` }}
                />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{result.severity.severity_explanation.slice(0, 200)}…</p>
            </div>
          )}

          {/* Damage categories */}
          {result.damage_categories.length > 0 && (
            <div>
              <h4 className="text-xs text-slate-400 uppercase tracking-wide mb-2">Detected Damage Types</h4>
              <div className="space-y-2">
                {result.damage_categories.map(cat => {
                  const score = result.damage_category_scores[cat] || 0
                  return (
                    <div key={cat} className="flex items-center gap-2">
                      <span className="text-sm text-slate-300 w-36 flex-shrink-0 capitalize">
                        {cat.replace(/_/g, ' ')}
                      </span>
                      <div className="flex-1 h-2 bg-slate-600 rounded-full overflow-hidden">
                        <div className="h-full bg-teal-500 rounded-full" style={{ width: `${score * 100}%` }} />
                      </div>
                      <span className="text-xs text-slate-400 w-10 text-right">{(score * 100).toFixed(0)}%</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Crack Geometry */}
          {result.measurements && (
            <div>
              <h4 className="text-xs text-slate-400 uppercase tracking-wide mb-2">Crack Geometry</h4>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Length', value: `${result.measurements.crack_length_px.toFixed(0)} px` + (result.measurements.crack_length_mm ? ` / ${result.measurements.crack_length_mm} mm` : '') },
                  { label: 'Width', value: `${result.measurements.crack_width_px.toFixed(1)} px` + (result.measurements.crack_width_mm ? ` / ${result.measurements.crack_width_mm} mm` : '') },
                  { label: 'Area', value: `${result.measurements.crack_area_px.toLocaleString()} px²` },
                  { label: 'Density', value: `${(result.measurements.crack_density * 100).toFixed(2)}%` },
                  { label: 'Orientation', value: result.measurements.crack_orientation_deg != null ? `${result.measurements.crack_orientation_deg}°` : 'N/A' },
                  { label: 'Branches', value: String(result.measurements.branching_count) },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-slate-700/50 rounded-lg p-2">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="text-sm font-semibold text-white">{value}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-2">{result.measurements.measurement_notes}</p>
            </div>
          )}

          {/* Visualization viewer */}
          {(result.has_overlay || result.has_mask || result.has_xai) && (
            <div>
              <div className="flex gap-2 mb-3">
                {(['overlay', 'mask', 'xai'] as ViewMode[]).map(mode => (
                  <button
                    key={mode}
                    onClick={() => handleViewModeChange(mode)}
                    disabled={
                      (mode === 'overlay' && !result.has_overlay) ||
                      (mode === 'mask' && !result.has_mask) ||
                      (mode === 'xai' && !result.has_xai)
                    }
                    className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                      viewMode === mode
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    } disabled:opacity-40`}
                  >
                    {mode === 'overlay' ? '🔴 Overlay' : mode === 'mask' ? '🎭 Mask' : '🧠 XAI View'}
                  </button>
                ))}
              </div>
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={`${viewMode} visualization`}
                  className="w-full rounded-lg border border-slate-600"
                />
              ) : (
                <div className="h-32 bg-slate-700/50 rounded-lg flex items-center justify-center text-slate-400 text-sm">
                  Loading visualization…
                </div>
              )}
            </div>
          )}

          {/* Disclaimer */}
          <p className="text-xs text-slate-500 italic leading-relaxed border-t border-slate-700 pt-3">
            ⚠ AI-generated analysis only. Cannot determine structural safety.
            Critical findings require a qualified civil engineer's review.
          </p>
        </div>
      )}

      {isFailed && (
        <div className="p-5">
          <div className="p-4 bg-red-900/20 border border-red-700 rounded-lg">
            <p className="text-red-400 text-sm font-medium">Analysis Failed</p>
            <p className="text-red-300 text-xs mt-1">{result?.error_message || 'Unknown error. Check backend logs.'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
