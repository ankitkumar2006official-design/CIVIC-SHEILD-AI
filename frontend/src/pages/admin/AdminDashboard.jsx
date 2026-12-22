import React, { useEffect, useState, useCallback } from 'react';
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
} from 'recharts';
import { Layout } from '../../components/Layout';
import { Card, StatCard, Skeleton } from '../../components/ui/Card';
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
import { formatRelativeTime } from '../../lib/formatters';

const CATEGORY_PALETTE = ['#101B35', '#16B8A6', '#E5484D', '#F97316', '#3B82F6', '#8B5CF6', '#64748B'];

export const AdminDashboard = () => {
  const { includeDemo } = useDemo();
  const { socket } = useSocket();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [mapIncidents, setMapIncidents] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [analytics, setAnalytics] = useState({ bySeverity: [], byCategory: [], byStatus: [] });
  const [loading, setLoading] = useState(true);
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
    try {
      const qs = `?includeDemo=${includeDemo}`;
      const [dash, incRes, anRes, facRes, pqRes] = await Promise.all([
        api.get(`/admin/dashboard${qs}`),
        api.get(`/admin/incidents${qs}&limit=100`),
        api.get(`/admin/analytics${qs}`),
        api.get(`/facilities${qs}`).catch(() => ({ data: { facilities: [] } })),
        api.get(`/admin/priority-queue${qs}`).catch(() => ({ data: { queue: [] } })),
      ]);
      setStats(dash.data.stats);
      setRecentIncidents(dash.data.recentIncidents || []);
      setRecentLogs(dash.data.recentAuditLogs || []);
      setMapIncidents(incRes.data.incidents || []);
      setAnalytics(anRes.data.analytics || { bySeverity: [], byCategory: [], byStatus: [] });
      setFacilities(facRes.data.facilities || []);
      setPriorityQueue(pqRes.data.queue || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load command centre data.'));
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
    return () => {
      socket.off('incident:new', onRefresh);
      socket.off('incident:updated', onRefresh);
      socket.off('assignment:updated', onRefresh);
    };
  }, [socket, load]);

  return (
    <Layout
      title="Admin Command Centre"
      subtitle="Real-time monitoring, verification, volunteer coordination, and AI intelligence."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" loading={sitrepLoading} onClick={generateSitrep}>
            <FileText className="w-4 h-4" />
            SITREP
          </Button>
          <Button variant="teal" size="sm" onClick={() => setAssistantOpen(true)}>
            <Bot className="w-4 h-4" />
            AI Copilot
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* KPIs */}
        {loading || !stats ? (
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatCard
              label="Total Incidents"
              value={stats.totalIncidents}
              icon={FileBarChart2}
              accent="navy"
              helper={`${stats.newReportsToday ?? 0} new today`}
            />
            <StatCard
              label="Pending Review"
              value={stats.pendingVerification}
              icon={Clock}
              accent="amber"
              helper={`${stats.rejectedIncidents ?? 0} rejected`}
            />
            <StatCard
              label="Critical"
              value={stats.criticalIncidents}
              icon={Flame}
              accent="red"
            />
            <StatCard
              label="Verified"
              value={stats.verifiedIncidents ?? 0}
              icon={AlertTriangle}
              accent="orange"
              helper={`${stats.highPriorityIncidents ?? 0} high open`}
            />
            <StatCard
              label="Resolved"
              value={stats.resolvedIncidents}
              icon={CheckCircle2}
              accent="teal"
            />
            <StatCard
              label="Active Tasks"
              value={stats.activeAssignments ?? stats.pendingAssignments ?? 0}
              icon={Users}
              accent="slate"
              helper={`${stats.activeVolunteers} volunteers`}
            />
          </div>
        )}

        {/* Map + Recent Feed */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8">
            <IncidentMap
              incidents={mapIncidents}
              facilities={facilities}
              height="440px"
              showFilters
              allowUnverifiedToggle
              onSelectIncident={(inc) => setSelected(inc)}
            />
          </div>

          <Card className="xl:col-span-4 flex flex-col overflow-hidden max-h-[530px]">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-navy-800">Recent Incident Feed</h3>
              <Link
                to="/admin/incidents"
                className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
              >
                Manage <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {recentIncidents.map((inc) => (
                <button
                  key={inc._id}
                  onClick={() => setSelected(inc)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-navy-800 leading-snug line-clamp-2">
                      {inc.title}
                    </p>
                    <span className="text-[10px] text-slate-400 shrink-0">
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
              ))}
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

        {/* Priority Queue */}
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
                <div key={log._id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-navy-800">{log.action}</span>
                    {log.reportId && <span className="ml-1.5 text-teal-700 font-mono">{log.reportId}</span>}
                    <p className="text-[10px] text-slate-500 truncate">{log.adminName}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">{formatRelativeTime(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Priority Queue */}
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
                  onClick={() => setSelected(item)}
                  className="text-left rounded-lg border border-slate-200 hover:border-teal-400 p-3 bg-slate-50 space-y-1 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-navy-800">{item.reportId}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-navy-800 text-teal-400">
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

        {/* Analytics Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Severity Distribution</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.bySeverity}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={78}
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
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Incidents by Category</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byCategory} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {analytics.byCategory.map((e, idx) => (
                      <Cell key={e.name} fill={CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Lifecycle Status Analytics</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={50} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#16B8A6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <IncidentDetailModal
        incident={selected}
        onClose={() => setSelected(null)}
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
