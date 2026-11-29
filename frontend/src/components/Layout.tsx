import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { NotificationItem } from '../types';
import { 
  Building2, 
  Users, 
  LayoutDashboard, 
  LogOut, 
  HardHat,
  Wrench,
  BarChart2,
  Cpu,
  ChevronRight,
  ShieldCheck,
  Bell,
  AlertTriangle,
  ShieldAlert,
  Info,
  Menu,
  X,
  Layers,
  Activity
} from 'lucide-react';

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Notification drawer state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      const list = res.data || [];
      setNotifications(list);
      setUnreadCount(list.filter((n: NotificationItem) => !n.is_read).length);
    } catch (e) {
      // silently ignore if auth not ready
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(notifications.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (e) {
      console.error(e);
    }
  };

  const handleNotificationClick = async (notif: NotificationItem) => {
    if (!notif.is_read) {
      try {
        await api.put(`/notifications/${notif.id}/read`);
        setNotifications(notifications.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
        setUnreadCount(Math.max(0, unreadCount - 1));
      } catch (e) {}
    }
    if (notif.link) {
      setShowNotifMenu(false);
      navigate(notif.link);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isAdmin = user?.role?.name === 'Administrator';

  // Compute page hierarchy from path
  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/dashboard') return { title: 'Structural Health Dashboard', category: 'Overview' };
    if (path === '/assets') return { title: 'Civil Infrastructure Assets', category: 'Inventory' };
    if (path.startsWith('/assets/new')) return { title: 'Register Infrastructure Asset', category: 'Assets' };
    if (path.startsWith('/assets/')) return { title: 'Asset Specifications & History', category: 'Asset Dossier' };
    if (path.startsWith('/inspections/')) return { title: 'Inspection Workspace & Diagnostics', category: 'Field Studio' };
    if (path === '/maintenance') return { title: 'Maintenance Priority & Work Orders', category: 'Operations' };
    if (path === '/model-comparison') return { title: 'Inspection Engine & Verification Standards', category: 'Inspection Standards' };
    if (path === '/admin/users') return { title: 'User & Access Directory', category: 'Administration' };
    return { title: 'Civil Asset Management', category: 'InfraScan' };
  };

  const navLinks = [
    { to: '/dashboard', label: 'Operations Dashboard', icon: LayoutDashboard },
    { to: '/assets', label: 'Infrastructure Assets', icon: Building2 },
    { to: '/maintenance', label: 'Maintenance & Work Orders', icon: Wrench },
    { to: '/model-comparison', label: 'Inspection Accuracy', icon: BarChart2 },
    ...(isAdmin ? [{ to: '/admin/users', label: 'User Roles & Access', icon: Users }] : []),
  ];

  const pageInfo = getPageTitle();

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800 antialiased font-sans">
      {/* ── Sidebar (Desktop) ────────────────────────────────────────────── */}
      <aside className="hidden lg:flex w-64 bg-slate-950 text-slate-300 flex-col shrink-0 border-r border-slate-800/90 z-20">
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-slate-800/80 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
              <HardHat className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base tracking-tight text-white">InfraScan</span>
                <span className="text-[10px] font-mono font-bold bg-blue-950 text-blue-400 border border-blue-900 px-1.5 py-0.2 rounded">
                  AI
                </span>
              </div>
            </div>
          </Link>
          <span className="text-xs font-mono text-slate-500">v3.0</span>
        </div>

        {/* Navigation Section */}
        <nav className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto">
          <p className="px-3 text-xs font-mono font-bold tracking-wider uppercase text-slate-400 mb-2.5">
            Operations & Data
          </p>
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors duration-100 ${
                    isActive
                      ? 'bg-slate-800 text-white font-semibold shadow-xs'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 font-medium'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User Card & Logout */}
        <div className="p-3.5 border-t border-slate-800/80 bg-slate-950">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 mb-2">
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <p className="text-sm font-semibold text-white truncate">{user?.full_name}</p>
                <p className="text-xs font-mono text-slate-400 truncate">{user?.role?.name || 'Staff'}</p>
              </div>
              <div className="h-7 w-7 rounded-md bg-slate-800 text-slate-300 font-mono text-xs flex items-center justify-center shrink-0 border border-slate-700">
                {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 w-full px-2.5 py-1.5 text-xs sm:text-sm text-slate-400 hover:text-rose-400 hover:bg-slate-900 rounded-md transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ── Main Content Container ───────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400 font-mono text-xs hidden sm:inline">{pageInfo.category}</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-bold text-slate-900 text-sm sm:text-base tracking-tight truncate">
                {pageInfo.title}
              </h1>
            </div>
          </div>

          {/* AI Status & Notification Center */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>AI Detection Engine • Operational</span>
            </div>

            <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200">
              <Cpu className="w-3.5 h-3.5 text-slate-400" />
              <span>Real-Time Speed</span>
            </div>

            {/* Notification Bell Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setShowNotifMenu(!showNotifMenu)}
                className="relative p-1.5 rounded-md text-slate-600 hover:bg-slate-100 transition-colors"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-white rounded-lg shadow-lg border border-slate-200 z-50 overflow-hidden">
                  <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900">
                      <Bell className="w-3.5 h-3.5 text-blue-600" />
                      <span>Safety Alerts & Notifications</span>
                      {unreadCount > 0 && (
                        <span className="text-[10px] font-mono font-bold bg-rose-100 text-rose-700 px-1.5 rounded">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-[11px] text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 font-mono">
                        No notifications logged.
                      </div>
                    ) : (
                      notifications.map(n => {
                        const isCritical = n.alert_level === 'Critical';
                        const isHigh = n.alert_level === 'High';
                        return (
                          <div
                            key={n.id}
                            onClick={() => handleNotificationClick(n)}
                            className={`p-3 text-xs cursor-pointer hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                              !n.is_read ? 'bg-blue-50/40' : ''
                            }`}
                          >
                            <div className="mt-0.5 shrink-0">
                              {isCritical ? (
                                <ShieldAlert className="w-4 h-4 text-rose-600" />
                              ) : isHigh ? (
                                <AlertTriangle className="w-4 h-4 text-amber-600" />
                              ) : (
                                <Info className="w-4 h-4 text-blue-600" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1 mb-0.5">
                                <span className="font-semibold text-slate-900 truncate">{n.title}</span>
                                <span className={`text-[9px] font-mono px-1 py-0.2 rounded font-bold uppercase ${
                                  isCritical ? 'bg-rose-100 text-rose-700' :
                                  isHigh ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {n.alert_level}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">{n.message}</p>
                              <span className="text-[10px] font-mono text-slate-400 mt-1 block">
                                {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-slate-950 border-b border-slate-800 p-3 space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium ${
                      isActive ? 'bg-slate-800 text-white font-semibold' : 'text-slate-300 hover:bg-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 text-slate-400" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs font-medium text-rose-400 hover:bg-slate-900 rounded mt-2 pt-2 border-t border-slate-800"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        {/* Page Content Body */}
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto bg-slate-50">
          <Outlet />
        </main>

        {/* Minimalist Engineering Footer */}
        <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-2 text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-1.5 shrink-0 font-mono">
          <div className="flex items-center gap-2 text-slate-600">
            <span className="font-semibold text-slate-900">InfraScan AI</span>
            <span>•</span>
            <span>Civil Infrastructure Defect Decision Support</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Non-destructive screening — Structural sign-off requires a licensed Professional Engineer (PE)
          </p>
        </footer>
      </div>
    </div>
  );
};
