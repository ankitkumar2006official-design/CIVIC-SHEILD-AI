import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardList, ShieldAlert } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AssignmentBadge, SeverityBadge, DemoTag } from '../../components/ui/Badge';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, formatCoords } from '../../lib/formatters';

export const VolunteerAssignmentsPage = () => {
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [notesMap, setNotesMap] = useState({});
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

  const updateStatus = async (id, status) => {
    setBusyId(id);
    try {
      await api.patch(`/volunteer/assignments/${id}`, {
        status,
        volunteerNotes: notesMap[id] || '',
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
      subtitle="Accept, decline, update progress, and confirm completion."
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
          <option value="completed">Completed</option>
          <option value="declined">Declined</option>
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
                      <span className="font-mono text-xs font-bold text-navy-800">
                        {inc.reportId}
                      </span>
                      <AssignmentBadge status={a.status} />
                      {inc.severity && <SeverityBadge severity={inc.severity} source={inc.severitySource} />}
                      {a.isDemo && <DemoTag />}
                    </div>
                    <h3 className="text-sm font-bold text-navy-800">{inc.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inc.category} • {inc.address || 'No manual address'}
                      {coords ? ` • GPS: ${coords}` : ''}
                    </p>
                  </div>
                  <div className="text-[11px] text-slate-400 text-right">
                    <p>Assigned: {formatDateTime(a.assignedAt)}</p>
                    {a.completedAt && <p>Completed: {formatDateTime(a.completedAt)}</p>}
                  </div>
                </div>

                {inc.description && (
                  <p className="text-xs text-slate-700 leading-relaxed">{inc.description}</p>
                )}

                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{a.safetyWarning}</span>
                </div>

                {a.notes && (
                  <p className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
                    <strong>Command notes:</strong> {a.notes}
                  </p>
                )}

                {a.volunteerNotes && (
                  <p className="text-xs bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-teal-900">
                    <strong>Your last update:</strong> {a.volunteerNotes}
                  </p>
                )}

                {['pending', 'accepted', 'in_progress'].includes(a.status) && (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <input
                      value={notesMap[a._id] || ''}
                      onChange={(e) => setNotesMap((m) => ({ ...m, [a._id]: e.target.value }))}
                      placeholder="Optional progress note (e.g., positioned safely at north entrance)…"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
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
                          Start Progress
                        </Button>
                      )}
                      {['accepted', 'in_progress'].includes(a.status) && (
                        <Button size="sm" variant="teal" loading={busyId === a._id} onClick={() => updateStatus(a._id, 'completed')}>
                          Confirm Completion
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
