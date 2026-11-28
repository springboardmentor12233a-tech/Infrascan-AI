import React from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { NotificationBell } from './NotificationBell'

export const Navbar: React.FC = () => {
  const { user, role, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const isActive = (path: string) =>
    location.pathname === path || (path !== '/dashboard' && location.pathname.startsWith(path + '/'))

  const linkClass = (path: string) =>
    `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
      isActive(path)
        ? 'bg-slate-800 text-teal-400'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`

  return (
    <header className="bg-slate-900 text-white shadow-lg border-b border-slate-700/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center space-x-6">
            <Link to="/dashboard" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-br from-teal-500 to-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              </div>
              <span className="text-lg font-bold tracking-tight text-white">
                Infra<span className="text-teal-400">Scan</span>
              </span>
            </Link>

            {/* Navigation links */}
            <nav className="hidden md:flex space-x-1">
              <Link to="/dashboard" className={linkClass('/dashboard')}>Dashboard</Link>
              <Link to="/assets" className={linkClass('/assets')}>Assets</Link>
              <Link to="/inspections" className={linkClass('/inspections')}>Inspections</Link>
              {(role === 'inspector' || role === 'civil_engineer' || role === 'admin') && (
                <Link to="/upload" className={linkClass('/upload')}>Upload</Link>
              )}
              <Link to="/map" className={linkClass('/map')}>Map</Link>
              {(role === 'civil_engineer' || role === 'admin' || role === 'manager') && (
                <Link to="/maintenance" className={linkClass('/maintenance')}>Maintenance</Link>
              )}
              {role === 'admin' && (
                <Link to="/users" className={linkClass('/users')}>Users</Link>
              )}
            </nav>
          </div>

          {/* Right side: notifications + user */}
          <div className="flex items-center space-x-3">
            <NotificationBell />

            {user && (
              <div className="flex items-center space-x-3">
                <Link to="/profile" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
                  <div className="w-8 h-8 bg-teal-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                    {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="hidden lg:block text-right">
                    <p className="text-sm font-medium text-slate-100 leading-none">{user.full_name}</p>
                    <span className="text-xs text-teal-400">{user.role.replace(/_/g, ' ')}</span>
                  </div>
                </Link>
              </div>
            )}

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-md text-sm font-medium text-slate-300 hover:bg-red-900/40 hover:text-red-300 transition-colors border border-slate-700"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
