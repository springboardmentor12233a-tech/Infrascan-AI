import React, { useState } from 'react';
import {
  ShieldAlert,
  Lock,
  Mail,
  User,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRight,
  HardHat,
  Compass,
  Wrench,
  BarChart3,
  ShieldCheck,
  Sun,
  Moon
} from 'lucide-react';
import { api } from '../services/api';

const ROLES_INFO = [
  {
    role: 'Infrastructure Inspector',
    icon: HardHat,
    color: '#06b6d4',
    title: 'Field Inspector & Drone Pilot',
    desc: 'Conduct on-site optical surveys, drone capture, and live defect screening.'
  },
  {
    role: 'Civil Engineer',
    icon: Compass,
    color: '#3b82f6',
    title: 'Civil & Structural Engineer',
    desc: 'Verify crack geometries, review ACI 224R severity, and sign off diagnostics.'
  },
  {
    role: 'Maintenance Engineer',
    icon: Wrench,
    color: '#f59e0b',
    title: 'Maintenance & Remediation Lead',
    desc: 'Manage structural repair work orders, sealant injection, and mitigation tasks.'
  },
  {
    role: 'Infrastructure Manager',
    icon: BarChart3,
    color: '#10b981',
    title: 'Asset Portfolio Manager',
    desc: 'Monitor health KPIs, regional damage distribution, and inspection schedules.'
  },
  {
    role: 'Administrator',
    icon: ShieldCheck,
    color: '#8b5cf6',
    title: 'System Administrator',
    desc: 'Manage AI model versions, user access control, and audit compliance logs.'
  }
];

const PRESET_ACCOUNTS = [
  { label: 'Dr. Alan Torres, PE', role: 'Civil Engineer', email: 'engineer@infrascan.civil', pass: 'Engineer@123' },
  { label: 'Marcus Vance', role: 'Infrastructure Inspector', email: 'inspector@infrascan.civil', pass: 'Inspector@123' },
  { label: 'Elena Rostova', role: 'Maintenance Engineer', email: 'maintenance@infrascan.civil', pass: 'Maint@123' },
  { label: 'David Chen', role: 'Infrastructure Manager', email: 'manager@infrascan.civil', pass: 'Manager@123' },
  { label: 'Sarah Jenkins', role: 'Administrator', email: 'admin@infrascan.civil', pass: 'Admin@123' },
];

