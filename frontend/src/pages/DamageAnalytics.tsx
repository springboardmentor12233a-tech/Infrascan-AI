
import { useEffect, useState } from 'react'

const API_URL = 'http://127.0.0.1:8001'

type Assessment = {
  id: number
  prediction: string
  confidence: number
  created_at: string | null
}

type MaintenanceRecord = {
  severity: string
  maintenance_priority: string
}

function DamageAnalytics() {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadAnalytics() {
      try {
        const token = localStorage.getItem('infrascan_token')
        if (!token) throw new Error('Please log in again.')

        const headers = { Authorization: `Bearer ${token}` }

        const [assessmentResponse, maintenanceResponse] =
          await Promise.all([
            fetch(`${API_URL}/assessment-results`, { headers }),
            fetch(`${API_URL}/maintenance-priorities`, { headers }),
          ])

        if (!assessmentResponse.ok || !maintenanceResponse.ok) {
          throw new Error('Could not load analytics data.')
        }

        const assessmentData = await assessmentResponse.json()
        const maintenanceData = await maintenanceResponse.json()

        setAssessments(Array.isArray(assessmentData) ? assessmentData : [])
        setMaintenance(
          Array.isArray(maintenanceData.priorities)
            ? maintenanceData.priorities
            : []
        )
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Loading failed.')
      } finally {
        setLoading(false)
      }
    }

    void loadAnalytics()
  }, [])

  const countBy = (items: string[]) =>
    items.reduce<Record<string, number>>((result, item) => {
      result[item] = (result[item] || 0) + 1
      return result
    }, {})

  const damageCounts = countBy(assessments.map(item => item.prediction))

  // Count cracked predictions only, excluding uncracked classes.
  const damageRecords = assessments.filter(item =>
    ['D_CD', 'P_CP', 'W_CW', 'CD'].includes(
      item.prediction.trim().toUpperCase()
    )
  ).length

  const severityCounts = countBy(maintenance.map(item => item.severity))
  
  const total = (data: Record<string, number>) =>
    Object.values(data).reduce((sum, value) => sum + value, 0)

  const chart = (
    title: string,
    subtitle: string,
    data: Record<string, number>,
    color: string
  ) => {
    const maximum = Math.max(1, ...Object.values(data))
    const totalCount = total(data)

    return (
      <article className="analytics-card">
        <div className="analytics-card-heading">
          <div>
            <h3>{title}</h3>
            <p>{subtitle}</p>
          </div>
          <span className="analytics-total">{totalCount}</span>
        </div>

        {Object.keys(data).length === 0 ? (
<div className="analytics-empty">
  No verified severity assessments available.
  Engineering review required.
</div>        ) : (
          <div className="analytics-bars">
            {Object.entries(data).map(([label, count]) => (
              <div className="analytics-bar-row" key={label}>
                <div className="analytics-bar-label">
                  <span>{label.replaceAll('_', ' ')}</span>
                  <strong>{count}</strong>
                </div>
                <div className="analytics-track">
                  <div
                    className="analytics-fill"
                    style={{
                      width: `${(count / maximum) * 100}%`,
                      background: color,
                    }}
                  />
                </div>
                <small>
                  {totalCount ? Math.round((count / totalCount) * 100) : 0}%
                </small>
              </div>
            ))}
          </div>
        )}
      </article>
    )
  }

  if (loading) {
    return <div className="analytics-state">Loading damage analytics...</div>
  }

  if (error) {
    return <div className="analytics-state analytics-error">{error}</div>
  }

  return (
    <section className="analytics-section">
      <div className="analytics-header">
        <div>
          <span className="analytics-eyebrow">INSPECTION INTELLIGENCE</span>
          <h2>Damage Analytics</h2>
          <p>Understand damage patterns, severity and maintenance priorities.</p>
        </div>
        <div className="analytics-live">
          <span />
          Inspection data
        </div>
      </div>

      <div className="analytics-stats">
        <article className="analytics-stat">
          <span className="analytics-stat-icon blue">▤</span>
          <div>
            <p>Total Inspections</p>
            <strong>{assessments.length}</strong>
            <small>Recorded assessments</small>
          </div>
        </article>

        <article className="analytics-stat">
          <span className="analytics-stat-icon purple">◈</span>
          <div>
            <p>Damage Records</p>
            <strong>{damageRecords}</strong>
            <small>Cracked concrete predictions</small>
          </div>
        </article>

        <article className="analytics-stat">
          <span className="analytics-stat-icon green">⌘</span>
          <div>
            <p>Damage Classes</p>
            <strong>{Object.keys(damageCounts).length}</strong>
            <small>Distinct detected classes</small>
          </div>
        </article>
      </div>

      <div className="analytics-grid">
        {chart(
          'Damage Classification',
          'Distribution across detected damage classes',
          damageCounts,
          '#3978ed'
        )}

        {chart(
          'Severity Distribution',
          'Breakdown of recorded severity levels',
          severityCounts,
          '#e6a23c'
        )}

      
      </div>

      <p className="analytics-disclaimer">
        Note: Analytics are based on saved inspection predictions.
        Severity and maintenance charts will populate when maintenance
        records contain severity and priority information. AI predictions
        are not live structural safety ratings and require professional
        verification.
      </p>
    </section>
  )
}

export default DamageAnalytics
