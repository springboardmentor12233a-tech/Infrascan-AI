import React, { useState, useEffect } from 'react';
import {
  Building2,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  ArrowUpRight
} from 'lucide-react';
import { 
  Chart as ChartJS, 
  ArcElement, 
  Tooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement 
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import StatCard from '../components/StatCard';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { api } from '../services/api';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function DashboardPage({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [recentInspections, setRecentInspections] = useState([]);
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    async function fetchDashboardData() {
      const [statsData, inspectionsData, tasksData] = await Promise.all([
        api.getStats().catch(() => null),
        api.getInspections().catch(() => []),
        api.getTasks().catch(() => [])
      ]);

      setStats(statsData || {
        total_assets: 5,
        total_inspections: 1,
        completed_inspections: 1,
        pending_inspections: 0,
        total_findings: 1,
        critical_findings: 0,
        open_maintenance_tasks: 1,
        severity_distribution: {
          "Critical": 0,
          "High": 0,
          "Medium": 1,
          "Low": 0,
          "No Visible Damage": 0
        },
        asset_types: { "Bridge": 1, "Tunnel": 1, "Retaining wall": 1, "Road": 1, "Concrete structure": 1 }
      });

      setRecentInspections(inspectionsData.slice(0, 5));
      setTasks(tasksData.slice(0, 5));
    }

    fetchDashboardData();
  }, []);

  // Severity Doughnut Chart Data
  const severityChartData = {
    labels: ['Critical', 'High', 'Medium', 'Low', 'No Damage'],
    datasets: [
      {
        data: [
          stats?.severity_distribution?.['Critical'] || 0,
          stats?.severity_distribution?.['High'] || 0,
          stats?.severity_distribution?.['Medium'] || 1,
          stats?.severity_distribution?.['Low'] || 0,
          stats?.severity_distribution?.['No Visible Damage'] || 0,
        ],
        backgroundColor: ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#6b7280'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  // Asset Types Bar Chart Data
  const assetTypes = stats?.asset_types || {};
  const assetChartData = {
    labels: Object.keys(assetTypes).length > 0 ? Object.keys(assetTypes) : ['Bridges', 'Tunnels', 'Walls', 'Roads'],
    datasets: [
      {
        label: 'Monitored Assets',
        data: Object.values(assetTypes).length > 0 ? Object.values(assetTypes) : [1, 1, 1, 1],
        backgroundColor: '#0284c7',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="page-wrapper">
      <DisclaimerBanner />

      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Infrastructure Operations Overview
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Live status of structural inventory, AI crack detections, and prioritized remediation orders.
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => onNavigate('new-inspection')}>
          <ArrowUpRight size={18} />
          Launch New Inspection
        </button>
      </div>

      {/* KPI Cards Row */}
      <div className="grid-cols-4">
        <StatCard 
          title="TOTAL ASSETS" 
          value={stats?.total_assets || 5} 
          label="Bridges, Tunnels & Walls" 
          icon={Building2} 
          color="var(--accent-cyan)"
        />
        <StatCard 
          title="INSPECTIONS RUN" 
          value={stats?.total_inspections || 1} 
          label={`${stats?.completed_inspections || 1} Verified Complete`} 
          icon={CheckCircle2} 
          color="var(--accent-emerald)"
        />
        <StatCard 
          title="CRITICAL FINDINGS" 
          value={stats?.critical_findings || 0} 
          label="Requires Immediate Review" 
          icon={AlertTriangle} 
          color="var(--accent-red)"
        />
        <StatCard 
          title="MAINTENANCE TASKS" 
          value={stats?.open_maintenance_tasks || 1} 
          label="Active Remediation Orders" 
          icon={Wrench} 
          color="var(--accent-amber)"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid-cols-2">
        {/* Severity Distribution */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Damage Severity Distribution</h3>
            <span className="badge badge-demo">Model Output</span>
          </div>
          <div style={{ height: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Doughnut 
              data={severityChartData} 
              options={{ 
                maintainAspectRatio: false, 
                plugins: { legend: { position: 'right', labels: { color: '#64748b', font: { family: 'Inter', weight: 600 } } } } 
              }} 
            />
          </div>
        </div>

        {/* Assets by Category */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Infrastructure Distribution by Type</h3>
            <span className="badge badge-demo">Inventory</span>
          </div>
          <div style={{ height: '240px' }}>
            <Bar 
              data={assetChartData} 
              options={{ 
                maintainAspectRatio: false, 
                plugins: { legend: { display: false } },
                scales: { 
                  x: { ticks: { color: '#64748b', font: { family: 'Inter', weight: 500 } }, grid: { display: false } },
                  y: { ticks: { color: '#64748b', stepSize: 1, font: { family: 'Inter', weight: 500 } }, grid: { color: 'rgba(0,0,0,0.06)' } } 
                } 
              }} 
            />
          </div>
        </div>
      </div>

      {/* Recent Inspections & Tasks Split */}
      <div className="grid-cols-2">
        {/* Recent Inspections */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Infrastructure Inspections</h3>
            <button className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }} onClick={() => onNavigate('history')}>
              View All
            </button>
          </div>

          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Condition</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentInspections.length > 0 ? (
                  recentInspections.map((insp) => (
                    <tr key={insp.id}>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{insp.inspection_date}</td>
                      <td>
                        <span className={`badge ${insp.status === 'COMPLETED' ? 'badge-low' : 'badge-high'}`}>
                          {insp.status}
                        </span>
                      </td>
                      <td>{insp.overall_condition_rating || 'Pending'}</td>
                      <td>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                          onClick={() => onNavigate('analysis')}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No inspections recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Priority Remediation Tasks */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Urgent Maintenance Tasks</h3>
            <button className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }} onClick={() => onNavigate('maintenance')}>
              Manage Tasks
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {tasks.length > 0 ? (
              tasks.map((task) => (
                <div 
                  key={task.id} 
                  style={{ 
                    padding: '0.85rem 1rem', 
                    background: 'var(--bg-muted)', 
                    borderRadius: '8px', 
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>{task.title}</strong>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {task.description || 'Routine engineer review needed.'}
                    </p>
                  </div>
                  <span className={`badge ${task.priority.includes('Urgent') ? 'badge-critical' : 'badge-high'}`}>
                    {task.priority}
                  </span>
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No pending maintenance tasks.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
