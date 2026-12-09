import React from 'react';
import { UserCheck, LogOut, Sun, Moon } from 'lucide-react';

export default function Navbar({ currentUser, currentRole, onRoleChange, onLogout, theme, onToggleTheme }) {
  const userName = currentUser?.full_name || 'Dr. Alan Torres, PE';
  const userDept = currentUser?.department || 'Civil Infrastructure Division';
  const isLight = theme === 'light';

  return (
    <header className="top-navbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
        <h2
          style={{
            fontSize: '1rem',
            fontWeight: 700,
            color: 'var(--text-main)',
            margin: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          Civil Infrastructure Inspection Console
        </h2>
        <span
          className="badge badge-low"
          style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.04em',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          AI SCREENING ACTIVE
        </span>
      </div>

      <div className="navbar-status">
        {/* Live Engine Indicator */}
        <div className="live-indicator">
          <span className="live-dot"></span>
          <span>Engine Online</span>
        </div>

        {/* Theme Toggle Button (Light / Dark) */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="theme-toggle-btn"
          style={{ whiteSpace: 'nowrap' }}
          title={`Switch to ${isLight ? 'Dark' : 'Light'} Mode`}
        >
          {isLight ? (
            <>
              <Moon size={14} color="var(--accent-blue)" />
              <span>Dark Mode</span>
            </>
          ) : (
            <>
              <Sun size={14} color="#fbbf24" />
              <span>Light Mode</span>
            </>
          )}
        </button>

        {/* Role Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>
          <UserCheck size={15} color="var(--accent-cyan)" />
          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Role:</span>
          <select
            className="user-role-select"
            value={currentRole}
            onChange={(e) => onRoleChange(e.target.value)}
            style={{ fontWeight: 600 }}
          >
            <option value="Civil Engineer">Civil Engineer</option>
            <option value="Infrastructure Inspector">Field Inspector</option>
            <option value="Maintenance Engineer">Maintenance Engineer</option>
            <option value="Infrastructure Manager">Infrastructure Manager</option>
            <option value="Administrator">Administrator</option>
          </select>
        </div>

        {/* Logged in Worker Profile Chip & Logout */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            borderLeft: '1px solid var(--border-color)',
            paddingLeft: '0.85rem',
            whiteSpace: 'nowrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                backgroundColor: 'rgba(2, 132, 199, 0.12)',
                border: '1px solid var(--accent-cyan)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-cyan)',
                fontWeight: 800,
                fontSize: '0.82rem',
                flexShrink: 0,
              }}
            >
              {userName.charAt(0)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: '1.2' }}>
                {userName}
              </span>
              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                {userDept}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Log out of field console"
            className="btn btn-danger"
            style={{
              padding: '0.35rem 0.7rem',
              fontSize: '0.76rem',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
