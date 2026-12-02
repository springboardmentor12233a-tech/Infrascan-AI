import DamageAnalytics from './DamageAnalytics'
import { useEffect, useState } from 'react'

type DashboardProps = {
  onNewInspection: () => void
  onOpenAssets: () => void
  onOpenResults: () => void
}

function BridgeArt() {
  return (
    <svg className="infra-bridge-art" viewBox="0 0 520 150" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="4" opacity=".65">
        <path d="M8 115H510M35 115L85 20L135 115M85 20V115M135 115L185 55L235 115" />
        <path d="M185 55V115M235 115L285 35L335 115M285 35V115M335 115L385 75L435 115M385 75V115" />
        <path d="M35 115Q185 5 335 115T510 115" strokeWidth="2" />
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            d={`M${45 + i * 26} ${115 - Math.sin((i / 17) * Math.PI) * 42}V115`}
            strokeWidth="1.5"
          />
        ))}
      </g>
    </svg>
  )
}

function LineIcon({
  type,
}: {
  type: 'assets' | 'camera' | 'shield' | 'chart' | 'home' | 'results'
}) {
  const paths: Record<typeof type, string> = {
    assets: 'M12 3 2.5 8 12 13 21.5 8 12 3ZM2.5 12 12 17l9.5-5M2.5 16 12 21l9.5-5',
    camera: 'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm8 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    shield: 'M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3Zm-4 9 3 3 5-6',
    chart: 'M4 20V12h4v8H4Zm6 0V7h4v13h-4Zm6 0V3h4v17h-4Z',
    home: 'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
    results: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  }

  return (
    <svg viewBox="0 0 24 24" className="infra-line-icon" aria-hidden="true">
      <path d={paths[type]} />
    </svg>
  )
}

// Historical Inspection Comparison

type HistoryAsset = {
  id: number
  name: string
  type: string
  location: string
}

