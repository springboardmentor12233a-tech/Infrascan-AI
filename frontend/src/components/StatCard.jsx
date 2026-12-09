import React from 'react';

export default function StatCard({ title, value, label, icon: Icon, color = 'var(--accent-cyan)', badge }) {
  return (
    <div className="card stat-card">
      <div className="card-header" style={{ marginBottom: '0.5rem' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {title}
        </span>
        <div className="stat-icon-wrapper" style={{ borderColor: `${color}40`, color }}>
          <Icon size={20} />
        </div>
      </div>
      <div className="stat-value" style={{ color }}>
        {value}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="stat-label">{label}</span>
        {badge && <span className="badge badge-demo">{badge}</span>}
      </div>
    </div>
  );
}
