import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  Clock,
  Activity,
  Search,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, StatCard, Skeleton, EmptyState, Modal } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AssignmentBadge, DemoTag } from '../../components/ui/Badge';
import { useDemo } from '../../context/DemoContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/formatters';

export const AdminVolunteersPage = () => {
  const { includeDemo } = useDemo();
  const { socket } = useSocket();
  const toast = useToast();

  const [volunteers, setVolunteers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [samples, setSamples] = useState({});
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [availFilter, setAvailFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [sortBy, setSortBy] = useState('name');

  const [reassignTarget, setReassignTarget] = useState(null);
  const [newVolId, setNewVolId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [v, a, ra] = await Promise.all([
        api.get('/admin/volunteers'),
        api.get(`/admin/assignments?includeDemo=${includeDemo}`),
        api.get(`/admin/response-analytics?includeDemo=${includeDemo}`).catch(() => ({ data: {} })),
      ]);
      setVolunteers(v.data.volunteers || []);
      setAssignments(a.data.assignments || []);
      setAnalytics(ra.data.metrics || null);
      setSamples(ra.data.sampleSizes || {});
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load responder data.'));
    } finally {
      setLoading(false);
    }
  }, [includeDemo, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const events = [
      'assignment:created',
      'assignment:accepted',
      'assignment:declined',
      'assignment:reassigned',
      'assignment:progress',
      'assignment:arrived',
      'assignment:completed',
      'responder:availability',
    ];
    events.forEach((ev) => socket.on(ev, load));
    return () => events.forEach((ev) => socket.off(ev, load));
  }, [socket, load]);

  const allSkills = useMemo(() => {
    const s = new Set();
    volunteers.forEach((v) => (v.skills || []).forEach((sk) => s.add(sk)));
    return [...s].sort();
  }, [volunteers]);

  const filteredVolunteers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = volunteers.filter((v) => {
      if (availFilter && v.availability !== availFilter) return false;
      if (skillFilter && !(v.skills || []).includes(skillFilter)) return false;
      if (q && !`${v.name} ${v.email} ${v.location?.serviceArea || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sortBy === 'workload') {
      return [...list].sort(
        (a, b) =>
          (b.assignmentCounts?.active || 0) + (b.assignmentCounts?.pending || 0) -
          ((a.assignmentCounts?.active || 0) + (a.assignmentCounts?.pending || 0))
      );
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [volunteers, search, availFilter, skillFilter, sortBy]);

  const updateAvailability = async (volId, availability) => {
    try {
      await api.patch(`/admin/volunteers/${volId}/availability`, { availability });
      toast.success(`Responder availability set to ${availability}.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const submitReassign = async (e) => {
    e.preventDefault();
    if (!reassignTarget || !newVolId || !reassignReason.trim()) return;
    setBusy(true);
    try {
      const { data } = await api.patch(`/admin/assignments/${reassignTarget._id}/reassign`, {
        newVolunteerId: newVolId,
        reason: reassignReason.trim(),
      });
      toast.success(data.message);
      setReassignTarget(null);
      setNewVolId('');
      setReassignReason('');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout
      title="Responder Operations & Live Coordination"
      subtitle="Real-time availability, workload balancing, reassignment, and timestamp-derived response intelligence."
      actions={
        <Button size="sm" variant="secondary" onClick={load}>
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Live KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Total Responders"
            value={analytics?.totalResponders ?? volunteers.length}
            helper={`Avail: ${analytics?.availableResponders ?? 0} • Busy: ${analytics?.busyResponders ?? 0} • Off: ${analytics?.offlineResponders ?? 0}`}
            icon={Users}
            accent="navy"
          />
          <StatCard
            label="Active / Pending"
            value={`${analytics?.activeAssignments ?? 0} / ${analytics?.pendingAssignments ?? 0}`}
            helper={`Utilization: ${analytics?.responderUtilizationPct != null ? `${analytics.responderUtilizationPct}%` : 'N/A'}`}
            icon={Activity}
            accent="amber"
          />
          <StatCard
            label="Avg Accept / Response"
            value={analytics?.avgAcceptanceMinutes != null ? `${analytics.avgAcceptanceMinutes}m` : 'N/A'}
            helper={`Response: ${analytics?.avgResponseMinutes != null ? `${analytics.avgResponseMinutes}m (n=${samples.response || 0})` : 'Insufficient data'}`}
            icon={Clock}
            accent="slate"
          />
          <StatCard
            label="Completed Tasks"
            value={analytics?.completedAssignments ?? 0}
            helper={`Avg resolution: ${analytics?.avgResolutionHours != null ? `${analytics.avgResolutionHours}h` : 'Insufficient data'}`}
            icon={CheckCircle2}
            accent="teal"
          />
        </div>

        {/* Search & Filters */}
        <Card className="p-3 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search responder name, email, area…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <select value={availFilter} onChange={(e) => setAvailFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="">All Availability</option>
            <option value="available">Available</option>
            <option value="busy">Busy</option>
            <option value="offline">Offline</option>
          </select>
          <select value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="">All Skills</option>
            {allSkills.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="name">Sort: Name</option>
            <option value="workload">Sort: Highest Workload</option>
          </select>
        </Card>

        {/* Responder Directory */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <>
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </>
          ) : filteredVolunteers.length === 0 ? (
            <Card className="col-span-full">
              <EmptyState icon={ShieldCheck} title="No matching responders" />
            </Card>
          ) : (
            filteredVolunteers.map((v) => (
              <Card key={v.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-navy-800 truncate">{v.name}</h3>
                    <p className="text-xs text-slate-500 truncate">{v.email}</p>
                  </div>
                  <select
                    value={v.availability}
                    onChange={(e) => updateAvailability(v.id, e.target.value)}
                    aria-label={`Availability for ${v.name}`}
                    className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full border ${
                      v.availability === 'available'
                        ? 'bg-teal-50 text-teal-700 border-teal-200'
                        : v.availability === 'busy'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    <option value="available">Available</option>
                    <option value="busy">Busy</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
                <p className="text-xs text-slate-600">
                  Service area: {v.location?.serviceArea || v.location?.city || 'Not specified'}
                </p>
                {v.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {v.skills.map((s) => (
                      <span key={s} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Pending: <b>{v.assignmentCounts?.pending || 0}</b></span>
                  <span>Active: <b>{v.assignmentCounts?.active || 0}</b></span>
                  <span>Done: <b>{v.assignmentCounts?.completed || 0}</b></span>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Assignment History & Reassign */}
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-800">Assignment History & Controls</h3>
            <span className="text-[11px] text-slate-500">Live updates via Socket.IO</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Incident</th>
                  <th className="px-4 py-3">Responder</th>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {assignments.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-navy-800">{a.incidentId?.reportId}</span>
                        {a.isDemo && <DemoTag />}
                      </div>
                      <p className="text-slate-500 truncate max-w-xs">{a.incidentId?.title}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{a.volunteerId?.name}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs">
                      <p className="truncate">{a.taskType}</p>
                      {a.declineReason && <p className="text-[10px] text-emergency-600">Declined: {a.declineReason}</p>}
                      {a.reassignReason && <p className="text-[10px] text-amber-700">Reassigned: {a.reassignReason}</p>}
                      {a.resolutionSummary && <p className="text-[10px] text-teal-700">Resolution: {a.resolutionSummary}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <AssignmentBadge status={a.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDateTime(a.assignedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {['pending', 'accepted', 'in_progress', 'arrived', 'declined'].includes(a.status) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setReassignTarget(a);
                            setNewVolId('');
                            setReassignReason('');
                          }}
                        >
                          <ArrowLeftRight className="w-3 h-3" /> Reassign
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title={`Reassign ${reassignTarget?.incidentId?.reportId || ''}`}
        subtitle="Previous assignment history is preserved in MongoDB and audited."
        maxWidth="max-w-md"
      >
        <form onSubmit={submitReassign} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-navy-800 mb-1">Replacement Responder</label>
            <select
              required
              value={newVolId}
              onChange={(e) => setNewVolId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">Select available responder…</option>
              {volunteers
                .filter((v) => v.id !== (reassignTarget?.volunteerId?._id || reassignTarget?.volunteerId) && v.availability !== 'offline')
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.availability})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-navy-800 mb-1">Reason for Reassignment *</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={reassignReason}
              onChange={(e) => setReassignReason(e.target.value)}
              placeholder="Explain why this assignment is being transferred…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setReassignTarget(null)}>Cancel</Button>
            <Button type="submit" variant="teal" size="sm" loading={busy}>Confirm Reassign</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};
