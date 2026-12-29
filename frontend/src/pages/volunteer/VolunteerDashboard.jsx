import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, CheckCircle2, Clock, ShieldAlert, ArrowRight } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, StatCard, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AssignmentBadge, SeverityBadge, DemoTag } from '../../components/ui/Badge';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { formatRelativeTime } from '../../lib/formatters';

const LIFECYCLE_STEPS = ['pending', 'accepted', 'in_progress', 'arrived', 'completed'];

export const VolunteerDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const [stats, setStats] = useState({ pending: 0, active: 0, completed: 0, declined: 0 });
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [declineReasons, setDeclineReasons] = useState({});

  const load = useCallback(async () => {
    try {
      const [prof, list] = await Promise.all([
        api.get('/volunteer/profile'),
        api.get('/volunteer/assignments'),
      ]);
      setStats(prof.data.stats || { pending: 0, active: 0, completed: 0, declined: 0 });
      setAssignments(list.data.assignments || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load volunteer dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = () => load();
    socket.on('assignment:created', onRefresh);
    socket.on('assignment:reassigned', onRefresh);
    socket.on('assignment:updated', onRefresh);
    return () => {
      socket.off('assignment:created', onRefresh);
      socket.off('assignment:reassigned', onRefresh);
      socket.off('assignment:updated', onRefresh);
    };
  }, [socket, load]);

  const act = async (id, status) => {
    const declineReason = (declineReasons[id] || '').trim();
    if (status === 'declined' && !declineReason) {
      toast.error('Please enter a brief reason before declining.');
      return;
    }
    setBusyId(id);
    try {
      await api.patch(`/volunteer/assignments/${id}`, {
        status,
        ...(status === 'declined' ? { declineReason } : {}),
      });
      toast.success(`Assignment ${status.replace('_', ' ')}.`);
      setDeclineReasons((m) => ({ ...m, [id]: '' }));
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const pendingOrActive = assignments.filter((a) =>
    ['pending', 'accepted', 'in_progress', 'arrived'].includes(a.status)
  );

  return (
    <Layout
      title={`Volunteer Portal — ${user?.name?.split(' ')[0] || ''}`}
      subtitle={`Availability: ${user?.availability || 'available'} • Service Area: ${
        user?.location?.serviceArea || 'Not set'
      }`}
    >
      <div className="space-y-6">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>Safety Notice:</strong> Volunteers are only assigned safe, non-hazardous
            community support tasks (guidance, observation, relief coordination). Never attempt
            dangerous rescue, firefighting, or live-wire handling.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Pending Requests" value={stats.pending} icon={Clock} accent="amber" />
          <StatCard label="Active Tasks" value={stats.active} icon={ClipboardList} accent="navy" />
          <StatCard label="Completed Tasks" value={stats.completed} icon={CheckCircle2} accent="teal" />
        </div>

        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-800">Active & Pending Assignments</h3>
            <Link
              to="/volunteer/assignments"
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
            >
              Full history <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : pendingOrActive.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No active assignments right now"
              description="When an administrator requests your assistance, it will appear here in real time."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingOrActive.map((a) => {
                const inc = a.incidentId || {};
                return (
                  <div key={a._id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-navy-800">
                            {inc.reportId}
                          </span>
                          <AssignmentBadge status={a.status} />
                          {inc.severity && (
                            <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                          )}
                          {a.isDemo && <DemoTag />}
                        </div>
                        <h4 className="text-sm font-bold text-navy-800">{inc.title}</h4>
                        <p className="text-xs text-slate-600">
                          <strong>Task:</strong> {a.taskType} • {inc.address || 'Location in report'}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(a.assignedAt)}
                      </span>
                    </div>

                    {a.notes && (
                      <p className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-700">
                        <strong>Admin instructions:</strong> {a.notes}
                      </p>
                    )}

                    {/* Visual Lifecycle Stepper */}
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {LIFECYCLE_STEPS.map((st, idx) => {
                        const curIdx = LIFECYCLE_STEPS.indexOf(a.status);
                        const done = idx <= curIdx;
                        return (
                          <div key={st} className="space-y-1">
                            <div className={`h-1.5 rounded-full ${done ? 'bg-[#22D3C5]' : 'bg-slate-200'}`} />
                            <p className={`text-[9px] uppercase text-center font-semibold ${done ? 'text-teal-700' : 'text-slate-400'}`}>
                              {st.replace('_', ' ')}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {a.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="teal"
                            loading={busyId === a._id}
                            onClick={() => act(a._id, 'accepted')}
                          >
                            Accept Assignment
                          </Button>
                          <input
                            value={declineReasons[a._id] || ''}
                            onChange={(e) => setDeclineReasons((m) => ({ ...m, [a._id]: e.target.value }))}
                            placeholder="Reason if declining…"
                            className="flex-1 min-w-[160px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="dangerOutline"
                            loading={busyId === a._id}
                            onClick={() => act(a._id, 'declined')}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {a.status === 'accepted' && (
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyId === a._id}
                          onClick={() => act(a._id, 'in_progress')}
                        >
                          Start Response
                        </Button>
                      )}
                      {a.status === 'in_progress' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyId === a._id}
                          onClick={() => act(a._id, 'arrived')}
                        >
                          Mark Arrived
                        </Button>
                      )}
                      {['accepted', 'in_progress', 'arrived'].includes(a.status) && (
                        <Button
                          size="sm"
                          variant="teal"
                          loading={busyId === a._id}
                          onClick={() => act(a._id, 'completed')}
                        >
                          Mark Completed
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </Layout>
  );
};
