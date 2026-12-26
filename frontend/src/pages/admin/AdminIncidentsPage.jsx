import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck, XCircle, UserPlus, MessageSquarePlus, RefreshCw, Sparkles } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, Skeleton, EmptyState } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { AiInvestigationPanel } from '../../components/AiInvestigationPanel';
import { useDemo } from '../../context/DemoContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';
import {
  INCIDENT_CATEGORIES,
  SEVERITY_LEVELS,
  INCIDENT_STATUSES,
} from '../../lib/constants';
import { formatDateTime } from '../../lib/formatters';

export const AdminIncidentsPage = () => {
  const { includeDemo } = useDemo();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [incidents, setIncidents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [sosOnly, setSosOnly] = useState(false);
  const [dupOnly, setDupOnly] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [evidenceReqMsg, setEvidenceReqMsg] = useState('');
  const [selected, setSelected] = useState(null);

  // Admin action form state
  const [rejectReason, setRejectReason] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [assignVolId, setAssignVolId] = useState('');
  const [assignTask, setAssignTask] = useState('Safe Community Support & Situation Assessment');
  const [assignNotes, setAssignNotes] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [responsePlan, setResponsePlan] = useState(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        includeDemo: String(includeDemo),
        limit: '100',
      });
      if (search.trim()) params.set('search', search.trim());
      if (category) params.set('category', category);
      if (severity) params.set('severity', severity);
      if (verificationStatus) params.set('verificationStatus', verificationStatus);
      if (sosOnly) params.set('isSos', 'true');
      if (dupOnly) params.set('duplicateSuspected', 'true');
      if (sortBy) params.set('sort', sortBy);

      const [incRes, volRes, deptRes] = await Promise.all([
        api.get(`/admin/incidents?${params.toString()}`),
        api.get('/admin/volunteers'),
        api.get('/admin/departments').catch(() => ({ data: { departments: [] } })),
      ]);
      setIncidents(incRes.data.incidents || []);
      setVolunteers(volRes.data.volunteers || []);
      setDepartments(deptRes.data.departments || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load incidents.'));
    } finally {
      setLoading(false);
    }
  }, [includeDemo, search, category, severity, verificationStatus, sosOnly, dupOnly, sortBy, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (focusId) {
      api
        .get(`/incidents/${focusId}`)
        .then((res) => setSelected(res.data.incident))
        .catch(() => {})
        .finally(() => {
          searchParams.delete('focus');
          setSearchParams(searchParams, { replace: true });
        });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    setResponsePlan(null);
    if (!selected?._id) {
      setRecommendations([]);
      return;
    }
    api
      .get(`/admin/incidents/${selected._id}/recommendations`)
      .then((res) => setRecommendations(res.data.recommendations || []))
      .catch(() => setRecommendations([]));
  }, [selected?._id]);

  const refreshSelected = async (id) => {
    try {
      const { data } = await api.get(`/incidents/${id}`);
      setSelected(data.incident);
    } catch {
      setSelected(null);
    }
    load();
  };

  const handleVerify = async (status) => {
    if (!selected) return;
    if (status === 'Rejected' && !rejectReason.trim()) {
      toast.error('Please enter a mandatory rejection reason.');
      return;
    }
    if (!window.confirm(`Confirm marking ${selected.reportId} as ${status}?`)) return;
    setActing(true);
    try {
      await api.patch(`/admin/incidents/${selected._id}/verify`, {
        verificationStatus: status,
        rejectionReason: status === 'Rejected' ? rejectReason : '',
      });
      toast.success(`Report ${status.toLowerCase()}.`);
      setRejectReason('');
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleSeverityChange = async (newSeverity) => {
    if (!selected) return;
    setActing(true);
    try {
      await api.patch(`/admin/incidents/${selected._id}/severity`, {
        severity: newSeverity,
      });
      toast.success(`Severity updated to ${newSeverity}.`);
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selected) return;
    setActing(true);
    try {
      await api.patch(`/incidents/${selected._id}/status`, {
        incidentStatus: newStatus,
      });
      toast.success(`Status updated to ${newStatus}.`);
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleAddNote = async () => {
    if (!selected || !noteInput.trim()) return;
    setActing(true);
    try {
      await api.post(`/admin/incidents/${selected._id}/notes`, { note: noteInput.trim() });
      toast.success('Admin note recorded in audit log.');
      setNoteInput('');
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleAssignDept = async (departmentId) => {
    if (!selected) return;
    setActing(true);
    try {
      await api.patch(`/admin/incidents/${selected._id}/department`, { departmentId: departmentId || null });
      toast.success('Department assignment updated.');
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleRequestEvidence = async () => {
    if (!selected || !evidenceReqMsg.trim()) return;
    setActing(true);
    try {
      await api.post(`/admin/incidents/${selected._id}/request-evidence`, { message: evidenceReqMsg.trim() });
      toast.success('Additional evidence request sent to citizen.');
      setEvidenceReqMsg('');
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleMerge = async (duplicateIncidentId) => {
    if (!selected) return;
    setActing(true);
    try {
      const { data } = await api.post(`/admin/incidents/${selected._id}/merge`, {
        duplicateIncidentId,
        reason: 'Linked from Incident Verification Center',
      });
      toast.success(data.message);
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleReanalyze = async () => {
    if (!selected) return;
    setActing(true);
    try {
      await api.post(`/admin/incidents/${selected._id}/reanalyze`);
      toast.success('Fresh AI analysis saved (verification status untouched).');
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (!selected) return;
    setActing(true);
    try {
      const { data } = await api.post(`/admin/incidents/${selected._id}/response-plan`);
      setResponsePlan(data.plan);
      toast.success('AI response plan generated (recommendation only).');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleAssign = async () => {
    if (!selected || !assignVolId) {
      toast.error('Select a volunteer first.');
      return;
    }
    setActing(true);
    try {
      await api.post('/admin/assignments', {
        incidentId: selected._id,
        volunteerId: assignVolId,
        taskType: assignTask,
        notes: assignNotes,
      });
      toast.success('Volunteer assignment request sent.');
      setAssignNotes('');
      await refreshSelected(selected._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  return (
    <Layout
      title="Incident Management"
      subtitle="Verify reports, override preliminary severity, assign volunteers, and record audit logs."
    >
      <div className="space-y-4">
        <Card className="p-3 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report ID, title, address…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">All Categories</option>
            {INCIDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">All Severities</option>
            {SEVERITY_LEVELS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">All Verification</option>
            <option value="Pending">Pending</option>
            <option value="Verified">Verified</option>
            <option value="Rejected">Rejected</option>
          </select>
          <button
            type="button"
            onClick={() => setSosOnly((s) => !s)}
            className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
              sosOnly ? 'bg-emergency-600 text-white border-emergency-600' : 'bg-white text-slate-600 border-slate-300'
            }`}
          >
            SOS Only
          </button>
          <button
            type="button"
            onClick={() => setDupOnly((d) => !d)}
            className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
              dupOnly ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-600 border-slate-300'
            }`}
          >
            Duplicates
          </button>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            aria-label="Sort incidents"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="severity">Sort: Severity</option>
            <option value="reportId">Sort: Report ID</option>
          </select>
        </Card>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : incidents.length === 0 ? (
            <EmptyState
              title="No incidents match these filters"
              description="Try adjusting your search or demo data filter."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Report</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Duplicates</th>
                    <th className="px-4 py-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {incidents.map((inc) => (
                    <tr
                      key={inc._id}
                      onClick={() => setSelected(inc)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-navy-800">{inc.reportId}</span>
                          {inc.isDemo && <DemoTag />}
                        </div>
                        <p className="text-slate-600 max-w-xs truncate mt-0.5">{inc.title}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{inc.category}</td>
                      <td className="px-4 py-3">
                        <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                      </td>
                      <td className="px-4 py-3">
                        <VerificationBadge status={inc.verificationStatus} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={inc.incidentStatus} />
                      </td>
                      <td className="px-4 py-3">
                        {inc.relatedReports?.length > 0 ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            {inc.relatedReports.length} linked
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDateTime(inc.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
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
            <div className="space-y-4">
              <AiInvestigationPanel
                key={selected._id}
                incident={selected}
                onIncidentUpdated={(updated) => {
                  setSelected(updated);
                  load();
                }}
                onMergeDuplicate={handleMerge}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Update Severity (Marks Admin-Verified)
                  </label>
                  <select
                    disabled={acting}
                    value={selected.severity}
                    onChange={(e) => handleSeverityChange(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {SEVERITY_LEVELS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Update Incident Status
                  </label>
                  <select
                    disabled={acting}
                    value={selected.incidentStatus}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {INCIDENT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Assigned Internal Department
                  </label>
                  <select
                    disabled={acting}
                    value={selected.departmentId?._id || selected.departmentId || ''}
                    onChange={(e) => handleAssignDept(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Verify / Reject */}
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="teal"
                    loading={acting}
                    onClick={() => handleVerify('Verified')}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Verify Report
                  </Button>
                  <input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason if rejecting false/duplicate report…"
                    className="flex-1 min-w-[180px] text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <Button
                    size="sm"
                    variant="dangerOutline"
                    loading={acting}
                    onClick={() => handleVerify('Rejected')}
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={acting}
                    onClick={handleReanalyze}
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Re-run AI
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={acting}
                    onClick={handleGeneratePlan}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Generate Response Plan
                  </Button>
                </div>
              </div>

              {/* Assign Volunteer */}
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-navy-800 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-teal-600" /> Assign Community Volunteer (Non-Hazardous Tasks Only)
                </p>
                {recommendations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {recommendations.slice(0, 3).map((rec) => (
                      <button
                        key={rec.volunteer.id}
                        type="button"
                        onClick={() => setAssignVolId(rec.volunteer.id)}
                        className="text-[10px] rounded-full px-2 py-0.5 border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100"
                        title={rec.reasons.join(' • ')}
                      >
                        Suggested: {rec.volunteer.name} ({rec.score} pts)
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={assignVolId}
                    onChange={(e) => setAssignVolId(e.target.value)}
                    className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="">Select volunteer…</option>
                    {volunteers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.availability})
                      </option>
                    ))}
                  </select>
                  <input
                    value={assignTask}
                    onChange={(e) => setAssignTask(e.target.value)}
                    placeholder="Task type (e.g., Perimeter guidance)"
                    className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={assignNotes}
                    onChange={(e) => setAssignNotes(e.target.value)}
                    placeholder="Safety instructions for volunteer…"
                    className="flex-1 text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <Button size="sm" variant="primary" loading={acting} onClick={handleAssign}>
                    Assign
                  </Button>
                </div>
              </div>

              {/* Admin Note */}
              <div className="flex gap-2">
                <input
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an audit-logged administrator note…"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-2"
                />
                <Button size="sm" variant="secondary" loading={acting} onClick={handleAddNote}>
                  <MessageSquarePlus className="w-3.5 h-3.5" /> Add Note
                </Button>
              </div>

              {/* Request Additional Evidence */}
              <div className="flex gap-2">
                <input
                  value={evidenceReqMsg}
                  onChange={(e) => setEvidenceReqMsg(e.target.value)}
                  placeholder="Request additional evidence/photo from citizen…"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-2"
                />
                <Button size="sm" variant="secondary" loading={acting} onClick={handleRequestEvidence}>
                  Request Evidence
                </Button>
              </div>

              {/* Non-destructive merge duplicate */}
              {responsePlan && (
                <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-teal-800 uppercase tracking-wide flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> AI Response Plan ({responsePlan.provider})
                    </span>
                    <button onClick={() => setResponsePlan(null)} className="text-[11px] text-slate-500 hover:text-navy-800">Close</button>
                  </div>
                  <p><b>Suggested Dept:</b> {responsePlan.recommendedDepartment}</p>
                  <p><b>Responder Brief:</b> {responsePlan.responderBrief}</p>
                  <div>
                    <b>Checklist:</b>
                    <ul className="list-disc list-inside text-slate-700 mt-0.5 space-y-0.5">
                      {(responsePlan.checklist || []).map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                  <div>
                    <b>Safety Precautions:</b>
                    <ul className="list-disc list-inside text-amber-800 mt-0.5 space-y-0.5">
                      {(responsePlan.safetyPrecautions || []).map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                  <p className="text-[10px] text-slate-500 italic">{responsePlan.disclaimer}</p>
                </div>
              )}

              {selected.relatedReports?.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-amber-900">Link duplicate under {selected.reportId}:</span>
                  {selected.relatedReports.map((r) => (
                    <Button
                      key={r.reportId}
                      size="sm"
                      variant="secondary"
                      loading={acting}
                      onClick={() => handleMerge(r.incidentId?._id || r.incidentId)}
                    >
                      Merge {r.reportId}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )
        }
      />
    </Layout>
  );
};
