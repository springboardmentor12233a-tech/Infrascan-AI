import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Navbar } from '../components/Navbar'
import client from '../api/client'

interface DashboardStats {
  role: string
  unread_notifications: number
  // Inspector
  total_assigned?: number
  pending?: number
  completed?: number
  total_images_uploaded?: number
  defects_detected?: number
  inspections?: Array<{ inspection_id: number; asset_id: number; status: string; inspection_date: string }>
  // Civil Engineer
  total_analyzed_images?: number
  cracked_images?: number
  severity_distribution?: Record<string, number>
  pending_engineer_review?: number
  avg_confidence?: number
  // Manager
  total_assets?: number
  total_inspections?: number
  active_inspections?: number
  high_priority_tasks?: number
  critical_findings?: number
  completion_rate?: number
  // Admin
  total_users?: number
  active_users?: number
  total_images?: number
  total_predictions?: number
  completed_predictions?: number
  total_maintenance_tasks?: number
  pending_tasks?: number
  recent_audit_logs?: Array<{ action: string; entity_type: string; created_at: string }>
  // Maintenance engineer
  total_assigned_tasks?: number
  in_progress_tasks?: number
  completed_tasks?: number
}

const StatCard: React.FC<{
  label: string
  value: string | number
  icon: string
  color?: string
  to?: string
}> = ({ label, value, icon, color = 'bg-teal-600', to }) => {
  const content = (
    <div className={`bg-slate-800 border border-slate-700 rounded-xl p-5 flex items-center gap-4 hover:border-slate-500 transition-all ${to ? 'cursor-pointer' : ''}`}>
      <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center text-2xl flex-shrink-0`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-sm text-slate-400">{label}</p>
      </div>
    </div>
  )
  return to ? <Link to={to}>{content}</Link> : <div>{content}</div>
}

const SeverityBar: React.FC<{ dist: Record<string, number> }> = ({ dist }) => {
  const labels = ['No Damage', 'Minor', 'Moderate', 'Severe', 'Critical']
  const colors = ['bg-green-500', 'bg-teal-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-600']
  const total = Object.values(dist).reduce((a, b) => a + b, 0) || 1
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-300 mb-4">Severity Distribution</h3>
      <div className="space-y-3">
        {labels.map((lbl, i) => {
          const count = dist[i] || 0
          const pct = Math.round((count / total) * 100)
          return (
            <div key={i} className="flex items-center gap-3">
              <span className="text-xs text-slate-400 w-20 flex-shrink-0">{lbl}</span>
              <div className="flex-1 h-2 bg-slate-600 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${colors[i]}`} style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs text-slate-400 w-8 text-right">{count}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const Dashboard: React.FC = () => {
  const { user, role } = useAuth()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    client.get('/dashboard/stats')
      .then(res => setStats(res.data))
      .catch(() => setStats(null))
      .finally(() => setLoading(false))
  }, [])

  const renderInspectorDash = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Assigned" value={stats?.total_assigned ?? 0} icon="📋" color="bg-blue-600" to="/inspections" />
        <StatCard label="In Progress / Pending" value={stats?.pending ?? 0} icon="⏳" color="bg-yellow-600" />
        <StatCard label="Completed" value={stats?.completed ?? 0} icon="✅" color="bg-green-600" />
        <StatCard label="Defects Detected" value={stats?.defects_detected ?? 0} icon="⚠️" color="bg-red-600" />
      </div>
      <StatCard label="Images Uploaded" value={stats?.total_images_uploaded ?? 0} icon="🖼️" color="bg-purple-600" to="/upload" />
      {/* Recent inspections */}
      {stats?.inspections && stats.inspections.length > 0 && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Recent Inspections</h3>
          <div className="space-y-2">
            {stats.inspections.map(insp => (
              <Link key={insp.inspection_id} to={`/inspections/${insp.inspection_id}`}
                className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg hover:bg-slate-700 transition-colors">
                <span className="text-sm text-white">Inspection #{insp.inspection_id}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">{insp.inspection_date}</span>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    insp.status === 'completed' ? 'bg-green-900 text-green-300' :
                    insp.status === 'in_progress' ? 'bg-blue-900 text-blue-300' :
                    'bg-slate-700 text-slate-300'
                  }`}>{insp.status}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  const renderEngineerDash = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Analyzed Images" value={stats?.total_analyzed_images ?? 0} icon="🔬" color="bg-teal-600" />
        <StatCard label="Cracked Images" value={stats?.cracked_images ?? 0} icon="💥" color="bg-red-600" />
        <StatCard label="Pending Review" value={stats?.pending_engineer_review ?? 0} icon="👨‍💼" color="bg-orange-600" />
        <StatCard label="Avg Confidence" value={`${((stats?.avg_confidence ?? 0) * 100).toFixed(1)}%`} icon="📊" color="bg-purple-600" />
      </div>
      {stats?.severity_distribution && Object.keys(stats.severity_distribution).length > 0 && (
        <SeverityBar dist={stats.severity_distribution} />
      )}
    </div>
  )

  const renderManagerDash = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Total Assets" value={stats?.total_assets ?? 0} icon="🏗️" color="bg-blue-600" to="/assets" />
        <StatCard label="Total Inspections" value={stats?.total_inspections ?? 0} icon="📋" color="bg-teal-600" to="/inspections" />
        <StatCard label="Active Inspections" value={stats?.active_inspections ?? 0} icon="⏳" color="bg-yellow-600" />
        <StatCard label="High Priority Tasks" value={stats?.high_priority_tasks ?? 0} icon="🔥" color="bg-red-600" to="/maintenance" />
        <StatCard label="Critical Findings" value={stats?.critical_findings ?? 0} icon="🚨" color="bg-red-700" />
        <StatCard label="Completion Rate" value={`${stats?.completion_rate ?? 0}%`} icon="✅" color="bg-green-600" />
      </div>
    </div>
  )

  const renderAdminDash = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={stats?.total_users ?? 0} icon="👥" color="bg-blue-600" to="/users" />
        <StatCard label="Active Users" value={stats?.active_users ?? 0} icon="✅" color="bg-green-600" />
        <StatCard label="Total Assets" value={stats?.total_assets ?? 0} icon="🏗️" color="bg-teal-600" to="/assets" />
        <StatCard label="Total Inspections" value={stats?.total_inspections ?? 0} icon="📋" color="bg-purple-600" to="/inspections" />
        <StatCard label="Total Images" value={stats?.total_images ?? 0} icon="🖼️" color="bg-indigo-600" />
        <StatCard label="AI Predictions" value={stats?.total_predictions ?? 0} icon="🤖" color="bg-orange-600" />
        <StatCard label="Maintenance Tasks" value={stats?.total_maintenance_tasks ?? 0} icon="🔧" color="bg-yellow-600" to="/maintenance" />
        <StatCard label="Pending Tasks" value={stats?.pending_tasks ?? 0} icon="⏳" color="bg-red-600" />
      </div>
      {/* Recent audit logs */}
      {stats?.recent_audit_logs && stats.recent_audit_logs.length > 0 && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Recent Activity</h3>
          <div className="space-y-2">
            {stats.recent_audit_logs.map((log, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-slate-700/40 rounded-lg">
                <span className="text-sm text-slate-300 capitalize">{log.action.replace(/_/g, ' ')}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-teal-400 capitalize">{log.entity_type}</span>
                  <span className="text-xs text-slate-500">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  const renderMaintenanceDash = () => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard label="Assigned Tasks" value={stats?.total_assigned_tasks ?? 0} icon="🔧" color="bg-blue-600" to="/maintenance" />
      <StatCard label="Pending" value={stats?.pending_tasks ?? 0} icon="⏳" color="bg-yellow-600" />
      <StatCard label="In Progress" value={stats?.in_progress_tasks ?? 0} icon="🔨" color="bg-orange-600" />
      <StatCard label="Completed" value={stats?.completed_tasks ?? 0} icon="✅" color="bg-green-600" />
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-900">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">
            Welcome back, <span className="text-teal-400">{user?.full_name}</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {role?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Dashboard &mdash;
            {stats?.unread_notifications ? (
              <span className="text-orange-400 ml-1">{stats.unread_notifications} unread notification{stats.unread_notifications !== 1 ? 's' : ''}</span>
            ) : (
              <span className="ml-1">No unread notifications</span>
            )}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="bg-slate-800 rounded-xl p-5 h-24 animate-pulse border border-slate-700" />
            ))}
          </div>
        ) : (
          <>
            {role === 'inspector' && renderInspectorDash()}
            {role === 'civil_engineer' && renderEngineerDash()}
            {role === 'manager' && renderManagerDash()}
            {role === 'admin' && renderAdminDash()}
            {role === 'maintenance_engineer' && renderMaintenanceDash()}
          </>
        )}

        {/* Quick links */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { to: '/assets', label: 'View Assets', icon: '🏗️' },
            { to: '/inspections', label: 'Inspections', icon: '📋' },
            { to: '/map', label: 'Damage Map', icon: '🗺️' },
            { to: '/maintenance', label: 'Maintenance', icon: '🔧' },
          ].map(({ to, label, icon }) => (
            <Link key={to} to={to}
              className="flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 rounded-xl hover:border-teal-600 hover:bg-slate-700/50 transition-all">
              <span className="text-xl">{icon}</span>
              <span className="text-sm text-slate-300 font-medium">{label}</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}
