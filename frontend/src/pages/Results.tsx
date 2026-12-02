
import { useEffect, useMemo, useState } from 'react'

type ResultsProps = {
  result: string
  onBack: () => void
}

type Assessment = {
  id: number
  image_name: string
  prediction: string
  confidence: number
  created_at: string | null
}

const API_URL = 'http://127.0.0.1:8001'

const CRACK_CLASSES = ['D_CD', 'P_CP', 'W_CW']
const NO_CRACK_CLASSES = ['D_UD', 'P_UP', 'W_UW']

function isCrackPrediction(prediction: string) {
  const value = prediction.toUpperCase()

  return (
    value.includes('CRACK DETECTED') ||
    CRACK_CLASSES.some((label) => value.includes(label))
  ) && !value.includes('NO CRACK')
}

function isNoCrackPrediction(prediction: string) {
  const value = prediction.toUpperCase()

  return (
    value.includes('NO CRACK') ||
    NO_CRACK_CLASSES.some((label) => value.includes(label))
  )
}

function Results({ result, onBack }: ResultsProps) {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    async function loadResults() {
      try {

const token = localStorage.getItem('infrascan_token')

if (!token) {
  throw new Error('Authentication token not found. Please log in again.')
}

const response = await fetch(`${API_URL}/assessment-results`, {
  method: 'GET',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
})

const data = await response.json()


        if (!response.ok) {
          throw new Error(data.detail || 'Could not load assessment results.')
        }

        setAssessments(Array.isArray(data) ? data : [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load results.')
      } finally {
        setLoading(false)
      }
    }

    void loadResults()
  }, [])

  const filteredAssessments = useMemo(() => {
    return assessments.filter((item) => {
      const matchesSearch =
        item.image_name.toLowerCase().includes(search.toLowerCase()) ||
        item.prediction.toLowerCase().includes(search.toLowerCase())

      const matchesFilter =
        filter === 'all' ||
        (filter === 'crack' && isCrackPrediction(item.prediction)) ||
        (filter === 'clear' && isNoCrackPrediction(item.prediction))

      return matchesSearch && matchesFilter
    })
  }, [assessments, search, filter])

  const crackCount = assessments.filter((item) =>
    isCrackPrediction(item.prediction),
  ).length

  const clearCount = assessments.filter((item) =>
    isNoCrackPrediction(item.prediction),
  ).length

  const unclassifiedCount = assessments.length - crackCount - clearCount

  const averageConfidence = assessments.length
    ? assessments.reduce(
        (total, item) => total + Number(item.confidence || 0),
        0,
      ) / assessments.length
    : 0

  const formatDate = (date: string | null) => {
    if (!date) return 'Date unavailable'

    const parsed = new Date(date)

    return Number.isNaN(parsed.getTime())
      ? 'Date unavailable'
      : parsed.toLocaleString()
  }

  const getStatus = (prediction: string) => {
    if (isCrackPrediction(prediction)) {
      return { label: 'Crack detected', className: 'danger' }
    }

    if (isNoCrackPrediction(prediction)) {
      return { label: 'No crack detected', className: 'clear' }
    }

    return { label: prediction, className: 'neutral' }
  }

  const getFileName = (name: string) => name.split(/[\\/]/).pop() || name

  return (
    <main className="results-page">
      <style>{`
        .results-page {
          min-height: 100vh;
          padding: 36px;
          background: #f4f7fc;
          color: #17243b;
          font-family: Inter, system-ui, -apple-system, sans-serif;
        }

        .results-container {
          max-width: 1450px;
          margin: 0 auto;
        }

        .results-topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 34px;
        }

        .results-eyebrow {
          color: #3568df;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.7px;
          text-transform: uppercase;
          margin-bottom: 9px;
        }

        .results-heading {
          font-size: clamp(27px, 3vw, 36px);
          font-weight: 800;
          letter-spacing: -1.2px;
          margin: 0;
          color: #13233f;
        }

        .results-subtitle {
          color: #78869d;
          font-size: 14px;
          margin-top: 9px;
        }

        .results-back {
          background: #172b50;
          color: white;
          border: none;
          border-radius: 11px;
          padding: 13px 19px;
          font-weight: 700;
          cursor: pointer;
          transition: 0.2s;
          white-space: nowrap;
        }

        .results-back:hover {
          background: #2857ad;
          transform: translateY(-2px);
        }

        .results-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 18px;
          margin-bottom: 28px;
        }

        .results-stat {
          background: white;
          border: 1px solid #e8edf5;
          border-radius: 17px;
          padding: 23px;
          box-shadow: 0 5px 20px rgba(29, 55, 94, 0.035);
        }

        .results-stat-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 19px;
        }

        .results-stat-label {
          color: #78869d;
          font-size: 13px;
          font-weight: 650;
        }

        .results-stat-icon {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          font-size: 19px;
          background: #edf3ff;
        }

        .results-stat-value {
          color: #172b50;
          font-size: 30px;
          font-weight: 800;
          letter-spacing: -1px;
        }

        .results-stat-note {
          color: #9aa5b6;
          font-size: 12px;
          margin-top: 7px;
        }

        .results-latest {
          background: linear-gradient(115deg, #172b50, #234d91);
          color: white;
          border-radius: 19px;
          padding: 27px 30px;
          margin-bottom: 30px;
          box-shadow: 0 12px 30px rgba(25, 57, 110, 0.13);
        }

        .results-latest-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.5px;
          color: #a9c7ff;
          text-transform: uppercase;
          margin-bottom: 12px;
        }

        .results-latest h2 {
          font-size: 20px;
          margin: 0 0 10px;
        }

        .results-latest p {
          color: #d6e4ff;
          line-height: 1.8;
          font-size: 14px;
          white-space: pre-line;
          margin: 0;
          overflow-wrap: anywhere;
        }

        .results-history {
          background: white;
          border: 1px solid #e8edf5;
          border-radius: 19px;
          padding: 27px;
          box-shadow: 0 5px 20px rgba(29, 55, 94, 0.035);
        }

        .results-history-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 23px;
        }

        .results-history-title {
          font-size: 21px;
          font-weight: 800;
          color: #172b50;
          margin: 0;
        }

        .results-history-subtitle {
          color: #8995a8;
          font-size: 13px;
          margin-top: 6px;
        }

        .results-controls {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .results-search,
        .results-filter {
          border: 1px solid #e1e8f2;
          border-radius: 10px;
          background: #f9fbfe;
          padding: 11px 13px;
          color: #34435c;
          font-size: 13px;
          outline: none;
        }

        .results-search {
          min-width: 220px;
        }

        .results-search:focus,
        .results-filter:focus {
          border-color: #4779e5;
        }

        .results-table-wrap {
          overflow-x: auto;
        }

        .results-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 690px;
          text-align: left;
        }

        .results-table th {
          color: #8995a8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          padding: 15px 13px;
          border-bottom: 1px solid #edf0f5;
        }

        .results-table td {
          padding: 18px 13px;
          border-bottom: 1px solid #f0f2f6;
          font-size: 13px;
          color: #53627a;
          vertical-align: middle;
        }

        .results-table tbody tr:hover {
          background: #f8faff;
        }

        .results-file {
          display: block;
          max-width: 300px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: #243956;
          font-weight: 700;
        }

        .results-id {
          color: #9aa5b6;
          font-size: 11px;
          margin-top: 5px;
        }

        .results-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          border-radius: 30px;
          padding: 7px 11px;
          font-size: 11px;
          font-weight: 750;
          white-space: nowrap;
        }

        .results-status::before {
          content: '';
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: currentColor;
        }

        .results-status.danger {
          background: #fff0ef;
          color: #d64c43;
        }

        .results-status.clear {
          background: #eaf8f0;
          color: #26965a;
        }

        .results-status.neutral {
          background: #eef3fb;
          color: #61738f;
        }

        .results-confidence {
          font-weight: 750;
          color: #273b5c;
        }

        .results-empty {
          text-align: center;
          padding: 55px 20px;
          color: #8491a6;
        }

        .results-empty-icon {
          font-size: 34px;
          margin-bottom: 12px;
        }

        .results-message {
          padding: 16px 18px;
          border-radius: 12px;
          margin-bottom: 20px;
          background: #fff3f1;
          color: #b33e36;
          font-size: 13px;
        }

        .results-loading {
          padding: 45px 20px;
          text-align: center;
          color: #718099;
        }

        .results-footer {
          color: #9aa5b6;
          text-align: center;
          font-size: 11px;
          padding: 22px 0 5px;
        }

        @media (max-width: 900px) {
          .results-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .results-page {
            padding: 20px 13px;
          }

          .results-topbar {
            align-items: flex-start;
            flex-direction: column;
          }

          .results-stats {
            gap: 10px;
          }

          .results-stat {
            padding: 16px;
          }

          .results-stat-value {
            font-size: 25px;
          }

          .results-latest,
          .results-history {
            padding: 20px 16px;
          }

          .results-search {
            min-width: 100%;
          }

          .results-controls {
            width: 100%;
          }

          .results-filter {
            flex: 1;
          }
        }
      `}</style>

      <div className="results-container">
        <header className="results-topbar">
          <div>
            <div className="results-eyebrow">
              InfraScan / Intelligence Center
            </div>
            <h1 className="results-heading">Assessment Results</h1>
            <p className="results-subtitle">
              Monitor, review and analyze your infrastructure inspections.
            </p>
          </div>

          <button className="results-back" onClick={onBack} type="button">
            ← Back to Dashboard
          </button>
        </header>

        {error && <div className="results-message">{error}</div>}

        <section className="results-stats">
          <div className="results-stat">
            <div className="results-stat-top">
              <span className="results-stat-label">Total Assessments</span>
              <span className="results-stat-icon">📋</span>
            </div>
            <div className="results-stat-value">
              {loading ? '—' : assessments.length}
            </div>
            <div className="results-stat-note">Saved inspection records</div>
          </div>

          <div className="results-stat">
            <div className="results-stat-top">
              <span className="results-stat-label">Cracks Detected</span>
              <span className="results-stat-icon">⚠️</span>
            </div>
            <div className="results-stat-value">
              {loading ? '—' : crackCount}
            </div>
            <div className="results-stat-note">
              Predictions classified as cracked
            </div>
          </div>

          <div className="results-stat">
            <div className="results-stat-top">
              <span className="results-stat-label">No Crack Detected</span>
              <span className="results-stat-icon">✓</span>
            </div>
            <div className="results-stat-value">
              {loading ? '—' : clearCount}
            </div>
            <div className="results-stat-note">
              Predictions classified as uncracked
            </div>
          </div>

          <div className="results-stat">
            <div className="results-stat-top">
              <span className="results-stat-label">Unclassified</span>
              <span className="results-stat-icon">ⓘ</span>
            </div>
            <div className="results-stat-value">
              {loading ? '—' : unclassifiedCount}
            </div>
            <div className="results-stat-note">
              Predictions needing label mapping
            </div>
          </div>
        </section>

        <section className="results-stat" style={{ marginBottom: 28 }}>
          <div className="results-stat-label">Average stored confidence</div>
          <div className="results-stat-value" style={{ marginTop: 10 }}>
            {loading ? '—' : `${averageConfidence.toFixed(1)}%`}
          </div>
          <div className="results-stat-note">
            Descriptive average only; this is not model accuracy or structural
            safety.
          </div>
        </section>

        {result && (
          <section className="results-latest">
            <div className="results-latest-label">Latest inspection</div>
            <h2>Most Recent Assessment</h2>
            <p>{result}</p>
          </section>
        )}

        <section className="results-history">
          <div className="results-history-header">
            <div>
              <h2 className="results-history-title">
                Saved Assessment History
              </h2>
              <p className="results-history-subtitle">
                Review previously processed inspection images and predictions.
              </p>
            </div>

            <div className="results-controls">
              <input
                className="results-search"
                type="search"
                placeholder="Search image or prediction..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select
                className="results-filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="all">All assessments</option>
                <option value="crack">Crack detected</option>
                <option value="clear">No crack detected</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="results-loading">
              Loading assessment history...
            </div>
          ) : error ? (
            <div className="results-empty">
              Assessment history could not be loaded.
            </div>
          ) : filteredAssessments.length === 0 ? (
            <div className="results-empty">
              <div className="results-empty-icon">🔍</div>
              <strong>No matching assessments</strong>
              <p>Try changing your search or filter.</p>
            </div>
          ) : (
            <div className="results-table-wrap">
              <table className="results-table">
                <thead>
                  <tr>
                    <th>Inspection Image</th>
                    <th>Prediction</th>
                    <th>Confidence</th>
                    <th>Inspection Date</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredAssessments.map((item) => {
                    const status = getStatus(item.prediction)

                    return (
                      <tr key={item.id}>
                        <td>
                          <span
                            className="results-file"
                            title={item.image_name}
                          >
                            {getFileName(item.image_name)}
                          </span>
                          <div className="results-id">
                            Assessment #{item.id}
                          </div>
                        </td>

                        <td>
                          <span
                            className={`results-status ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </td>

                        <td>
                          <span className="results-confidence">
                            {Number(item.confidence || 0).toFixed(2)}%
                          </span>
                        </td>

                        <td>{formatDate(item.created_at)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="results-footer">
          InfraScan AI · Experimental model predictions · Engineering review
          required
        </footer>
      </div>
    </main>
  )
}

export default Results
