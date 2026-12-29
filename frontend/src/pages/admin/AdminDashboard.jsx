import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  Flame,
  CheckCircle2,
  Users,
  Bot,
  ArrowRight,
  FileBarChart2,
  FileText,
  Sparkles,
  Bell,
  Radio,
  ShieldCheck,
  Building2,
  Activity,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { Layout } from '../../components/Layout';
import { Card, StatCard, Skeleton, EmptyState } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentMap } from '../../components/IncidentMap';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { AiAssistantDrawer } from '../../components/AiAssistantDrawer';
import { useDemo } from '../../context/DemoContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';
import { SEVERITY_COLORS } from '../../lib/constants';
import { formatRelativeTime, formatDateTime } from '../../lib/formatters';

const CATEGORY_PALETTE = ['#10243B', '#22D3C5', '#EF4444', '#F59E0B', '#3185FF', '#8B5CF6', '#64748B'];

const QUICK_LINKS = [
  { to: '/admin/situation-room', label: 'Situation Room', icon: Radio },
  { to: '/admin/incidents', label: 'Verification Queue', icon: AlertTriangle },
  { to: '/admin/volunteers', label: 'Responder Ops', icon: ShieldCheck },
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
  { to: '/risk-intelligence', label: 'Risk Intelligence', icon: Activity },
  { to: '/admin/sla', label: 'SLA Monitor', icon: Clock },
];

