import React, { useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertTriangle,
  FileText,
  MapPin,
  User,
  Bell,
  Users,
  ClipboardList,
  ShieldCheck,
  History,
  FlaskConical,
  LogOut,
  Menu,
  X,
  Radio,
} from 'lucide-react';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useDemo } from '../context/DemoContext';

const NAV_BY_ROLE = {
  citizen: [
    { to: '/citizen', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/citizen/report', label: 'Report Emergency', icon: AlertTriangle },
    { to: '/citizen/my-reports', label: 'My Reports', icon: FileText },
    { to: '/citizen/nearby', label: 'Nearby Verified', icon: MapPin },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/citizen/profile', label: 'Profile', icon: User },
  ],
  volunteer: [
    { to: '/volunteer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/volunteer/assignments', label: 'My Assignments', icon: ClipboardList },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/volunteer/profile', label: 'Profile & Skills', icon: User },
  ],
  admin: [
    { to: '/admin', label: 'Command Centre', icon: LayoutDashboard, end: true },
    { to: '/admin/incidents', label: 'Incidents', icon: AlertTriangle },
    { to: '/admin/volunteers', label: 'Volunteers & Tasks', icon: ShieldCheck },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/notifications', label: 'Broadcasts', icon: Bell },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: History },
    { to: '/admin/demo', label: 'Demo Mode', icon: FlaskConical },
  ],
};

export const Layout = ({ title, subtitle, actions, children }) => {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const { includeDemo, setIncludeDemo } = useDemo();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE.citizen;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-navy-800 text-white">
      <div className="px-4 py-5 border-b border-navy-700/80 flex items-center justify-between">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <Logo dark />
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-navy-200 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-2">
        <span className="px-2.5 text-[10px] font-semibold uppercase tracking-widest text-navy-300">
          {user?.role === 'admin'
            ? 'Command Portal'
            : user?.role === 'volunteer'
            ? 'Volunteer Portal'
            : 'Citizen Portal'}
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 space-y-1">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal-600/20 text-teal-400 border border-teal-500/30'
                  : 'text-navy-100 hover:bg-navy-700/70 hover:text-white border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-navy-700/80 space-y-3">
        <div className="px-3 py-2.5 rounded-lg bg-navy-900/60 border border-navy-700">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-navy-300 truncate">{user?.email}</p>
            </div>
            <span className="shrink-0 text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-navy-700 text-teal-400">
              {user?.role}
            </span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-navy-100 hover:text-white hover:bg-emergency-600/90 transition-colors border border-navy-600/60"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-64 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-navy-800 truncate">{title}</h1>
                {subtitle && (
                  <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {user?.role === 'admin' && (
                <button
                  onClick={() => setIncludeDemo((v) => !v)}
                  className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                    includeDemo
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                  title="Toggle whether simulated hackathon demo records are included in views"
                >
                  <FlaskConical className="w-3 h-3" />
                  {includeDemo ? 'Demo Data: Shown' : 'Real Data Only'}
                </button>
              )}

              <div
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                  connected
                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
                title="Real-time Socket.IO status"
              >
                <Radio className={`w-3 h-3 ${connected ? 'animate-pulse' : ''}`} />
                {connected ? 'Live' : 'Connecting'}
              </div>

              <NotificationBell />
              {actions}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
