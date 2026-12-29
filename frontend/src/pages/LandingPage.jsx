import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Sparkles,
  GitCompareArrows,
  MapPin,
  Users,
  Bell,
  ArrowRight,
  AlertTriangle,
  Languages,
  Building2,
  Activity,
  CheckCircle2,
  Clock,
  Eye,
  Menu,
  X,
  Radio,
  Layers,
  Zap,
  Shield,
  FileCheck2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { IncidentMap } from '../components/IncidentMap';
import { api } from '../lib/api';
import { SAFETY_DISCLAIMER } from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { getRoleHome } from '../components/ProtectedRoute';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Platform', href: '#platform' },
  { label: 'How It Works', href: '#how-it-works' },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    icon: AlertTriangle,
    title: 'Citizen Reports Incident',
    desc: 'Submit text, photos, short video, and GPS or manual pin in English or Hindi.',
  },
  {
    num: '02',
    icon: Sparkles,
    title: 'AI Analyses the Report',
    desc: 'Groq AI suggests category, preliminary severity, hazards, and missing details.',
  },
  {
    num: '03',
    icon: GitCompareArrows,
    title: 'Duplicate & Location Check',
    desc: 'Geospatial proximity, timing, and text similarity flag related reports for review.',
  },
  {
    num: '04',
    icon: ShieldCheck,
    title: 'Admin Verifies & Assigns',
    desc: 'Authorized admins verify facts, approve priority, and assign vetted responders.',
  },
  {
    num: '05',
    icon: Activity,
    title: 'Real-Time Tracking',
    desc: 'Live Socket.IO updates track progress from acceptance through resolution.',
  },
];

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: 'AI Incident Intelligence',
    desc: 'Structured triage with category classification, preliminary severity estimation, hazard extraction, and explainable rationale.',
    bullets: ['Category classification', 'Severity estimation', 'Structured incident extraction'],
  },
  {
    icon: MapPin,
    title: 'Geospatial Intelligence',
    desc: 'Clustered Leaflet + OpenStreetMap view showing stored coordinates only, with risk clustering and hybrid duplicate checks.',
    bullets: ['Location-based visualization', 'Geographic filtering', 'Duplicate detection'],
  },
  {
    icon: Users,
    title: 'Emergency Response Coordination',
    desc: 'End-to-end volunteer assignment lifecycle with acceptance, arrival, progress updates, and non-destructive reassignments.',
    bullets: ['Volunteer assignment', 'Responder progress tracking', 'Reassignment workflows'],
  },
  {
    icon: Languages,
    title: 'Multilingual Citizen Experience',
    desc: 'Built-in English and Hindi switching, voice-enabled reporting where browsers support it, and accessible keyboard navigation.',
    bullets: ['Hindi & English UI', 'Voice-enabled reporting', 'Accessible interfaces'],
  },
  {
    icon: Building2,
    title: 'Department & Resource Coordination',
    desc: 'Internal coordination units, verified community facility directory, and structured escalation workflows for administrators.',
    bullets: ['Department operations', 'Verified resource directory', 'Escalation workflows'],
  },
  {
    icon: Bell,
    title: 'Live Command Center',
    desc: 'Real-time operational monitoring with incident analytics, SLA aging metrics, audit trails, and Socket.IO alerts.',
    bullets: ['Incident analytics', 'Real-time notifications', 'Operational monitoring'],
  },
];

const WHY_POINTS = [
  {
    icon: Zap,
    title: 'Faster incident information processing',
    desc: 'Structured AI summaries and normalized English/Hindi triage cut down manual reading time on incoming reports.',
  },
  {
    icon: Users,
    title: 'Better citizen-to-responder coordination',
    desc: 'Role-based portals connect reporters, community responders, and command admins over one live event timeline.',
  },
  {
    icon: Layers,
    title: 'Geographic awareness',
    desc: 'Stored coordinates, DBSCAN clusters, and verified map layers surface emerging hotspots without fabricating locations.',
  },
  {
    icon: FileCheck2,
    title: 'Transparent incident lifecycle',
    desc: 'Every verification decision, rejection reason, priority override, and reassignment is recorded in an audit log.',
  },
  {
    icon: Shield,
    title: 'Human oversight and accountability',
    desc: 'AI outputs are always labelled preliminary and never auto-verify reports or claim unconfirmed emergency dispatch.',
  },
];

