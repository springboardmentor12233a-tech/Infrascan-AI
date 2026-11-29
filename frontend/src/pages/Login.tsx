import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { HardHat, Lock, Mail, AlertCircle, ArrowRight, Sparkles } from 'lucide-react';
import { AuthResponse } from '../types';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLoginSubmit = async (loginEmail?: string, loginPassword?: string) => {
    const finalEmail = loginEmail || email;
    const finalPass = loginPassword || password;

    setError('');
    setLoading(true);

    try {
      const params = new URLSearchParams();
      params.append('username', finalEmail);
      params.append('password', finalPass);

      const res = await api.post<AuthResponse>('/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });

      login(res.data.access_token, res.data.user);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid email or password. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleLoginSubmit();
  };

  const handleQuickDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    handleLoginSubmit(demoEmail, demoPass);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden font-sans">
      {/* Background Subtle Hairline Grid Pattern */}
      <div 
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)',
          backgroundSize: '32px 32px'
        }}
      />

      {/* Main Card */}
      <div className="max-w-md w-full bg-white rounded-lg shadow-card p-7 border border-slate-200 relative z-10 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Brand Header */}
        <div className="text-center space-y-1.5">
          <div className="h-10 w-10 bg-slate-900 rounded flex items-center justify-center text-white mx-auto mb-2 border border-slate-800">
            <HardHat className="w-5 h-5 text-blue-400" />
          </div>
          <div className="flex items-center justify-center gap-1.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">InfraScan</h1>
            <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.2 rounded">
              v3.0
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Civil Infrastructure Damage & Structural Crack Assessment
          </p>
        </div>

        {error && (
          <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* 1-Click Demo Login Shortcuts */}
        <div className="space-y-1.5 p-2.5 rounded bg-slate-50 border border-slate-200">
          <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-blue-600" />
            <span>Quick Demo Role Access</span>
          </p>
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => handleQuickDemo('admin@infrascan.ai', 'Admin123!')}
              className="py-1 px-2 rounded bg-white border border-slate-200 text-slate-700 hover:border-slate-400 font-semibold text-[11px] transition-colors"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('engineer@infrascan.ai', 'Engineer123!')}
              className="py-1 px-2 rounded bg-white border border-slate-200 text-slate-700 hover:border-slate-400 font-semibold text-[11px] transition-colors"
            >
              Engineer
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('inspector@infrascan.ai', 'Inspector123!')}
              className="py-1 px-2 rounded bg-white border border-slate-200 text-slate-700 hover:border-slate-400 font-semibold text-[11px] transition-colors"
            >
              Inspector
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('maintenance@infrascan.ai', 'Maintenance123!')}
              className="py-1 px-2 rounded bg-white border border-slate-200 text-slate-700 hover:border-slate-400 font-semibold text-[11px] transition-colors"
            >
              Maintenance
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('manager@infrascan.ai', 'Manager123!')}
              className="py-1 px-2 rounded bg-white border border-slate-200 text-slate-700 hover:border-slate-400 font-semibold text-[11px] transition-colors col-span-2"
            >
              Infrastructure Manager
            </button>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
              Work Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="inspector@infrascan.ai"
                className="input-field pl-9 text-xs py-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
              Account Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="input-field pl-9 text-xs py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary py-2 font-bold text-xs flex items-center justify-center gap-1.5 mt-1"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In to Workspace'}</span>
            {!loading && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500">
            Need an account?{' '}
            <Link to="/register" className="text-blue-700 font-semibold hover:underline">
              Create an inspector account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
