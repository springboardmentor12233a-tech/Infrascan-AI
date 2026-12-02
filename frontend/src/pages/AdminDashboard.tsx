
import { useEffect, useMemo, useState } from 'react'
import './AdminDashboard.css'

type User = {
  id: number
  name: string
  email: string
  role: string
}

type AssessmentResult = {
  id: number
  image_name: string
  prediction: string
  confidence: number
  model_name: string
  asset_id: number | null
  user_name: string
  user_email: string
  created_at: string | null
}

const API_URL = 'http://127.0.0.1:8001'

export default function AdminDashboard() {
  const [users, setUsers] = useState<User[]>([])
  const [results, setResults] = useState<AssessmentResult[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function loadAdminData() {
      try {
        const token = localStorage.getItem('infrascan_token')

        if (!token) {
          throw new Error('Please log in again.')
        }

        const headers = {
          Authorization: `Bearer ${token}`,
        }

        const [usersResponse, resultsResponse] = await Promise.all([
          fetch(`${API_URL}/admin/users`, { headers }),
          fetch(`${API_URL}/assessment-results`, { headers }),
        ])

        const usersData = await usersResponse.json()
        const resultsData = await resultsResponse.json()

        if (!usersResponse.ok) {
          throw new Error(usersData.detail || 'Unable to load users.')
        }

        if (!resultsResponse.ok) {
          throw new Error(
            resultsData.detail || 'Unable to load assessment results.'
          )
        }

        setUsers(Array.isArray(usersData) ? usersData : [])
        setResults(Array.isArray(resultsData) ? resultsData : [])
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Something went wrong.'
        )
      } finally {
        setLoading(false)
      }
    }

    void loadAdminData()
  }, [])

  const adminCount = users.filter(
    user => user.role?.toLowerCase() === 'admin'
  ).length

  const regularUserCount = users.filter(
    user => user.role?.toLowerCase() === 'user'
  ).length

  const filteredUsers = useMemo(() => {
    const query = search.toLowerCase().trim()

    if (!query) return users

    return users.filter(user =>
      `${user.name} ${user.email} ${user.role}`
        .toLowerCase()
        .includes(query)
    )
  }, [users, search])

  const formatConfidence = (confidence: number) => {
    const value = Number(confidence)
    if (!Number.isFinite(value)) return 'N/A'

    return `${(value <= 1 ? value * 100 : value).toFixed(2)}%`
  }

  const formatDate = (date: string | null) => {
    if (!date) return 'N/A'

    const parsedDate = new Date(date)

    return Number.isNaN(parsedDate.getTime())
      ? 'N/A'
      : parsedDate.toLocaleString()
  }

  const logout = () => {
    localStorage.removeItem('infrascan_token')
    window.location.href = '/login'
  }

  return (
    <div className="admin-layout">

      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="brand-icon">IS</div>
          <div>
            <h2>InfraScan</h2>
            <span>ADMIN PANEL</span>
          </div>
        </div>

        <div className="sidebar-label">MAIN MENU</div>

        <nav className="admin-navigation">
          <a href="#overview" className="nav-item active">
            <span>▦</span> Overview
          </a>
          <a href="#users" className="nav-item">
            <span>♙</span> Registered Users
          </a>
          <a href="#assessments" className="nav-item">
            <span>▤</span> Assessment Results
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="admin-profile">
            <div className="profile-avatar">A</div>
            <div>
              <strong>Administrator</strong>
              <small>System Admin</small>
            </div>
          </div>

          <button className="logout-button" onClick={logout}>
            ↪ Logout
          </button>
        </div>
      </aside>

      <main className="admin-main">

        <header className="admin-topbar">
          <div>
            <span className="breadcrumb">InfraScan / Administration</span>
            <h1>Admin Dashboard</h1>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-status">
              <i /> Administrator
            </span>
            <button onClick={() => window.location.reload()}>
              ↻ Refresh
            </button>
          </div>
        </header>

        <section id="overview" className="admin-content">

          <div className="welcome-section">
            <div>
              <h2>Welcome to Admin Panel</h2>
              <p>Monitor users, inspection activity and system performance.</p>
            </div>
            <div className="welcome-icon">⌘</div>
          </div>

          {error && (
            <div className="admin-error">
              <strong>Unable to load dashboard data</strong>
              <p>{error}</p>
            </div>
          )}

          <div className="stats-grid">

            <article className="stat-card">
              <div className="stat-heading">
                <span>Total Users</span>
                <div className="stat-icon blue">♙</div>
              </div>
              <strong>{loading ? '...' : users.length}</strong>
              <small>Registered accounts</small>
            </article>

            <article className="stat-card">
              <div className="stat-heading">
                <span>Administrators</span>
                <div className="stat-icon purple">♔</div>
              </div>
              <strong>{loading ? '...' : adminCount}</strong>
              <small>Admin accounts</small>
            </article>

            <article className="stat-card">
              <div className="stat-heading">
                <span>Regular Users</span>
                <div className="stat-icon green">♧</div>
              </div>
              <strong>{loading ? '...' : regularUserCount}</strong>
              <small>Standard accounts</small>
            </article>

            <article className="stat-card">
              <div className="stat-heading">
                <span>Total Inspections</span>
                <div className="stat-icon orange">▤</div>
              </div>
              <strong>{loading ? '...' : results.length}</strong>
              <small>Saved assessment records</small>
            </article>

          </div>

          <section id="users" className="admin-panel">
            <div className="panel-header">
              <div>
                <h2>Registered Users</h2>
                <p>Manage and monitor all registered accounts.</p>
              </div>

              <span className="record-count">
                {loading ? '...' : users.length} Users
              </span>
            </div>

            <div className="table-toolbar">
              <input
                type="search"
                placeholder="Search by name, email or role..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {loading ? (
              <p className="table-message">Loading users...</p>
            ) : filteredUsers.length === 0 ? (
              <p className="table-message">No users found.</p>
            ) : (
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>User Name</th>
                      <th>Email Address</th>
                      <th>Account Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => (
                      <tr key={user.id}>
                        <td>#{user.id}</td>
                        <td className="user-name">{user.name}</td>
                        <td>{user.email}</td>
                        <td>
                          <span className={`role-badge ${
                            user.role?.toLowerCase() === 'admin'
                              ? 'role-admin'
                              : 'role-user'
                          }`}>
                            {user.role?.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section id="assessments" className="admin-panel">
            <div className="panel-header">
              <div>
                <h2>All Assessment Results</h2>
                <p>Inspection results submitted by all registered users.</p>
              </div>

              <span className="record-count">
                {loading ? '...' : results.length} Records
              </span>
            </div>

            {loading ? (
              <p className="table-message">Loading assessment results...</p>
            ) : results.length === 0 ? (
              <p className="table-message">No assessment results found.</p>
            ) : (
              <div className="table-scroll">
                <table className="admin-table results-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>User</th>
                      <th>Email</th>
                      <th>Inspection Image</th>
                      <th>Prediction</th>
                      <th>Confidence</th>
                      <th>Model</th>
                      <th>Date</th>
                    </tr>
                  </thead>

                  <tbody>
                    {results.map(result => (
                      <tr key={result.id}>
                        <td>#{result.id}</td>
                        <td className="user-name">{result.user_name}</td>
                        <td>{result.user_email}</td>
                        <td>{result.image_name}</td>
                        <td>
                          <span className={`prediction-badge ${
                            result.prediction?.toLowerCase().includes('crack')
                              && !result.prediction?.toLowerCase().includes('no crack')
                              ? 'prediction-crack'
                              : 'prediction-clear'
                          }`}>
                            {result.prediction}
                          </span>
                        </td>
                        <td className="confidence-value">
                          {formatConfidence(result.confidence)}
                        </td>
                        <td>{result.model_name}</td>
                        <td>{formatDate(result.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <footer className="admin-footer">
            InfraScan Admin Panel · Infrastructure Inspection System
          </footer>

        </section>
      </main>
    </div>
  )
}