type InspectionHistoryItem = {
  id: number
  image_name: string
  prediction: string
  confidence: number
  created_at: string | null
}
function HistoricalComparison() {
  const [assets, setAssets] = useState<HistoryAsset[]>([])
  const [assetId, setAssetId] = useState('')
  const [history, setHistory] = useState<InspectionHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

const API_URL = 'http://127.0.0.1:8001'

  useEffect(() => {
    async function loadAssets() {
      try {
        const token = localStorage.getItem('infrascan_token')

        if (!token) {
          throw new Error('Please log in again.')
        }

        const response = await fetch(`${API_URL}/assets`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          throw new Error('Could not load assets.')
        }

        const data: HistoryAsset[] = await response.json()

        setAssets(data)

        if (data.length > 0) {
          setAssetId(String(data[0].id))
        } else {
          setMessage('No infrastructure assets found.')
          setLoading(false)
        }
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : 'Unable to load assets.'
        )
        setLoading(false)
      }
    }

    void loadAssets()
  }, [])

  useEffect(() => {
    if (!assetId) return

    async function loadHistory() {
      setLoading(true)
      setMessage('')
      setHistory([])

      try {
        const token = localStorage.getItem('infrascan_token')

        if (!token) {
          throw new Error('Please log in again.')
        }

        const response = await fetch(
          `${API_URL}/assets/${assetId}/history`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.detail || 'Could not load inspection history.'
          )
        }

        setHistory(data.history || [])

        if (!data.history?.length) {
          setMessage('No inspection history available for this asset.')
        }
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : 'Unable to load history.'
        )
      } finally {
        setLoading(false)
      }
    }

    void loadHistory()
  }, [assetId])

  const chartPoints = history
    .map((item, index) => {
      const x =
        history.length === 1
          ? 200
          : 35 + (index * 330) / (history.length - 1)

      const y =
        145 - Math.min(100, Math.max(0, item.confidence)) * 1.2

      return `${x},${y}`
    })
    .join(' ')

  return (
    <section className="history-panel">
      <div className="history-heading">
        <div>
          <h2>Historical Inspection Comparison</h2>
          <p>
            Compare previous AI inspection results for an infrastructure asset.
          </p>
        </div>

        <select
          value={assetId}
          onChange={(event) => setAssetId(event.target.value)}
          aria-label="Select infrastructure asset"
          disabled={assets.length === 0}
        >
          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p>Loading inspection history...</p>
      ) : message ? (
        <p className="history-message">{message}</p>
      ) : (
        <>
          <div className="history-summary">
            <strong>{history.length}</strong>
            <span>Recorded inspections</span>
          </div>

          {history.length > 1 && (
            <div className="history-chart">
              <h3>Confidence Trend</h3>

              <svg
                viewBox="0 0 400 170"
                role="img"
                aria-label="Inspection confidence trend chart"
              >
                <line x1="35" y1="25" x2="35" y2="145" />
                <line x1="35" y1="145" x2="365" y2="145" />

                <polyline points={chartPoints} />

                {history.map((item, index) => {
                  const x = 35 + (index * 330) / (history.length - 1)
                  const y =
                    145 - Math.min(100, Math.max(0, item.confidence)) * 1.2

                  return (
                    <circle
                   key={item.id}
                      cx={x}
                      cy={y}
                      r="5"
                    >
                      <title>{item.confidence}% confidence</title>
                    </circle>
                  )
                })}
              </svg>

              <p>Confidence (%) across recorded inspections</p>
            </div>
          )}

          <div className="history-list">
            {history.map((item) => (
             <article key={item.id}>
                <div>
                  <strong>{item.image_name}</strong>
                  <p>
          {item.created_at
  ? new Date(item.created_at).toLocaleString()
  : 'Date unavailable'}
                  </p>
                </div>

                <div>
                  <strong>{item.prediction}</strong>
                  <p>{item.confidence}% confidence</p>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}


type DashboardInspection = {
  id: number
  prediction: string
  confidence: number
  image_name: string
  created_at: string | null
}

type DashboardStats = {
  totalAssets: number
  totalInspections: number
  damagesDetected: number
  averageConfidence: number
}




type MaintenanceRecord = {
  image: string
  severity: string
  maintenance_priority: string
  crack_coverage_percent: string
  recommended_action: string
  recommended_response: string
}

type MaintenanceResponse = {
  total_records: number
  priority_filter: string | null
  priorities: MaintenanceRecord[]
}
function MaintenancePrioritization() {
  const [records, setRecords] = useState<MaintenanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadPriorities() {
      try {
        const token = localStorage.getItem('infrascan_token')

        if (!token) {
          throw new Error('Please log in again.')
        }

        const response = await fetch(
'http://127.0.0.1:8001/maintenance-priorities',          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!response.ok) {
          throw new Error('Could not load maintenance priorities.')
        }

        const data: MaintenanceResponse = await response.json()
        setRecords(data.priorities)
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load priorities.'
        )
      } finally {
        setLoading(false)
      }
    }

    void loadPriorities()
  }, [])

  const critical = records.filter(
    (item) => item.maintenance_priority === 'Critical'
  ).length

  const moderate = records.filter(
    (item) => item.maintenance_priority === 'Moderate'
  ).length

  const routine = records.filter(
    (item) => item.maintenance_priority === 'Routine'
  ).length

  const pending = records.filter(
    (item) => item.maintenance_priority === 'Pending assessment'
  ).length

  return (
    <section className="history-panel">
      <div className="history-heading">
        <div>
          <h2>Maintenance Prioritization</h2>
          <p>Recommended maintenance actions based on crack severity.</p>
        </div>
      </div>

      {loading ? (
        <p>Loading maintenance priorities...</p>
      ) : error ? (
        <p className="history-message">{error}</p>
      ) : (
        <>
          <div className="history-summary">
            <strong>{records.length}</strong>
            <span>Total inspection records</span>
          </div>

          <div className="history-list">
            <article>
              <div>
                <strong>Pending Assessment</strong>
                <p>Qualified engineering inspection required</p>
              </div>
              <strong>{pending}</strong>
            </article>

            <article>
              <div>
                <strong>Critical</strong>
                <p>Urgent engineering inspection</p>
              </div>
              <strong>{critical}</strong>
            </article>

            <article>
              <div>
                <strong>Moderate</strong>
                <p>Schedule maintenance inspection</p>
              </div>
              <strong>{moderate}</strong>
            </article>

            <article>
              <div>
                <strong>Routine</strong>
                <p>Continue routine monitoring</p>
              </div>
              <strong>{routine}</strong>
            </article>
          </div>

          <p className="history-message">
            Priorities are experimental and based on dataset-relative crack
            coverage, not certified structural safety ratings. Records
            pending assessment require review by a qualified engineer.
          </p>
        </>
      )}
    </section>
  )
}
// Main Dashboard

