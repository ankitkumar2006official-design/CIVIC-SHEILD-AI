import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, Skeleton, EmptyState } from '../../components/ui/Card';
import { AssignmentBadge, DemoTag } from '../../components/ui/Badge';
import { useDemo } from '../../context/DemoContext';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/formatters';

export const AdminVolunteersPage = () => {
  const { includeDemo } = useDemo();
  const [volunteers, setVolunteers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/volunteers'),
      api.get(`/admin/assignments?includeDemo=${includeDemo}`),
    ])
      .then(([v, a]) => {
        setVolunteers(v.data.volunteers || []);
        setAssignments(a.data.assignments || []);
      })
      .finally(() => setLoading(false));
  }, [includeDemo]);

  return (
    <Layout
      title="Volunteer Coordination & Assignments"
      subtitle="Monitor volunteer availability, skills, and task lifecycles."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <>
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
            </>
          ) : volunteers.length === 0 ? (
            <Card className="col-span-full">
              <EmptyState icon={ShieldCheck} title="No volunteers registered" />
            </Card>
          ) : (
            volunteers.map((v) => (
              <Card key={v.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-navy-800 truncate">{v.name}</h3>
                    <p className="text-xs text-slate-500 truncate">{v.email}</p>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                      v.availability === 'available'
                        ? 'bg-teal-50 text-teal-700 border-teal-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {v.availability}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Service area: {v.location?.serviceArea || v.location?.city || 'Not specified'}
                </p>
                {v.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {v.skills.map((s) => (
                      <span
                        key={s}
                        className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded"
                      >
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

        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-navy-800">Assignment History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Incident</th>
                  <th className="px-4 py-3">Volunteer</th>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {assignments.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-navy-800">
                          {a.incidentId?.reportId}
                        </span>
                        {a.isDemo && <DemoTag />}
                      </div>
                      <p className="text-slate-500 truncate max-w-xs">{a.incidentId?.title}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{a.volunteerId?.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.taskType}</td>
                    <td className="px-4 py-3">
                      <AssignmentBadge status={a.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(a.assignedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Layout>
  );
};
