import React, { useState } from 'react';
import { NavLink, useNavigate, Link, useLocation } from 'react-router-dom';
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
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Building2,
  CloudRain,
  BarChart3,
  PhoneCall,
  ChevronRight,
  Activity,
  Settings,
  GitCompareArrows,
  Clock,
  Globe,
  Search,
} from 'lucide-react';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { useAuth, portalFromRole } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useDemo } from '../context/DemoContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';

const NAV_BY_ROLE = {
  citizen: [
    { to: '/citizen', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/citizen/sos', label: 'Emergency SOS', icon: PhoneCall },
    { to: '/citizen/report', label: 'Report Emergency', icon: AlertTriangle },
    { to: '/citizen/my-reports', label: 'My Reports', icon: FileText },
    { to: '/citizen/nearby', label: 'GIS Hazard Map', icon: MapPin },
    { to: '/risk-intelligence', label: 'Risk Intelligence', icon: Activity },
    { to: '/facilities', label: 'Resource Directory', icon: Building2 },
    { to: '/weather', label: 'Weather Intel', icon: CloudRain },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/citizen/profile', label: 'Profile & Settings', icon: User },
  ],
  volunteer: [
    { to: '/volunteer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/volunteer/assignments', label: 'My Assignments', icon: ClipboardList },
    { to: '/citizen/nearby', label: 'GIS Hazard Map', icon: MapPin },
    { to: '/risk-intelligence', label: 'Risk Intelligence', icon: Activity },
    { to: '/facilities', label: 'Resource Directory', icon: Building2 },
    { to: '/weather', label: 'Weather Intel', icon: CloudRain },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/volunteer/profile', label: 'Profile & Skills', icon: User },
  ],
  admin: [
    { to: '/admin', label: 'Command Center', icon: LayoutDashboard, end: true },
    { to: '/admin/incidents', label: 'Incident Verification', icon: AlertTriangle },
    { to: '/admin/sos', label: 'SOS Control Center', icon: PhoneCall },
    { to: '/admin/situation-room', label: 'Situation Room', icon: Radio },
    { to: '/admin/intelligence', label: 'Relationship Graph', icon: GitCompareArrows },
    { to: '/admin/map', label: 'Live GIS Map', icon: MapPin },
    { to: '/admin/volunteers', label: 'Response Management', icon: ShieldCheck },
    { to: '/risk-intelligence', label: 'AI Risk Intelligence', icon: Activity },
    { to: '/admin/users', label: 'Citizen Management', icon: Users },
    { to: '/admin/departments', label: 'Departments', icon: Building2 },
    { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { to: '/admin/sla', label: 'SLA Monitoring', icon: Clock },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: History },
    { to: '/admin/demo', label: 'Demo Mode', icon: FlaskConical },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ],
};

export const Layout = ({ title, subtitle, actions, children }) => {
  const { user, activeRole, availablePortals, switchRole, logout } = useAuth();
  const { connected } = useSocket();
  const { includeDemo, setIncludeDemo } = useDemo();
  const { isDark, toggleTheme } = useTheme();
  const { lang, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [switchingPortal, setSwitchingPortal] = useState(false);

  const roleKey = portalFromRole(activeRole || user?.role);

  const navItems = NAV_BY_ROLE[roleKey] || NAV_BY_ROLE.citizen;
  const crumbs = location.pathname.split('/').filter(Boolean);

  const handlePortalSwitch = async (nextPortal) => {
    if (nextPortal === roleKey || switchingPortal) return;
    setSwitchingPortal(true);
    try {
      await switchRole(nextPortal);
      setSidebarOpen(false);
      navigate(nextPortal === 'admin' ? '/admin' : nextPortal === 'volunteer' ? '/volunteer' : '/citizen');
    } catch {
      // Keep current portal on server rejection
    } finally {
      setSwitchingPortal(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#071426] via-[#0B1B30] to-[#071426] text-[#F8FAFC] border-r border-white/[0.07]">
      <div className="px-4 py-5 border-b border-navy-700/80 flex items-center justify-between">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <Logo dark compact={!isMobile && collapsed} />
        </Link>
        <button
          onClick={() => (isMobile ? setSidebarOpen(false) : setCollapsed((c) => !c))}
          className="text-navy-200 hover:text-white p-1 rounded"
          aria-label={isMobile ? 'Close navigation' : 'Toggle sidebar'}
        >
          {isMobile ? (
            <X className="w-5 h-5" />
          ) : collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {(!collapsed || isMobile) && (
        <div className="px-3 pt-4 pb-2 space-y-2">
          <span className="px-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            {roleKey === 'admin'
              ? 'Command Portal'
              : roleKey === 'volunteer'
              ? 'Responder Portal'
              : 'Citizen Portal'}
          </span>
          {availablePortals.length > 1 && (
            <div className="flex flex-wrap gap-1 px-1" role="group" aria-label="Switch portal">
              {availablePortals.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={switchingPortal}
                  onClick={() => handlePortalSwitch(p)}
                  className={`flex-1 min-w-[60px] rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide border transition-colors ${
                    roleKey === p
                      ? 'bg-[#22D3C5] text-[#071426] border-[#22D3C5]'
                      : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {p === 'admin' ? 'Admin' : p === 'volunteer' ? 'Vol.' : 'Citizen'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 space-y-1 py-2">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={!isMobile && collapsed ? label : undefined}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                !isMobile && collapsed ? 'justify-center' : ''
              } ${
                isActive
                  ? 'bg-[#22D3C5]/15 text-[#22D3C5] border border-[#22D3C5]/40 shadow-sm'
                  : 'text-slate-300 hover:bg-white/[0.08] hover:text-white border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {
              (isMobile || !collapsed) && (
                <span className="truncate">
                  {t(
                    {
                      '/citizen': 'nav.dashboard',
                      '/citizen/sos': 'nav.sos',
                      '/citizen/report': 'nav.report',
                      '/citizen/my-reports': 'nav.myReports',
                      '/citizen/nearby': 'nav.gisMap',
                      '/risk-intelligence': 'nav.risk',
                      '/facilities': 'nav.facilities',
                      '/weather': 'nav.weather',
                      '/notifications': 'nav.notifications',
                      '/citizen/profile': 'nav.profile',
                    }[to] || '',
                    label
                  )}
                </span>
              )
            }
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-navy-700/80 space-y-2.5">
        {(isMobile || !collapsed) && (
          <div className="px-3 py-2.5 rounded-xl bg-white/[0.06] border border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#18B9AE]/20 border border-[#18B9AE]/40 text-[#22D3C5] flex items-center justify-center text-xs font-bold shrink-0">
                {(user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
                <p className="text-[11px] text-slate-300 truncate">{user?.email}</p>
              </div>
              <span className="shrink-0 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-white/10 text-[#22D3C5]">
                {user?.role}
              </span>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-navy-100 hover:text-white hover:bg-emergency-600/90 transition-colors border border-navy-600/60"
        >
          <LogOut className="w-3.5 h-3.5" />
          {(isMobile || !collapsed) && t('signOut', 'Sign Out')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas dark:bg-navy-900 transition-colors">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 z-30 transition-all duration-200 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-navy-950/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-64 max-w-[85vw] h-full shadow-2xl">{sidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-navy-800/95 backdrop-blur border-b border-slate-200 dark:border-navy-700">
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
                <div className="hidden sm:flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                  <span>CivicShield AI</span>
                  {crumbs.map((c, idx) => (
                    <React.Fragment key={idx}>
                      <ChevronRight className="w-2.5 h-2.5" />
                      <span className="truncate">{c.replace('-', ' ')}</span>
                    </React.Fragment>
                  ))}
                </div>
                <h1 className="text-base sm:text-lg font-bold text-navy-800 dark:text-white truncate leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden md:block">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {(user?.accountType === 'hackathon_demo' || user?.isDemo) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                  <FlaskConical className="w-3 h-3" />
                  Demo Account
                </span>
              )}
              {roleKey === 'admin' && (
                <>
                  <Link
                    to="/admin/incidents"
                    title="Search & verify incidents"
                    aria-label="Search incidents"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-[#22D3C5] hover:text-[#0F172A] dark:hover:text-white transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">Search Incidents</span>
                  </Link>
                  <button
                    onClick={() => setIncludeDemo((v) => !v)}
                  className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                    includeDemo
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                    <FlaskConical className="w-3 h-3" />
                    {includeDemo ? 'Demo: Shown' : 'Real Only'}
                  </button>
                </>
              )}

              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-900 p-0.5 text-[11px] font-semibold" role="group" aria-label="Language switcher">
                <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:inline" />
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLanguage(l.code)}
                    className={`px-2 py-1 rounded-md transition-colors ${
                      lang === l.code
                        ? 'bg-navy-800 text-teal-400'
                        : 'text-slate-600 dark:text-slate-300 hover:text-navy-800'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-700 transition-colors"
                aria-label="Toggle dark/light theme"
                title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                  connected
                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
                title={connected ? 'Real-time Socket.IO connected' : 'Real-time connection offline or reconnecting'}
              >
                <Radio className={`w-3 h-3 ${connected ? 'animate-pulse text-teal-600' : 'text-slate-400'}`} />
                {connected ? t('live', 'Live') : 'Offline'}
              </div>

              <NotificationBell />
              {actions}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