export default function Dashboard({
  onNewInspection,
  onOpenAssets,
  onOpenResults,
}: DashboardProps) {
  const [stats, setStats] = useState<DashboardStats>({
    totalAssets: 0,
    totalInspections: 0,
    damagesDetected: 0,
    averageConfidence: 0,
  })

  const [statsLoading, setStatsLoading] = useState(true)
  const [statsError, setStatsError] = useState('')
  const [latestInspection, setLatestInspection] =
  useState<DashboardInspection | null>(null)

const [recentInspections, setRecentInspections] =
  useState<DashboardInspection[]>([])

  useEffect(() => {
    async function loadDashboardStats() {
      try {
        const token = localStorage.getItem('infrascan_token')

        if (!token) {
          throw new Error('Please log in again.')
        }

        const headers = {
          Authorization: `Bearer ${token}`,
        }

        const [assetsResponse, resultsResponse] = await Promise.all([
fetch('http://127.0.0.1:8001/assets', { headers }),
fetch('http://127.0.0.1:8001/assessment-results', { headers }),
        ])

        if (!assetsResponse.ok || !resultsResponse.ok) {
          throw new Error('Could not load dashboard data.')
        }

        const assets = await assetsResponse.json()
        const inspections: DashboardInspection[] =
          await resultsResponse.json()
          const sortedInspections = [...inspections].sort(
  (a, b) =>
    new Date(b.created_at || 0).getTime() -
    new Date(a.created_at || 0).getTime()
)

setLatestInspection(sortedInspections[0] || null)
setRecentInspections(sortedInspections.slice(0, 5))

       const damaged = inspections.filter((item) =>
  ['D_CD', 'P_CP', 'W_CW'].includes(
    item.prediction.trim().toUpperCase()
  )
)

        const average =
          inspections.length > 0
            ? inspections.reduce(
                (sum, item) => sum + item.confidence,
                0
              ) / inspections.length
            : 0

        setStats({
          totalAssets: assets.length,
          totalInspections: inspections.length,
          damagesDetected: damaged.length,
          averageConfidence: average,
        })
      } catch (error) {
        setStatsError(
          error instanceof Error
            ? error.message
            : 'Unable to load dashboard data.'
        )
      } finally {
        setStatsLoading(false)
      }
    }

    void loadDashboardStats()
  }, [])
  return (
    <div className="infra-dashboard">
      <header className="infra-topbar">
        <div className="infra-brand">
          <span className="infra-brand-bridge">⌁</span>
          <strong>InfraScan</strong>
          <i />
          <span>AI-Powered Infrastructure Inspection</span>
        </div>

        <div className="infra-profile">
          <span className="infra-bell">♧</span>
         <span className="infra-avatar">
  {localStorage.getItem('infrascan_name')?.charAt(0).toUpperCase() || 'U'}
</span>

<strong>
  {localStorage.getItem('infrascan_name') || 'User'}
</strong>
          <span>⌄</span>
        </div>
      </header>

      <aside className="infra-sidebar">
        <nav>
          <button className="infra-nav active">
            <LineIcon type="home" /> Dashboard
          </button>

          <button className="infra-nav" onClick={onOpenAssets}>
            <LineIcon type="assets" /> Assets
          </button>

          <button className="infra-nav" onClick={onNewInspection}>
            <LineIcon type="camera" /> New Inspection
          </button>

          <button className="infra-nav" onClick={onOpenResults}>
            <LineIcon type="chart" /> Results
          </button>
        </nav>

        <div className="infra-sidebar-bridge">
          <BridgeArt />
        </div>

        <button
          className="infra-logout"
          onClick={() => window.location.reload()}
        >
          ↪ <span>Logout</span>
        </button>
      </aside>

      <main className="infra-main">
        <section className="infra-welcome">
          <div>
            <h1>
              Welcome to <span>InfraScan</span> 👋
            </h1>
            <p>
              Monitor infrastructure, upload images, and review AI-assisted
              damage assessments.
            </p>
          </div>

          <BridgeArt />
        </section>

        <section className="infra-metrics">
          <article className="infra-metric blue">
            <span className="infra-icon-box">
              <LineIcon type="assets" />
            </span>
            <div>
              <p>Total Assets</p>
              <strong>
  {statsLoading ? '...' : statsError ? '—' : stats.totalAssets}
</strong>
            </div>
          </article>

          <article className="infra-metric green">
            <span className="infra-icon-box">
              <LineIcon type="camera" />
            </span>
            <div>
              <p>Inspections</p>
              <strong> {statsLoading ? '...' : statsError ? '—' : stats.totalInspections}</strong>
            </div>
          </article>

          <article className="infra-metric gold">
            <span className="infra-icon-box">
              <LineIcon type="shield" />
            </span>
            <div>
              <p>Damages Detected</p>
              <strong> {statsLoading ? '...' : statsError ? '—' : stats.damagesDetected}</strong>
            </div>
          </article>

          <article className="infra-metric purple">
            <span className="infra-icon-box">
              <LineIcon type="chart" />
            </span>
            <div>
              <p>Avg. Confidence</p>
              <strong>  {statsLoading
    ? '...'
    : statsError
      ? '—'
      : `${stats.averageConfidence.toFixed(1)}%`}</strong>
            </div>
          </article>
        </section>

        {/* Historical comparison section */}
<HistoricalComparison />
<DamageAnalytics />

{/* Maintenance prioritization section */}
<MaintenancePrioritization />

<section className="recent-inspections">
  <div className="recent-inspections-header">
    <div>
      <h2>Recent Inspections</h2>
      <p>Latest recorded infrastructure assessments</p>
    </div>

    <button onClick={onOpenResults}>
      View All Results →
    </button>
  </div>

  {statsLoading ? (
    <p>Loading recent inspections...</p>
  ) : statsError ? (
    <p>{statsError}</p>
  ) : recentInspections.length === 0 ? (
    <p>No inspection records available yet.</p>
  ) : (
    <div className="recent-inspections-list">
      {recentInspections.map((item) => (
        <article key={item.id}>
          <div className="recent-inspection-image">
            <LineIcon type="camera" />
          </div>

          <div className="recent-inspection-details">
            <strong>{item.image_name}</strong>
            <span>
              {item.created_at
                ? new Date(item.created_at).toLocaleString()
                : 'Date unavailable'}
            </span>
          </div>

          <div className="recent-inspection-result">
            <strong>{item.prediction.replaceAll('_', ' ')}</strong>
            <span>{item.confidence}% confidence</span>
          </div>
        </article>
      ))}
    </div>
  )}
</section>

<section className="infra-panels">
          <article className="infra-panel">
            <span className="infra-icon-box blue">
              <LineIcon type="assets" />
            </span>

            <div className="infra-panel-copy">
              <h2>Infrastructure Assets</h2>
              <p>Manage bridges, roads, buildings, and other assets.</p>
              <button onClick={onOpenAssets}>
                Manage Assets <span>→</span>
              </button>
            </div>

            <div className="infra-panel-art">
              <BridgeArt />
            </div>
          </article>

          <article className="infra-panel">
            <span className="infra-icon-box green">
              <LineIcon type="camera" />
            </span>

            <div className="infra-panel-copy">
              <h2>New Inspection</h2>
              <p>Upload an infrastructure image for crack analysis.</p>
              <button onClick={onNewInspection}>
                Upload Image <span>→</span>
              </button>
            </div>

            <div className="infra-upload-art">
              <span>▧</span>
              <b>+</b>
            </div>
          </article>

          <article className="infra-panel">
            <span className="infra-icon-box purple">
              <LineIcon type="chart" />
            </span>

            <div className="infra-panel-copy">
              <h2>Assessment Results</h2>
              <p>Review prediction labels and confidence scores.</p>
              <button onClick={onOpenResults}>
                View Results <span>→</span>
              </button>
            </div>

       <div className="infra-result-art">
  {latestInspection ? (
    <b>
      {latestInspection.prediction.replaceAll('_', ' ')}
      <br />
      {latestInspection.confidence}% confidence
    </b>
  ) : (
    <b>No inspection results yet</b>
  )}
</div>
          </article>

          <article className="infra-panel infra-status">
            <span className="infra-icon-box purple">ⓘ</span>

            <div className="infra-panel-copy">
              <h2>Project Status</h2>
              <p>
                InfraScan prototype with authentication, asset storage,
                inspection history, and AI assessment features.
              </p>
            </div>

            <div className="infra-status-art">⚙</div>
          </article>
        </section>
      </main>
    </div>
  )
}