export const AdminDashboard = () => {
  const { includeDemo } = useDemo();
  const { socket, connected } = useSocket();
  const toast = useToast();

  const [stats, setStats] = useState(null);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [mapIncidents, setMapIncidents] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [activeAlertCount, setActiveAlertCount] = useState(0);
  const [analytics, setAnalytics] = useState({ bySeverity: [], byCategory: [], byStatus: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selected, setSelected] = useState(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [sitrep, setSitrep] = useState('');
  const [sitrepLoading, setSitrepLoading] = useState(false);
  const [priorityQueue, setPriorityQueue] = useState([]);

  const generateSitrep = async () => {
    setSitrepLoading(true);
    try {
      const { data } = await api.post('/ai/situation-report', { includeDemo });
      setSitrep(data.sitrep || '');
      toast.success('Daily Situation Report generated from live records.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSitrepLoading(false);
    }
  };

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const qs = `?includeDemo=${includeDemo}`;
      const [dash, incRes, anRes, facRes, pqRes, alertRes] = await Promise.all([
        api.get(`/admin/dashboard${qs}`),
        api.get(`/admin/incidents${qs}&limit=100`),
        api.get(`/admin/analytics${qs}`),
        api.get(`/facilities${qs}`).catch(() => ({ data: { facilities: [] } })),
        api.get(`/admin/priority-queue${qs}`).catch(() => ({ data: { queue: [] } })),
        api.get(`/risk/alerts${qs}`).catch(() => ({ data: { alerts: [] } })),
      ]);
      setStats(dash.data.stats);
      setRecentIncidents(dash.data.recentIncidents || []);
      setRecentLogs(dash.data.recentAuditLogs || []);
      setMapIncidents(incRes.data.incidents || []);
      setAnalytics(anRes.data.analytics || { bySeverity: [], byCategory: [], byStatus: [] });
      setFacilities(facRes.data.facilities || []);
      setPriorityQueue(pqRes.data.queue || []);
      setActiveAlertCount(
        (alertRes.data.alerts || []).filter((a) => a.status !== 'dismissed').length
      );
      setLastUpdated(new Date());
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to load command centre data.');
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [includeDemo, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = () => load();
    socket.on('incident:new', onRefresh);
    socket.on('incident:updated', onRefresh);
    socket.on('assignment:updated', onRefresh);
    socket.on('risk:alert', onRefresh);
    return () => {
      socket.off('incident:new', onRefresh);
      socket.off('incident:updated', onRefresh);
      socket.off('assignment:updated', onRefresh);
      socket.off('risk:alert', onRefresh);
    };
  }, [socket, load]);

  // Compute genuine 7-day trend solely from stored createdAt timestamps
  const trend7d = useMemo(() => {
    const buckets = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      buckets.push({
        key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count: 0,
      });
    }
    const indexByKey = new Map(buckets.map((b, i) => [b.key, i]));
    for (const inc of mapIncidents) {
      if (!inc.createdAt) continue;
      const key = new Date(inc.createdAt).toISOString().slice(0, 10);
      const idx = indexByKey.get(key);
      if (idx !== undefined) buckets[idx].count += 1;
    }
    return buckets;
  }, [mapIncidents]);

  const hasTrendData = trend7d.some((d) => d.count > 0);

  return (
    <Layout
      title="Admin Command Centre"
      subtitle="Real-time monitoring, verification, responder coordination, and AI intelligence."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="white" size="sm" loading={sitrepLoading} onClick={generateSitrep}>
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">SITREP</span>
          </Button>
          <Button variant="teal" size="sm" onClick={() => setAssistantOpen(true)}>
            <Bot className="w-4 h-4" />
            <span className="hidden sm:inline">AI Copilot</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Enterprise Operational Status Strip */}
        <section className="cs-command-strip rounded-2xl border px-5 py-4 text-[#F8FAFC] shadow-elevated flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#22D3C5]">
                <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[#10B981] animate-pulse' : 'bg-[#F59E0B]'}`} />
                {connected ? 'Operational Link Active' : 'Socket Reconnecting'}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-300">
                Data Scope: <b className="text-white">{includeDemo ? 'All Records (Includes Demo)' : 'Real Records Only'}</b>
              </span>
              {lastUpdated && (
                <>
                  <span className="text-slate-500 hidden sm:inline">•</span>
                  <span className="text-slate-400 hidden sm:inline font-mono text-[11px]">
                    Synced {formatDateTime(lastUpdated)}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-300">
              All KPIs, charts, and map pins reflect live MongoDB records. AI triage remains advisory pending human verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 transition-colors"
              >
                <Icon className="w-3.5 h-3.5 text-[#22D3C5]" />
                {label}
              </Link>
            ))}
          </div>
        </section>

        {/* Error State */}
        {loadError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-800">
            <span className="font-medium">{loadError}</span>
            <Button size="sm" variant="white" onClick={load}>
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </Button>
          </div>
        )}

        {/* KPI Cards */}
        {loading || !stats ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatCard
              label="Total Incidents"
              value={stats.totalIncidents}
              icon={FileBarChart2}
              accent="blue"
              helper={`${stats.newReportsToday ?? 0} new today`}
            />
            <StatCard
              label="Critical Open"
              value={stats.criticalIncidents}
              icon={Flame}
              accent="red"
              helper={`${stats.highPriorityIncidents ?? 0} high open`}
            />
            <StatCard
              label="Pending Review"
              value={stats.pendingVerification}
              icon={Clock}
              accent="amber"
              helper={`${stats.rejectedIncidents ?? 0} rejected`}
            />
            <StatCard
              label="Active Responders"
              value={stats.activeVolunteers}
              icon={Users}
              accent="navy"
              helper={`${stats.activeAssignments ?? stats.pendingAssignments ?? 0} active tasks`}
            />
            <StatCard
              label="Resolved"
              value={stats.resolvedIncidents}
              icon={CheckCircle2}
              accent="emerald"
              helper={`${stats.verifiedIncidents ?? 0} verified total`}
            />
            <StatCard
              label="Active Alerts"
              value={activeAlertCount}
              icon={Bell}
              accent="orange"
              helper="Risk alert engine"
            />
          </div>
        )}

        {/* Map + Recent Incident Feed */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8">
            <IncidentMap
              incidents={mapIncidents}
              facilities={facilities}
              height="460px"
              showFilters
              allowUnverifiedToggle
              onSelectIncident={(inc) => setSelected(inc)}
            />
          </div>

          <Card className="xl:col-span-4 flex flex-col overflow-hidden max-h-[580px]">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
              <div>
                <h3 className="text-sm font-bold text-navy-800">Recent Incident Feed</h3>
                <p className="text-[11px] text-slate-500">Live updates via Socket.IO</p>
              </div>
              <Link
                to="/admin/incidents"
                className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
              >
                Manage <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {loading ? (
                <div className="p-4 space-y-3">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              ) : recentIncidents.length === 0 ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="No incidents recorded"
                  description="Submitted citizen and SOS reports will appear here automatically."
                />
              ) : (
                recentIncidents.map((inc) => (
                  <button
                    key={inc._id}
                    type="button"
                    onClick={() => setSelected(inc)}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-navy-800 leading-snug line-clamp-2">
                        {inc.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                        {formatRelativeTime(inc.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                      <VerificationBadge status={inc.verificationStatus} />
                      {inc.isDemo && <DemoTag />}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {inc.reportId} • {inc.category}
                    </p>
                  </button>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Daily Situation Report (when generated) */}
        {sitrep && (
          <Card className="p-5 border-teal-200 bg-teal-50/35 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> AI-Generated Daily Situation Report (Grounded in Live DB)
              </h3>
              <button onClick={() => setSitrep('')} className="text-xs text-slate-500 hover:text-navy-800">
                Dismiss
              </button>
            </div>
            <div className="text-xs text-navy-800 whitespace-pre-wrap leading-relaxed">{sitrep}</div>
          </Card>
        )}

        {/* Priority Verification Queue */}
        {priorityQueue.length > 0 && (
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-navy-800">Priority Verification Queue</h3>
              <Link to="/risk-intelligence" className="text-xs font-semibold text-teal-700 hover:underline">
                View Civic Risk Intelligence →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {priorityQueue.slice(0, 3).map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className="text-left rounded-xl border border-slate-200 hover:border-teal-400 p-3.5 bg-slate-50 space-y-1 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-navy-800">{item.reportId}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0B1B30] text-[#22D3C5]">
                      Score {item.priorityScore}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-navy-800 truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-500 truncate">{item.criteria.join(' • ')}</p>
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Data Visualization Suite (Loading + Empty + Real DB Charts) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-navy-800">7-Day Incident Trend</h3>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Real Timestamps
              </span>
            </div>
            {loading ? (
              <Skeleton className="h-56" />
            ) : !hasTrendData ? (
              <EmptyState title="No reports in the last 7 days" description="Trend lines populate automatically from stored incident timestamps." />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend7d}>
                    <defs>
                      <linearGradient id="csTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3185FF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3185FF" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="count" stroke="#3185FF" strokeWidth={2.5} fill="url(#csTrendFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Severity Distribution</h3>
            {loading ? (
              <Skeleton className="h-56" />
            ) : !analytics.bySeverity?.length ? (
              <EmptyState title="No severity data yet" description="Chart renders once incident records exist." />
            ) : (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.bySeverity}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {analytics.bySeverity.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={SEVERITY_COLORS[entry.name]?.hex || '#64748B'}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-3 mt-1 text-xs">
                  {analytics.bySeverity.map((entry) => (
                    <span key={entry.name} className="inline-flex items-center gap-1.5 text-slate-600">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: SEVERITY_COLORS[entry.name]?.hex || '#64748B' }}
                      />
                      {entry.name}: <b>{entry.count}</b>
                    </span>
                  ))}
                </div>
              </>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Incidents by Category</h3>
            {loading ? (
              <Skeleton className="h-60" />
            ) : !analytics.byCategory?.length ? (
              <EmptyState title="No category breakdown yet" description="Chart renders once incident records exist." />
            ) : (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.byCategory} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                      {analytics.byCategory.map((e, idx) => (
                        <Cell key={e.name} fill={CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Response Lifecycle Analytics</h3>
            {loading ? (
              <Skeleton className="h-60" />
            ) : !analytics.byStatus?.length ? (
              <EmptyState title="No lifecycle metrics yet" description="Chart renders once incident records exist." />
            ) : (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.byStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={52} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#22D3C5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        {/* Recent Administrative Activity */}
        {recentLogs.length > 0 && (
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-navy-800">Recent Administrative Activity</h3>
              <Link to="/admin/audit-logs" className="text-xs font-semibold text-teal-700 hover:underline">
                Full Audit Log →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {recentLogs.slice(0, 6).map((log) => (
                <div key={log._id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-navy-800">{log.action}</span>
                    {log.reportId && <span className="ml-1.5 text-teal-700 font-mono">{log.reportId}</span>}
                    <p className="text-[10px] text-slate-500 truncate mt-0.5">{log.adminName}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0 font-mono">{formatRelativeTime(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      <IncidentDetailModal
        incident={selected}
        onClose={() => setSelected(null)}
        onRefresh={(updated) => {
          if (updated) setSelected(updated);
          load();
        }}
        footer={
          selected && (
            <div className="flex justify-end">
              <Link to={`/admin/incidents?focus=${selected._id}`}>
                <Button variant="primary" size="sm">Open in Incident Manager →</Button>
              </Link>
            </div>
          )
        }
      />

      <AiAssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
    </Layout>
  );
};
