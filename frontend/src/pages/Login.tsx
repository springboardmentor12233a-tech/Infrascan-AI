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
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl p-8 sm:p-10 border border-slate-200/90 relative z-10 space-y-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="h-13 w-13 bg-slate-900 rounded-xl flex items-center justify-center text-white mx-auto mb-3 border border-slate-800 shadow-md">
            <HardHat className="w-7 h-7 text-blue-400" />
          </div>
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">InfraScan</h1>
            <span className="text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded">
              v3.0
            </span>
          </div>
          <p className="text-sm sm:text-base text-slate-600">
            Civil Infrastructure Health & Damage Assessment
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* 1-Click Demo Login Shortcuts */}
        <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Quick Demo Role Access</span>
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
            <button
              type="button"
              onClick={() => handleQuickDemo('admin@infrascan.ai', 'Admin123!')}
              className="py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/60 font-medium text-xs sm:text-sm transition shadow-xs text-left"
            >
              <div className="font-semibold text-slate-900">Administrator</div>
              <div className="text-[11px] text-slate-500 font-mono">admin@infrascan.ai</div>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('engineer@infrascan.ai', 'Engineer123!')}
              className="py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/60 font-medium text-xs sm:text-sm transition shadow-xs text-left"
            >
              <div className="font-semibold text-slate-900">Civil Engineer</div>
              <div className="text-[11px] text-slate-500 font-mono">engineer@infrascan.ai</div>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('inspector@infrascan.ai', 'Inspector123!')}
              className="py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/60 font-medium text-xs sm:text-sm transition shadow-xs text-left"
            >
              <div className="font-semibold text-slate-900">Field Inspector</div>
              <div className="text-[11px] text-slate-500 font-mono">inspector@infrascan.ai</div>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('maintenance@infrascan.ai', 'Maintenance123!')}
              className="py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/60 font-medium text-xs sm:text-sm transition shadow-xs text-left"
            >
              <div className="font-semibold text-slate-900">Maintenance</div>
              <div className="text-[11px] text-slate-500 font-mono">maintenance@infrascan.ai</div>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('manager@infrascan.ai', 'Manager123!')}
              className="py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/60 font-medium text-xs sm:text-sm transition shadow-xs text-left col-span-2 sm:col-span-2"
            >
              <div className="font-semibold text-slate-900">Asset Manager</div>
              <div className="text-[11px] text-slate-500 font-mono">manager@infrascan.ai</div>
            </button>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Work Email Address
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="inspector@infrascan.ai"
                className="input-field pl-11 text-sm py-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Account Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="input-field pl-11 text-sm py-2.5"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary py-3 font-semibold text-sm sm:text-base flex items-center justify-center gap-2 mt-2 rounded-xl shadow-md"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In to Workspace'}</span>
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center">
          <p className="text-sm text-slate-600">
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
