import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { Lock, Mail, AlertCircle, ArrowRight, Sparkles } from 'lucide-react';
import { AuthResponse } from '../types';
import { Logo } from '../components/Logo';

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
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12 font-sans">
      {/* Main Card */}
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200/90 p-8 sm:p-9 space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <Logo size="lg" className="mx-auto" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-3.5">
            Welcome to InfraScan
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in to access your civil inspection workspace
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* 1-Click Demo Login Shortcuts */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-xs font-semibold text-slate-600">Quick Demo Access</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[
              { label: 'Admin', email: 'admin@infrascan.ai', pass: 'Admin123!' },
              { label: 'Engineer', email: 'engineer@infrascan.ai', pass: 'Engineer123!' },
              { label: 'Inspector', email: 'inspector@infrascan.ai', pass: 'Inspector123!' },
              { label: 'Repair', email: 'maintenance@infrascan.ai', pass: 'Maintenance123!' },
              { label: 'Manager', email: 'manager@infrascan.ai', pass: 'Manager123!' },
            ].map((role) => (
              <button
                key={role.label}
                type="button"
                onClick={() => handleQuickDemo(role.email, role.pass)}
                className="py-1.5 px-1 rounded-md text-xs font-medium text-slate-700 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 border border-slate-200 transition-colors shadow-2xs text-center"
                title={`Log in as ${role.label}`}
              >
                {role.label}
              </button>
            ))}
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Email address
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
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Password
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
            className="w-full btn-primary py-3 font-semibold text-sm flex items-center justify-center gap-2 mt-2 rounded-xl shadow-sm"
          >
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center">
          <p className="text-sm text-slate-600">
            Need an account?{' '}
            <Link to="/register" className="text-blue-600 font-semibold hover:underline">
              Create an inspector account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