// Clearly labelled illustrative fallback rows shown ONLY when no public verified incidents are loaded yet
const ILLUSTRATIVE_PREVIEW_INCIDENTS = [
  {
    reportId: 'DEMO-01',
    title: 'Waterlogging near Sector 12 Underpass',
    category: 'Flood',
    severity: 'High',
    incidentStatus: 'Under Review',
    isIllustrative: true,
  },
  {
    reportId: 'DEMO-02',
    title: 'Fallen tree obstructing arterial lane',
    category: 'Fallen tree',
    severity: 'Medium',
    incidentStatus: 'Assigned',
    isIllustrative: true,
  },
  {
    reportId: 'DEMO-03',
    title: 'Exposed roadside electrical cable',
    category: 'Infrastructure damage',
    severity: 'Critical',
    incidentStatus: 'Verified',
    isIllustrative: true,
  },
];

const SEVERITY_STYLES = {
  Critical: 'bg-red-500/20 text-red-200 border-red-400/40',
  High: 'bg-orange-500/20 text-orange-200 border-orange-400/40',
  Medium: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  Low: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
};

export const LandingPage = () => {
  const { isAuthenticated, user } = useAuth();
  const [publicIncidents, setPublicIncidents] = useState([]);
  const [aiMode, setAiMode] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    api
      .get('/incidents/public')
      .then((res) => setPublicIncidents(res.data.incidents || []))
      .catch(() => {});
    api
      .get('/ai/status')
      .then((res) => setAiMode(res.data.ai?.mode || ''))
      .catch(() => {});
  }, []);

  const hasLiveVerified = publicIncidents.length > 0;
  const previewRows = hasLiveVerified
    ? publicIncidents.slice(0, 3)
    : ILLUSTRATIVE_PREVIEW_INCIDENTS;
  const reportDestination = isAuthenticated ? '/citizen/report' : '/register';

  const criticalCount = previewRows.filter((i) => i.severity === 'Critical').length;
  const highCount = previewRows.filter((i) => i.severity === 'High').length;

  return (
    <div id="home" className="min-h-screen bg-[#F4F7FB] text-[#0F172A] flex flex-col overflow-x-hidden">
      {/* Sticky Navigation Bar */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="shrink-0 focus:outline-none">
            <Logo />
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#0F172A] transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link to={getRoleHome(user?.role)}>
                <Button variant="primary" size="sm">
                  Open {user?.role} Portal
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="secondary" size="sm">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button variant="emergency" size="sm">
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-100"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg">
            <nav className="flex flex-col gap-2" aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-100"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
              {isAuthenticated ? (
                <Link to={getRoleHome(user?.role)} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Open {user?.role} Portal
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="white" className="w-full">Sign In</Button>
                  </Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="emergency" className="w-full">
                      Get Started
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-[#071426] via-[#0B1B30] to-[#10243B] text-white border-b border-white/10 overflow-hidden">
        {/* Subtle grid accent */}
        <div
          className="pointer-events-none absolute inset-0 cs-intel-grid opacity-70"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/5 border border-[#22D3C5]/35 px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide text-[#22D3C5]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>ATOM AI HACKATHON BUILD SPRINT</span>
              <span className="text-slate-400">|</span>
              <span className="text-slate-200 font-medium">AI-POWERED EMERGENCY INTELLIGENCE</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight leading-[1.1] text-white">
              Intelligence That Strengthens{' '}
              <span className="bg-gradient-to-r from-[#22D3C5] via-[#3185FF] to-[#22D3C5] bg-clip-text text-transparent">
                Emergency Response.
              </span>
            </h1>

            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              CivicShield AI connects citizens, emergency responders and command administrators
              through AI-powered incident intelligence, geospatial coordination and real-time
              emergency response.
            </p>

            {/* Three High-Contrast CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={reportDestination}>
                <Button variant="emergency" size="lg">
                  <AlertTriangle className="w-4 h-4" />
                  Report an Emergency
                </Button>
              </Link>
              <Link to={isAuthenticated ? getRoleHome(user?.role) : '/admin/login'}>
                <Button variant="white" size="lg">
                  Explore Command Center
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <a href="#platform">
                <Button variant="darkOutline" size="lg">
                  Explore Platform
                </Button>
              </a>
            </div>

            {/* Trust Indicators */}
            <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-slate-300 border-t border-white/10">
              {[
                'AI-Powered Incident Analysis',
                'Real-Time Coordination',
                'Human-Verified Response',
              ].map((label) => (
                <div key={label} className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#22D3C5] shrink-0" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Column: Emergency Command Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="rounded-2xl bg-[#0F1B38]/95 border border-white/15 shadow-2xl overflow-hidden">
              {/* Preview Top Bar */}
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0B1530]/80">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22D3C5] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#22D3C5]" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-white">
                    Live Operations
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border ${
                      hasLiveVerified
                        ? 'bg-[#22D3C5]/15 text-[#22D3C5] border-[#22D3C5]/40'
                        : 'bg-amber-500/15 text-amber-200 border-amber-400/40'
                    }`}
                  >
                    {hasLiveVerified ? 'Live Verified Feed' : 'Illustrative Demo'}
                  </span>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* Summary Counters */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Shown</p>
                    <p className="text-xl font-bold text-white mt-0.5">{previewRows.length}</p>
                  </div>
                  <div className="rounded-xl bg-red-500/10 border border-red-400/25 p-3">
                    <p className="text-[10px] uppercase tracking-wider text-red-200">Critical</p>
                    <p className="text-xl font-bold text-red-100 mt-0.5">{criticalCount}</p>
                  </div>
                  <div className="rounded-xl bg-orange-500/10 border border-orange-400/25 p-3">
                    <p className="text-[10px] uppercase tracking-wider text-orange-200">High</p>
                    <p className="text-xl font-bold text-orange-100 mt-0.5">{highCount}</p>
                  </div>
                </div>

                {/* Illustrative Map / Coordinate Strip */}
                <div className="relative rounded-xl border border-white/10 bg-[#0B1530] p-3.5 overflow-hidden">
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 22% 45%, #22D3C5 0, transparent 28%), radial-gradient(circle at 72% 35%, #EF4444 0, transparent 24%), radial-gradient(circle at 55% 75%, #F59E0B 0, transparent 22%)',
                    }}
                    aria-hidden="true"
                  />
                  <div className="relative flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#22D3C5]" />
                        Geospatial Operations View
                      </p>
                      <p className="text-[10px] text-slate-300 mt-0.5">
                        {hasLiveVerified
                          ? `${publicIncidents.length} verified incident(s) with stored coordinates`
                          : 'Illustrative preview — real verified pins appear on map below'}
                      </p>
                    </div>
                    <a
                      href="#live-map"
                      className="text-[11px] font-semibold text-[#22D3C5] hover:underline whitespace-nowrap"
                    >
                      View map →
                    </a>
                  </div>
                </div>

                {/* Recent Incident Activity */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5 text-[#22D3C5]" />
                      Recent Incident Activity
                    </span>
                    <span className="text-slate-400">
                      AI: {aiMode === 'groq' ? 'Groq Active' : 'Fallback Ready'}
                    </span>
                  </div>

                  {previewRows.map((item) => (
                    <div
                      key={item.reportId}
                      className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-[#22D3C5]">
                            {item.reportId}
                          </span>
                          {item.isIllustrative && (
                            <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/30">
                              Demo
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-white truncate mt-0.5">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {item.category} · {item.incidentStatus}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.Medium
                        }`}
                      >
                        {item.severity}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Response Workflow Progress */}
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Verification Workflow Progress</span>
                    <span className="text-[#22D3C5] font-semibold">Human-in-the-loop</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {['Report', 'AI', 'Verify', 'Assign', 'Track'].map((step, idx) => (
                      <div key={step} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            idx < 3 ? 'bg-[#22D3C5]' : idx === 3 ? 'bg-[#22D3C5]/50' : 'bg-white/15'
                          }`}
                        />
                        <p className="text-[9px] text-center text-slate-300">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 5-Step Emergency Workflow */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 w-full scroll-mt-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-teal-600 mb-2">
            How It Works
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            From citizen report to coordinated resolution
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-2">
            A structured five-step pipeline combining AI speed with mandatory human verification.
          </p>
        </div>

        <div className="relative grid grid-cols-1 md:grid-cols-5 gap-5">
          {/* Desktop connecting line */}
          <div
            className="hidden md:block absolute top-9 left-[10%] right-[10%] h-0.5 bg-gradient-to-r from-[#22D3C5]/40 via-[#16B8A6] to-[#0B1530]/30"
            aria-hidden="true"
          />

          {WORKFLOW_STEPS.map(({ num, icon: Icon, title, desc }, idx) => (
            <motion.div
              key={num}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              className="relative bg-white rounded-2xl border border-slate-200 p-5 shadow-card hover:shadow-elevated transition-shadow flex flex-col items-start md:items-center md:text-center"
            >
              <div className="relative z-10 w-12 h-12 rounded-xl bg-[#0B1530] text-[#22D3C5] flex items-center justify-center shadow-sm mb-4">
                <Icon className="w-5 h-5" />
                <span className="absolute -top-2 -right-2 rounded-full bg-[#22D3C5] text-[#0B1530] text-[10px] font-extrabold px-1.5 py-0.5">
                  {num}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
              <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5 max-w-3xl mx-auto">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            AI assessments support human decision-making. Emergency incidents require authorized
            verification and response.
          </p>
        </div>
      </section>

      {/* Platform Capabilities */}
      <section id="platform" className="bg-white border-y border-slate-200 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 w-full">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600 mb-2">
              Platform Capabilities
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Built for modern civic emergency intelligence
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-2">
              Six integrated modules powered by React, Express, MongoDB Atlas, Socket.IO, Leaflet, and Groq AI.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CAPABILITIES.map(({ icon: Icon, title, desc, bullets }, idx) => (
              <motion.article
                key={title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
                className="group rounded-2xl border border-slate-200 bg-[#F4F7FB]/60 hover:bg-white p-6 shadow-card hover:shadow-elevated hover:-translate-y-0.5 transition-all flex flex-col"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0B1530] text-[#22D3C5] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A]">{title}</h3>
                <p className="text-xs sm:text-sm text-[#64748B] mt-2 leading-relaxed flex-1">
                  {desc}
                </p>
                <ul className="mt-4 pt-4 border-t border-slate-200 space-y-1.5">
                  {bullets.map((b) => (
                    <li key={b} className="text-xs text-slate-700 flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Why CivicShield AI */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-teal-600 mb-2">
                Why CivicShield AI
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Engineered for clarity under pressure
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] mt-2">
                Every workflow keeps citizen reports, AI recommendations, and administrator-verified
                facts cleanly separated.
              </p>
            </div>

            <div className="space-y-3.5">
              {WHY_POINTS.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 rounded-xl bg-white border border-slate-200 p-4 shadow-card"
                >
                  <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-gradient-to-br from-[#0B1530] to-[#111F3D] text-white p-6 sm:p-8 shadow-elevated border border-white/10 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-[#22D3C5]">
                  Trust & Transparency Architecture
                </span>
                <Eye className="w-4 h-4 text-[#22D3C5]" />
              </div>

              <div className="space-y-3">
                {[
                  {
                    badge: 'Citizen Original',
                    text: 'Descriptions, photos, and stored GPS coordinates are preserved verbatim without silent modification.',
                    cls: 'border-slate-500/40 bg-white/5 text-slate-200',
                  },
                  {
                    badge: 'AI Preliminary',
                    text: 'Groq classifications, duplicate scores, and priority suggestions are flagged as unverified recommendations.',
                    cls: 'border-[#22D3C5]/40 bg-[#22D3C5]/10 text-[#99ECE0]',
                  },
                  {
                    badge: 'Admin Verified',
                    text: 'Official status, rejection reasons, priority approvals, and responder assignments are audit-logged by humans.',
                    cls: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200',
                  },
                ].map((layer) => (
                  <div key={layer.badge} className={`rounded-xl border p-4 ${layer.cls}`}>
                    <p className="text-[11px] font-bold uppercase tracking-wider">{layer.badge}</p>
                    <p className="text-xs mt-1 text-slate-200 leading-relaxed">{layer.text}</p>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <Clock className="w-4 h-4 text-[#22D3C5] shrink-0" />
                  <span>Full audit history & timestamps</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Languages className="w-4 h-4 text-[#22D3C5] shrink-0" />
                  <span>English & Hindi citizen portal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Verified Incident Map */}
      <section id="live-map" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 w-full scroll-mt-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600 mb-1">
              Live Map Preview
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              Public Verified Incidents Map
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Administrator-verified reports with stored coordinates ({publicIncidents.length} shown).
            </p>
          </div>
          <Link to={reportDestination}>
            <Button variant="white" size="sm">
              Sign up to report →
            </Button>
          </Link>
        </div>
        <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-card bg-white p-2">
          <IncidentMap incidents={publicIncidents} height="400px" showFilters autoLocate={false} />
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 w-full">
        <div className="rounded-3xl bg-gradient-to-r from-[#0B1530] via-[#111F3D] to-[#0B1530] text-white px-6 py-12 sm:px-12 sm:py-16 text-center shadow-elevated border border-white/10">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Every Second Matters. Every Community Counts.
          </h2>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto mt-3 leading-relaxed">
            Help build a safer, more responsive community with intelligent emergency coordination.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
            <Link to={reportDestination}>
              <Button variant="emergency" size="lg">
                <AlertTriangle className="w-4 h-4" />
                Report an Incident
              </Button>
            </Link>
            <Link to={isAuthenticated ? getRoleHome(user?.role) : '/register'}>
              <Button variant="white" size="lg">
                {isAuthenticated ? 'Open Portal' : 'Get Started'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <Logo />
              <p className="text-xs sm:text-sm text-[#64748B] max-w-sm leading-relaxed">
                AI-powered hyperlocal emergency intelligence connecting citizens, community
                responders, and command administrators with transparent human oversight.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Platform</p>
              <ul className="space-y-2 text-xs sm:text-sm text-[#64748B]">
                <li><a href="#home" className="hover:text-[#0F172A]">Home</a></li>
                <li><a href="#platform" className="hover:text-[#0F172A]">Platform Capabilities</a></li>
                <li><a href="#how-it-works" className="hover:text-[#0F172A]">How It Works</a></li>
                <li><a href="#live-map" className="hover:text-[#0F172A]">Public Verified Map</a></li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Citizen Resources
              </p>
              <ul className="space-y-2 text-xs sm:text-sm text-[#64748B]">
                <li><Link to={reportDestination} className="hover:text-[#0F172A]">Report an Emergency</Link></li>
                <li><Link to={isAuthenticated ? '/citizen/sos' : '/register'} className="hover:text-[#0F172A]">Emergency SOS Guide</Link></li>
                <li><Link to="/login" className="hover:text-[#0F172A]">Sign In</Link></li>
                <li><Link to="/register" className="hover:text-[#0F172A]">Create Account</Link></li>
              </ul>
            </div>
          </div>

          <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
            <p>{SAFETY_DISCLAIMER}</p>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>© {new Date().getFullYear()} CivicShield AI — Intelligence for Safer Communities</span>
            <span>Built for ATOM AI Hackathon Build Sprint</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
