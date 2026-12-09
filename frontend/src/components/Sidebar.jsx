import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  ScanSearch,
  Layers,
  History,
  Wrench,
  FileText,
  Cpu,
  ShieldAlert,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { api } from '../services/api';

export default function Sidebar({ activeTab, onSelectTab, currentUser, onLogout }) {
  const [collapsed, setCollapsed] = useState(false);
  const [counts, setCounts] = useState({ assets: null, openTasks: null });

  useEffect(() => {
    let mounted = true;
    api
      .getStats()
      .then((data) => {
        if (mounted && data) {
          setCounts({
            assets: typeof data.total_assets === 'number' ? data.total_assets : null,
            openTasks: typeof data.open_maintenance_tasks === 'number' ? data.open_maintenance_tasks : null,
          });
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeTab]);

  const navSections = [
    {
      title: 'Monitoring',
      items: [
        { id: 'dashboard', label: 'Operations Dashboard', icon: LayoutDashboard },
        { id: 'assets', label: 'Assets & GIS Map', icon: Building2, badge: counts.assets },
      ],
    },
    {
      title: 'AI Inspection',
      items: [
        { id: 'new-inspection', label: 'New Inspection & Upload', icon: ScanSearch },
        { id: 'analysis', label: 'AI Damage Visualizer', icon: Layers },
        { id: 'history', label: 'Inspection Records', icon: History },
      ],
    },
    {
      title: 'Operations & System',
      items: [
        {
          id: 'maintenance',
          label: 'Maintenance Tasks',
          icon: Wrench,
          badge: counts.openTasks,
          badgeTone: counts.openTasks > 0 ? 'warn' : undefined,
        },
        { id: 'reports', label: 'Engineering Reports', icon: FileText },
        { id: 'models', label: 'AI Model Registry', icon: Cpu },
      ],
    },
  ];

  const userName = currentUser?.full_name || 'Dr. Alan Torres, PE';
  const userRole = currentUser?.role || 'Civil Engineer';

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Brand Section */}
      <div className="brand-section">
        <div className="brand-left">
          <div
            className="brand-logo-icon"
            onClick={() => collapsed && setCollapsed(false)}
            style={{ cursor: collapsed ? 'pointer' : 'default' }}
            title={collapsed ? 'Expand InfraScan Sidebar' : 'InfraScan AI'}
          >
            <ShieldAlert size={20} />
          </div>
          <div className="brand-text" style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span className="brand-title">InfraScan</span>
              <span className="brand-badge">AI v1.0</span>
            </div>
            <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: 0, whiteSpace: 'nowrap' }}>
              Structural AI Diagnostics
            </p>
          </div>
        </div>

        {!collapsed && (
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed(true)}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={15} />
          </button>
        )}
      </div>

      {collapsed && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.65rem' }}>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed(false)}
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen size={15} />
          </button>
        </div>
      )}

      {/* Categorized Navigation Menu */}
      <nav className="nav-menu" aria-label="Primary navigation">
        {navSections.map((section) => (
          <div key={section.title} className="nav-section-group">
            <div className="nav-section-label">{section.title}</div>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectTab(item.id)}
                >
                  <span className="nav-item-main">
                    <Icon className="nav-icon" size={18} />
                    <span className="nav-label">{item.label}</span>
                  </span>
                  {item.badge !== null && item.badge !== undefined && (
                    <span className={`nav-pill ${item.badgeTone || ''}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Field Worker Profile & System Status Footer */}
      <div className="sidebar-footer">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            backgroundColor: 'var(--bg-card)',
            padding: collapsed ? '0.45rem' : '0.55rem 0.65rem',
            borderRadius: '10px',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--shadow-sm)',
            marginBottom: collapsed ? 0 : '0.6rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
            <div
              title={`${userName} (${userRole})`}
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(2,132,199,0.18), rgba(6,182,212,0.15))',
                border: '1.5px solid var(--accent-cyan)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.78rem',
                fontWeight: 800,
                color: 'var(--accent-cyan)',
                flexShrink: 0,
              }}
            >
              {userName.charAt(0)}
            </div>
            <div className="sidebar-footer-details" style={{ minWidth: 0, overflow: 'hidden' }}>
              <div
                style={{
                  fontSize: '0.77rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {userName}
              </div>
              <div style={{ fontSize: '0.67rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>
                {userRole}
              </div>
            </div>
          </div>

          {!collapsed && (
            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                color: '#ef4444',
                cursor: 'pointer',
                padding: '0.3rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '6px',
                flexShrink: 0,
              }}
            >
              <LogOut size={14} />
            </button>
          )}
        </div>

        <div
          className="sidebar-footer-details"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            padding: '0 0.15rem',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: 'var(--accent-emerald)',
                boxShadow: '0 0 6px var(--accent-emerald)',
              }}
            />
            <strong style={{ color: 'var(--text-secondary)' }}>OpenCV + AI</strong>
          </span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem' }}>ACI 224R-01</span>
        </div>
      </div>
    </aside>
  );
}