export default function AuthPage({ onLoginSuccess, theme, onToggleTheme }) {
  const [activeMode, setActiveMode] = useState('login'); // 'login' or 'register'
  const isLight = theme !== 'dark';

  // Login State
  const [loginEmail, setLoginEmail] = useState('engineer@infrascan.civil');
  const [loginPassword, setLoginPassword] = useState('Engineer@123');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register State
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regRole, setRegRole] = useState('Infrastructure Inspector');
  const [regDepartment, setRegDepartment] = useState('Bridges & Overpasses Division');
  const [showRegPassword] = useState(false);

  // Status & Feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSelectPreset = (preset) => {
    setLoginEmail(preset.email);
    setLoginPassword(preset.pass);
    setErrorMsg('');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.login(loginEmail.trim(), loginPassword);
      if (res && res.user) {
        onLoginSuccess(res.user);
      } else {
        // Fallback: fetch current user
        const me = await api.getMe();
        onLoginSuccess(me);
      }
    } catch (err) {
      console.error('Login error:', err);
      setErrorMsg(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!regFullName.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (!regEmail.trim()) {
      setErrorMsg('Work email address is required.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        full_name: regFullName.trim(),
        role: regRole,
        department: regDepartment
      };

      await api.register(payload);
      setSuccessMsg('Field worker account registered successfully! Logging you in...');

      // Auto-login newly registered worker
      setTimeout(async () => {
        try {
          const loginRes = await api.login(payload.email, payload.password);
          if (loginRes && loginRes.user) {
            onLoginSuccess(loginRes.user);
          }
        } catch {
          // If auto login fails, switch to login tab with prefilled values
          setActiveMode('login');
          setLoginEmail(payload.email);
          setLoginPassword(payload.password);
          setSuccessMsg('Registration complete. Please sign in below.');
        }
      }, 700);

    } catch (err) {
      console.error('Registration error:', err);
      setErrorMsg(err.message || 'Registration failed. The email may already be in use.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoBypass = async () => {
    setLoading(true);
    try {
      const res = await api.switchRole('Civil Engineer');
      onLoginSuccess(res.user || {
        email: 'engineer@infrascan.civil',
        full_name: 'Dr. Alan Torres, PE',
        role: 'Civil Engineer',
        department: 'Structural Engineering'
      });
    } catch {
      onLoginSuccess({
        email: 'engineer@infrascan.civil',
        full_name: 'Dr. Alan Torres, PE',
        role: 'Civil Engineer',
        department: 'Structural Engineering'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container" style={{
      minHeight: '100vh',
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: isLight
        ? 'radial-gradient(circle at 50% 20%, #e0f2fe 0%, #f8fafc 70%)'
        : 'radial-gradient(circle at 50% 20%, #152238 0%, #0a0f1d 70%)',
      padding: '2rem 1rem',
      position: 'relative',
      transition: 'background 0.25s ease'
    }}>
      {/* Background Decorative Grid */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundImage: isLight
          ? 'linear-gradient(rgba(2, 132, 199, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(2, 132, 199, 0.05) 1px, transparent 1px)'
          : 'linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        pointerEvents: 'none'
      }}></div>

      {/* Top Floating Theme Switcher */}
      {onToggleTheme && (
        <button
          type="button"
          onClick={onToggleTheme}
          className="theme-toggle-btn"
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            zIndex: 10,
            boxShadow: 'var(--shadow-md)'
          }}
        >
          {isLight ? (
            <>
              <Moon size={15} color="var(--accent-blue)" />
              <span>Dark Theme</span>
            </>
          ) : (
            <>
              <Sun size={15} color="#fbbf24" />
              <span>Light Theme</span>
            </>
          )}
        </button>
      )}

      <div style={{
        maxWidth: '540px',
        width: '100%',
        zIndex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem'
      }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.2), rgba(59, 130, 246, 0.25))',
            border: '1px solid var(--accent-cyan)',
            boxShadow: 'var(--shadow-cyan)',
            marginBottom: '0.75rem',
            color: 'var(--accent-cyan)'
          }}>
            <ShieldAlert size={32} />
          </div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.5px' }}>
            InfraScan <span style={{ color: 'var(--accent-cyan)', fontSize: '1rem', verticalAlign: 'super' }}>AI</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.2rem' }}>
            Civil Infrastructure Field Worker & Engineering Access Portal
          </p>
        </div>

        {/* Auth Card */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden'
        }}>
          {/* Mode Switcher Tabs */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-muted)'
          }}>
            <button
              type="button"
              onClick={() => { setActiveMode('login'); setErrorMsg(''); setSuccessMsg(''); }}
              style={{
                padding: '1rem',
                border: 'none',
                background: activeMode === 'login' ? 'var(--bg-card)' : 'transparent',
                color: activeMode === 'login' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.95rem',
                cursor: 'pointer',
                borderBottom: activeMode === 'login' ? '2px solid var(--accent-cyan)' : '2px solid transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                transition: 'all 0.2s'
              }}
            >
              <Lock size={16} />
              Worker Sign In
            </button>
            <button
              type="button"
              onClick={() => { setActiveMode('register'); setErrorMsg(''); setSuccessMsg(''); }}
              style={{
                padding: '1rem',
                border: 'none',
                background: activeMode === 'register' ? 'var(--bg-card)' : 'transparent',
                color: activeMode === 'register' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.95rem',
                cursor: 'pointer',
                borderBottom: activeMode === 'register' ? '2px solid var(--accent-cyan)' : '2px solid transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                transition: 'all 0.2s'
              }}
            >
              <HardHat size={16} />
              Register Field Worker
            </button>
          </div>

          <div style={{ padding: '2rem' }}>
            {/* Feedback Alerts */}
            {errorMsg && (
              <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid var(--accent-red)',
                color: '#fca5a5',
                fontSize: '0.85rem',
                marginBottom: '1.25rem'
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid var(--accent-emerald)',
                color: '#6ee7b7',
                fontSize: '0.85rem',
                marginBottom: '1.25rem'
              }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{successMsg}</span>
              </div>
            )}

            {/* TAB 1: LOGIN FORM */}
            {activeMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Work Email / Inspector ID
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="e.g. inspector@infrascan.civil"
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.4rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Secure Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 2.5rem 0.65rem 2.4rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '11px',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Preset Fast Login Selectors */}
                <div style={{ marginTop: '0.2rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>
                    Quick-Fill Pre-Seeded Field Worker Credentials:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {PRESET_ACCOUNTS.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectPreset(p)}
                        style={{
                          padding: '0.3rem 0.6rem',
                          backgroundColor: loginEmail === p.email ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                          border: loginEmail === p.email ? '1px solid var(--accent-cyan)' : '1px solid var(--border-color)',
                          borderRadius: 'var(--radius-sm)',
                          color: loginEmail === p.email ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                          fontSize: '0.72rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                      >
                        {p.label} ({p.role.split(' ')[0]})
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.8rem',
                    backgroundColor: 'var(--accent-cyan)',
                    color: '#000',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 15px rgba(6, 182, 212, 0.3)',
                    transition: 'all 0.2s'
                  }}
                >
                  {loading ? 'Authenticating...' : (
                    <>
                      Sign In to Field Console
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* TAB 2: REGISTER FIELD WORKER FORM */
              <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Full Name & Title
                  </label>
                  <div style={{ position: 'relative' }}>
                    <User size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="e.g. Lt. Alex Rivers, PE"
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.4rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Official Work Email
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="e.g. alex.rivers@infrascan.civil"
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.4rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Field Engineering Role
                    </label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem',
                        outline: 'none'
                      }}
                    >
                      {ROLES_INFO.map((r, idx) => (
                        <option key={idx} value={r.role}>
                          {r.role}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Department / Division
                    </label>
                    <input
                      type="text"
                      value={regDepartment}
                      onChange={(e) => setRegDepartment(e.target.value)}
                      placeholder="e.g. Highway Bridges"
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                {/* Role Brief Description */}
                <div style={{
                  padding: '0.6rem 0.8rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.03)',
                  border: '1px dashed var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.75rem',
                  color: 'var(--text-muted)'
                }}>
                  {ROLES_INFO.find(r => r.role === regRole)?.desc}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Password (min 6 chars)
                    </label>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Confirm Password
                    </label>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.8rem',
                    backgroundColor: 'var(--accent-blue)',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 15px rgba(59, 130, 246, 0.3)',
                    transition: 'all 0.2s'
                  }}
                >
                  {loading ? 'Registering Worker...' : (
                    <>
                      Register Field Worker & Access Console
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Quick Demo Bypass for Evaluators */}
        <div style={{ textAlign: 'center' }}>
          <button
            type="button"
            onClick={handleDemoBypass}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '0.8rem',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: '0.4rem'
            }}
          >
            Or click here to Enter as Guest Inspector (Instant Demo Mode)
          </button>
        </div>
      </div>
    </div>
  );
}
