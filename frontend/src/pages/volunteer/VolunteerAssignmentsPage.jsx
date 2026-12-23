import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardList, ShieldAlert } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AssignmentBadge, SeverityBadge, DemoTag } from '../../components/ui/Badge';
import { api, getErrorMessage } from '../../lib/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, formatCoords } from '../../lib/formatters';

export const VolunteerAssignmentsPage = () => {
  const { socket } = useSocket();
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [notesMap, setNotesMap] = useState({});
  const [declineMap, setDeclineMap] = useState({});
  const [resolutionMap, setResolutionMap] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/volunteer/assignments${filter ? `?status=${filter}` : ''}`);
      setAssignments(data.assignments || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load assignments.'));
    } finally {
      setLoading(false);
    }
  }, [filter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    socket.on('assignment:created', load);
    socket.on('assignment:reassigned', load);
    return () => {
      socket.off('assignment:created', load);
      socket.off('assignment:reassigned', load);
    };
  }, [socket, load]);

  const updateStatus = async (id, status) => {
    if (status === 'declined' && !(declineMap[id] || '').trim()) {
      toast.error('Please enter a reason before declining.');
      return;
    }
    setBusyId(id);
    try {
      await api.patch(`/volunteer/assignments/${id}`, {
        status,
        volunteerNotes: notesMap[id] || '',
        declineReason: status === 'declined' ? declineMap[id] : '',
        resolutionSummary: status === 'completed' ? resolutionMap[id] || notesMap[id] || '' : '',
      });
      toast.success(`Assignment updated to ${status.replace('_', ' ')}.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Layout
      title="My Assignments & History"
      subtitle="Accept, decline with reason, start response, report arrival, and submit resolution details."
      actions={
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="in_progress">In Progress</option>
          <option value="arrived">Arrived</option>
          <option value="completed">Completed</option>
          <option value="declined">Declined</option>
          <option value="reassigned">Reassigned</option>
        </select>
      }
    >
      <div className="space-y-4">
        {loading ? (
          <Card className="p-5 space-y-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </Card>
        ) : assignments.length === 0 ? (
          <Card>
            <EmptyState
              icon={ClipboardList}
              title="No matching assignments"
              description="Assignments matching your filter will appear here."
            />
          </Card>
        ) : (
          assignments.map((a) => {
            const inc = a.incidentId || {};
            const coords = formatCoords(inc.coordinates);
            return (
              <Card key={a._id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-navy-800">{inc.reportId}</span>
                      <AssignmentBadge status={a.status} />
                      {inc.severity && <SeverityBadge severity={inc.severity} source={inc.severitySource} />}
                      {a.isDemo && <DemoTag />}
                    </div>
                    <h3 className="text-sm font-bold text-navy-800">{inc.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inc.category} • {inc.address || 'No manual address'}
                      {coords ? ` • GPS: ${coords}` : ' • Location coordinates unavailable'}
                    </p>
                  </div>
                  <div className="text-[11px] text-slate-400 text-right">
                    <p>Assigned: {formatDateTime(a.assignedAt)}</p>
                    {a.arrivedAt && <p>Arrived: {formatDateTime(a.arrivedAt)}</p>}
                    {a.completedAt && <p>Completed: {formatDateTime(a.completedAt)}</p>}
                  </div>
                </div>

                {inc.description && <p className="text-xs text-slate-700 leading-relaxed">{inc.description}</p>}

                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{a.safetyWarning}</span>
                </div>

                {a.notes && (
                  <p className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
                    <strong>Command notes:</strong> {a.notes}
                  </p>
                )}

                {a.resolutionSummary && (
                  <p className="text-xs bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-teal-900">
                    <strong>Submitted resolution:</strong> {a.resolutionSummary}
                  </p>
                )}

                {['pending', 'accepted', 'in_progress', 'arrived'].includes(a.status) && (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <input
                      value={notesMap[a._id] || ''}
                      onChange={(e) => setNotesMap((m) => ({ ...m, [a._id]: e.target.value }))}
                      placeholder="Progress update note (e.g., guiding commuters from dry curb)…"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    {a.status === 'pending' && (
                      <input
                        value={declineMap[a._id] || ''}
                        onChange={(e) => setDeclineMap((m) => ({ ...m, [a._id]: e.target.value }))}
                        placeholder="Mandatory reason if declining this assignment…"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    )}
                    {['accepted', 'in_progress', 'arrived'].includes(a.status) && (
                      <input
                        value={resolutionMap[a._id] || ''}
                        onChange={(e) => setResolutionMap((m) => ({ ...m, [a._id]: e.target.value }))}
                        placeholder="Resolution summary when completing this task…"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    )}
                    <div className="flex flex-wrap gap-2">
                      {a.status === 'pending' && (
                        <>
                          <Button size="sm" variant="teal" loading={busyId === a._id} onClick={() => updateStatus(a._id, 'accepted')}>
                            Accept
                          </Button>
                          <Button size="sm" variant="dangerOutline" loading={busyId === a._id} onClick={() => updateStatus(a._id, 'declined')}>
                            Decline
                          </Button>
                        </>
                      )}
                      {a.status === 'accepted' && (
                        <Button size="sm" variant="primary" loading={busyId === a._id} onClick={() => updateStatus(a._id, 'in_progress')}>
                          Start Response
                        </Button>
                      )}
                      {['accepted', 'in_progress'].includes(a.status) && (
                        <Button size="sm" variant="secondary" loading={busyId === a._id} onClick={() => updateStatus(a._id, 'arrived')}>
                          Report Arrival
                        </Button>
                      )}
                      {['accepted', 'in_progress', 'arrived'].includes(a.status) && (
                        <Button size="sm" variant="teal" loading={busyId === a._id} onClick={() => updateStatus(a._id, 'completed')}>
                          Submit Resolution & Complete
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </Layout>
  );
};
