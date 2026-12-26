import React, { useState } from 'react';
import {
  Sparkles,
  GitCompareArrows,
  Image as ImageIcon,
  ClipboardList,
  ShieldAlert,
  FileCheck2,
  History,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Send,
  Languages,
} from 'lucide-react';
import { Button } from './ui/Button';
import { formatDateTime, formatCoords } from '../lib/formatters';
import { api, getErrorMessage, resolveMediaUrl } from '../lib/api';
import { useToast } from '../context/ToastContext';

const TABS = [
  { id: 'understanding', label: 'Incident Understanding', icon: Sparkles },
  { id: 'duplicates', label: 'Duplicate Detection', icon: GitCompareArrows },
  { id: 'evidence', label: 'Evidence Analysis', icon: ImageIcon },
  { id: 'quality', label: 'Report Quality', icon: ClipboardList },
  { id: 'priority', label: 'Priority Recommendation', icon: ShieldAlert },
  { id: 'plan', label: 'Response Plan', icon: FileCheck2 },
  { id: 'history', label: 'AI History', icon: History },
];

const PRIORITY_OPTIONS = ['P1 - Immediate', 'P2 - Urgent', 'P3 - Standard', 'P4 - Routine'];

const ProviderPill = ({ provider, model }) => (
  <span className="inline-flex items-center rounded border border-teal-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-700">
    {provider === 'groq'
      ? `Groq · ${model || 'LLM'}`
      : provider === 'hybrid'
      ? 'Hybrid (Groq + Rules)'
      : provider === 'fallback_rules'
      ? 'Rule-based fallback'
      : provider === 'none'
      ? 'Metadata / Human'
      : 'Not run yet'}
  </span>
);

export const AiInvestigationPanel = ({ incident, onIncidentUpdated, onMergeDuplicate }) => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('understanding');
  const [busyAction, setBusyAction] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Duplicate review state
  const [reviewReasons, setReviewReasons] = useState({});

  // Report quality / clarification state
  const [clarifications, setClarifications] = useState(null);
  const [reqQuestion, setReqQuestion] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqDeadline, setReqDeadline] = useState('');

  // Priority approval state
  const [approvedPriorityDraft, setApprovedPriorityDraft] = useState(
    incident?.approvedPriority || incident?.priorityRecommendation?.suggestedPriority || 'P3 - Standard'
  );
  const [priorityNote, setPriorityNote] = useState('');

  if (!incident) return null;

  const ai = incident.aiAnalysis || {};
  const priorityRec = incident.priorityRecommendation || {};
  const evidence = incident.evidenceAnalysis || null;
  const plan = incident.latestResponsePlan || null;
  const history = [...(incident.aiAnalysisHistory || [])].reverse();
  const related = incident.relatedReports || [];
  const requests = incident.evidenceRequests || [];

  const runAction = async (key, fn, successText) => {
    setBusyAction(key);
    setErrorMsg('');
    try {
      const result = await fn();
      if (result?.incident) onIncidentUpdated?.(result.incident);
      if (successText) toast.success(successText);
      return result;
    } catch (err) {
      const msg = getErrorMessage(err);
      setErrorMsg(msg);
      toast.error(msg);
      return null;
    } finally {
      setBusyAction('');
    }
  };

  const handleReanalyze = () =>
    runAction(
      'reanalyze',
      async () => {
        const { data } = await api.post(`/admin/incidents/${incident._id}/reanalyze`);
        return data;
      },
      'Fresh AI analysis saved (prior history preserved).'
    );

  const handleCheckDuplicates = () =>
    runAction(
      'duplicates',
      async () => {
        const { data } = await api.post(`/admin/incidents/${incident._id}/duplicates/check`);
        return data;
      },
      'Duplicate detection scan completed.'
    );

  const handleReviewDuplicate = (candidateReportId, decision) => {
    const reason = (reviewReasons[candidateReportId] || '').trim();
    if (reason.length < 3) {
      toast.error('Please enter a decision reason (at least 3 characters).');
      return;
    }
    runAction(
      `dup-${candidateReportId}`,
      async () => {
        const { data } = await api.post(`/admin/incidents/${incident._id}/duplicates/review`, {
          candidateReportId,
          decision,
          reason,
        });
        setReviewReasons((r) => ({ ...r, [candidateReportId]: '' }));
        return data;
      },
      decision === 'confirmed_duplicate'
        ? `Marked ${candidateReportId} as confirmed duplicate.`
        : `Marked ${candidateReportId} as separate incident.`
    );
  };

  const handleAnalyzeEvidence = () =>
    runAction(
      'evidence',
      async () => {
        const { data } = await api.post(`/admin/incidents/${incident._id}/evidence/analyze`);
        return data;
      },
      'Evidence capability & metadata check completed.'
    );

  const handleGenerateClarifications = async () => {
    const data = await runAction(
      'clarifications',
      async () => {
        const { data: res } = await api.post(`/admin/incidents/${incident._id}/clarification-questions`);
        return res;
      },
      'Clarification questions generated.'
    );
    if (data?.clarifications) setClarifications(data.clarifications);
  };

  const handleSendClarification = () => {
    if (reqQuestion.trim().length < 5) {
      toast.error('Enter a clear question for the citizen.');
      return;
    }
    runAction(
      'send-clarification',
      async () => {
        const { data } = await api.post(`/admin/incidents/${incident._id}/request-evidence`, {
          message: reqQuestion.trim(),
          reason: reqReason.trim(),
          deadline: reqDeadline || undefined,
        });
        setReqQuestion('');
        setReqReason('');
        setReqDeadline('');
        return data;
      },
      'Clarification request sent to citizen.'
    );
  };

  const handleApprovePriority = () =>
    runAction(
      'priority',
      async () => {
        const { data } = await api.patch(`/admin/incidents/${incident._id}/priority`, {
          priority: approvedPriorityDraft,
          note: priorityNote.trim(),
        });
        setPriorityNote('');
        return data;
      },
      `Admin-approved priority set to ${approvedPriorityDraft}.`
    );

  const handleGeneratePlan = () =>
    runAction(
      'plan',
      async () => {
        const { data } = await api.post(`/admin/incidents/${incident._id}/response-plan`);
        return data;
      },
      'AI response plan generated and saved to history.'
    );

  return (
    <div className="rounded-xl border border-navy-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="bg-navy-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-teal-400" />
          <span className="text-xs font-bold uppercase tracking-wider">
            AI Investigation Workspace (Preliminary Recommendations Only)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ProviderPill provider={ai.provider} model={ai.model} />
          {ai.analysisVersion && (
            <span className="text-[10px] text-slate-300 font-mono">v{ai.analysisVersion}</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-teal-600 text-navy-900 bg-white'
                  : 'border-transparent text-slate-500 hover:text-navy-800 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-teal-600' : 'text-slate-400'}`} />
              {tab.label}
              {tab.id === 'duplicates' && related.length > 0 && (
                <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 text-[10px] font-bold">
                  {related.length}
                </span>
              )}
              {tab.id === 'history' && history.length > 0 && (
                <span className="rounded-full bg-slate-200 text-slate-700 px-1.5 text-[10px] font-bold">
                  {history.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="mx-4 mt-3 rounded-lg border border-emergency-200 bg-emergency-50 px-3 py-2 text-xs text-emergency-700">
          {errorMsg}
        </div>
      )}

      {/* Content */}
      <div className="p-4 text-xs space-y-3">
        {/* TAB 1: INCIDENT UNDERSTANDING */}
        {activeTab === 'understanding' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">
                Last analysed: {ai.analyzedAt ? formatDateTime(ai.analyzedAt) : 'Not recorded'}
              </p>
              <Button
                size="sm"
                variant="secondary"
                loading={busyAction === 'reanalyze'}
                onClick={handleReanalyze}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Re-run AI Analysis
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                <p className="text-[10px] text-slate-500">AI Category / Subtype</p>
                <p className="font-bold text-navy-900">{ai.category || '—'}</p>
                {ai.subcategory && <p className="text-[10px] text-slate-600">{ai.subcategory}</p>}
              </div>
              <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                <p className="text-[10px] text-slate-500">Preliminary Severity</p>
                <p className="font-bold text-navy-900">{ai.severity || '—'}</p>
                <p className="text-[10px] text-amber-700">Not admin-verified</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                <p className="text-[10px] text-slate-500">Classifier Confidence</p>
                <p className="font-bold text-navy-900">
                  {typeof ai.confidence === 'number' ? `${Math.round(ai.confidence * 100)}%` : '—'}
                </p>
                <p className="text-[10px] text-slate-500">Certainty ≠ severity</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                <p className="text-[10px] text-slate-500">Recommended Desk</p>
                <p className="font-bold text-navy-900">{ai.recommendedDepartment || '—'}</p>
                <p className="text-[10px] text-teal-700">{ai.suggestedPriority || 'P3 - Standard'}</p>
              </div>
            </div>

            {ai.summary && (
              <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-2.5">
                <p className="font-semibold text-teal-900 mb-0.5">AI Summary (Unverified)</p>
                <p className="text-navy-800">{ai.summary}</p>
                {ai.explanation && (
                  <p className="text-[11px] text-slate-600 mt-1">
                    <b>Rationale:</b> {ai.explanation}
                  </p>
                )}
              </div>
            )}

            {ai.translatedSummary && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex gap-2">
                <Languages className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-navy-800">Normalized ({ai.detectedLanguage}):</span>{' '}
                  {ai.translatedSummary}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="font-semibold text-navy-800 mb-1">Urgency Indicators</p>
                {ai.urgencyIndicators?.length ? (
                  <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                    {ai.urgencyIndicators.map((u, i) => <li key={i}>{u}</li>)}
                  </ul>
                ) : (
                  <p className="text-slate-400">None explicitly extracted from text.</p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="font-semibold text-navy-800 mb-1">Potential Secondary Hazards</p>
                {ai.potentialHazards?.length ? (
                  <ul className="list-disc list-inside text-amber-800 space-y-0.5">
                    {ai.potentialHazards.map((h, i) => <li key={i}>{h}</li>)}
                  </ul>
                ) : (
                  <p className="text-slate-400">No secondary hazards flagged.</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="font-semibold text-navy-800 mb-1">Location Entities Mentioned</p>
                <p className="text-slate-700">
                  {ai.locationEntities?.length ? ai.locationEntities.join(' • ') : 'No explicit landmarks extracted.'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="font-semibold text-navy-800 mb-1">People Potentially Affected (Explicit Only)</p>
                <p className="text-slate-700">
                  {ai.peopleAffectedEstimate || 'Not explicitly mentioned in report — do not assume.'}
                </p>
              </div>
            </div>

            {ai.fallbackReason && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                Fallback mode triggered: {ai.fallbackReason}
              </p>
            )}

            <p className="text-[10px] text-slate-500 flex items-start gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              Preliminary AI output only. Never auto-verifies, rejects, closes, or dispatches emergency services.
            </p>
          </div>
        )}

        {/* TAB 2: DUPLICATE DETECTION */}
        {activeTab === 'duplicates' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-600">
                Hybrid geospatial (2.5 km), 72h window, category, keyword & AI similarity check.
              </p>
              <Button
                size="sm"
                variant="secondary"
                loading={busyAction === 'duplicates'}
                onClick={handleCheckDuplicates}
              >
                <GitCompareArrows className="w-3.5 h-3.5" /> Check Duplicates
              </Button>
            </div>

            {related.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-slate-500">
                No suspected duplicates linked yet. Click &ldquo;Check Duplicates&rdquo; to run a hybrid scan.
              </p>
            ) : (
              <div className="space-y-3">
                {related.map((rel) => {
                  const cand = rel.incidentId && typeof rel.incidentId === 'object' ? rel.incidentId : null;
                  const statusBadge =
                    rel.reviewStatus === 'confirmed_duplicate'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : rel.reviewStatus === 'not_duplicate'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border-slate-300';
                  return (
                    <div key={rel.reportId} className="rounded-lg border border-slate-200 p-3 space-y-2.5 bg-slate-50/50">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-navy-900">{rel.reportId}</span>
                          <span className="rounded bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                            {Math.round(rel.similarityScore * 100)}% similarity
                          </span>
                          <ProviderPill provider={rel.detectionSource} model="" />
                          <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${statusBadge}`}>
                            {rel.reviewStatus === 'confirmed_duplicate'
                              ? 'Confirmed Duplicate (Admin)'
                              : rel.reviewStatus === 'not_duplicate'
                              ? 'Separate Incident (Admin)'
                              : 'Pending Human Review'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500">
                          {rel.distanceMeters !== null ? `${rel.distanceMeters}m away` : 'Distance N/A'}
                          {rel.timeDiffMinutes !== null
                            ? ` · ${rel.timeDiffMinutes < 60 ? `${rel.timeDiffMinutes}m apart` : `${Math.round(rel.timeDiffMinutes / 60)}h apart`}`
                            : ''}
                        </span>
                      </div>

                      {/* Side-by-side comparison */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1">
                          <p className="text-[10px] font-bold uppercase text-teal-700">Current: {incident.reportId}</p>
                          <p className="font-semibold text-navy-900">{incident.title}</p>
                          <p className="text-[11px] text-slate-600 line-clamp-3">{incident.description}</p>
                          <p className="text-[10px] text-slate-400">
                            {incident.address || 'No address'} · {formatCoords(incident.coordinates) || 'No GPS'} · {formatDateTime(incident.createdAt)}
                          </p>
                          {incident.imageUrls?.length > 0 && (
                            <div className="flex gap-1.5 pt-1">
                              {incident.imageUrls.slice(0, 2).map((u, idx) => (
                                <img key={idx} src={resolveMediaUrl(u)} alt="Current evidence" loading="lazy" className="w-14 h-12 rounded object-cover border" />
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1">
                          <p className="text-[10px] font-bold uppercase text-amber-700">Candidate: {rel.reportId}</p>
                          {cand ? (
                            <>
                              <p className="font-semibold text-navy-900">{cand.title}</p>
                              <p className="text-[11px] text-slate-600 line-clamp-3">{cand.description}</p>
                              <p className="text-[10px] text-slate-400">
                                {cand.address || 'No address'} · {formatCoords(cand.coordinates) || 'No GPS'} · {formatDateTime(cand.createdAt)}
                              </p>
                              {cand.imageUrls?.length > 0 && (
                                <div className="flex gap-1.5 pt-1">
                                  {cand.imageUrls.slice(0, 2).map((u, idx) => (
                                    <img key={idx} src={resolveMediaUrl(u)} alt="Candidate evidence" loading="lazy" className="w-14 h-12 rounded object-cover border" />
                                  ))}
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="text-[11px] text-slate-500">{rel.reason || 'Open candidate report to compare details.'}</p>
                          )}
                        </div>
                      </div>

                      {rel.matchingCharacteristics?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {rel.matchingCharacteristics.map((ch, i) => (
                            <span key={i} className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[10px] text-slate-700">
                              {ch}
                            </span>
                          ))}
                        </div>
                      )}

                      {rel.reviewReason && (
                        <p className="text-[11px] text-slate-600 italic">
                          <b>Recorded decision reason:</b> {rel.reviewReason}
                        </p>
                      )}

                      {/* Human decision controls */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          value={reviewReasons[rel.reportId] || ''}
                          onChange={(e) => setReviewReasons((r) => ({ ...r, [rel.reportId]: e.target.value }))}
                          placeholder="Mandatory decision reason (logged to AuditLog)…"
                          className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px]"
                        />
                        <Button
                          size="sm"
                          variant="teal"
                          loading={busyAction === `dup-${rel.reportId}`}
                          onClick={() => handleReviewDuplicate(rel.reportId, 'confirmed_duplicate')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Duplicate
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyAction === `dup-${rel.reportId}`}
                          onClick={() => handleReviewDuplicate(rel.reportId, 'not_duplicate')}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Mark Separate
                        </Button>
                        {rel.reviewStatus === 'confirmed_duplicate' && onMergeDuplicate && cand?._id && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => onMergeDuplicate(cand._id)}
                          >
                            Link / Merge
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EVIDENCE ANALYSIS */}
        {activeTab === 'evidence' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-600">
                Attached: {incident.imageUrls?.length || 0} photo(s), {incident.videoUrls?.length || 0} video(s)
              </p>
              <Button
                size="sm"
                variant="secondary"
                loading={busyAction === 'evidence'}
                onClick={handleAnalyzeEvidence}
              >
                <ImageIcon className="w-3.5 h-3.5" /> Analyse Evidence
              </Button>
            </div>

            {!evidence ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-600">
                Click &ldquo;Analyse Evidence&rdquo; to inspect media metadata and verify whether a vision-capable AI model is configured.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div
                  className={`rounded-lg border p-3 ${
                    evidence.supported
                      ? 'border-teal-200 bg-teal-50/40 text-teal-900'
                      : 'border-amber-200 bg-amber-50/60 text-amber-900'
                  }`}
                >
                  <p className="font-bold mb-1">
                    {evidence.supported
                      ? `Vision Model Configured: ${evidence.configuredVisionModel}`
                      : 'AI Vision Analysis Unavailable (Text-Only Provider)'}
                  </p>
                  <p className="text-[11px]">{evidence.uncertainty}</p>
                  <p className="text-[10px] mt-1 opacity-80">{evidence.note}</p>
                </div>

                {evidence.metadataSummary && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                      <p className="text-[10px] text-slate-500">Photos</p>
                      <p className="font-bold text-navy-900">{evidence.metadataSummary.photoCount}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                      <p className="text-[10px] text-slate-500">Videos</p>
                      <p className="font-bold text-navy-900">{evidence.metadataSummary.videoCount}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                      <p className="text-[10px] text-slate-500">Total Size</p>
                      <p className="font-bold text-navy-900">{evidence.metadataSummary.totalSizeKb} KB</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                      <p className="text-[10px] text-slate-500">SHA-256 Recorded</p>
                      <p className="font-bold text-navy-900">{evidence.metadataSummary.integrityHashesRecorded}</p>
                    </div>
                  </div>
                )}

                {evidence.imageQualityWarnings?.length > 0 && (
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="font-semibold text-navy-800 mb-1">Quality Warnings</p>
                    <ul className="list-disc list-inside text-amber-800 space-y-0.5">
                      {evidence.imageQualityWarnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}

                <p className="text-[10px] text-slate-500 italic">{evidence.disclaimer}</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: REPORT QUALITY & CLARIFICATIONS */}
        {activeTab === 'quality' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-600">
                Identify missing facts and send structured clarification requests to the reporter.
              </p>
              <Button
                size="sm"
                variant="secondary"
                loading={busyAction === 'clarifications'}
                onClick={handleGenerateClarifications}
              >
                <Sparkles className="w-3.5 h-3.5" /> Generate Clarification Questions
              </Button>
            </div>

            {ai.missingInfo?.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <p className="font-semibold text-navy-800 mb-1">Missing Info from Triage</p>
                <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                  {ai.missingInfo.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            )}

            {clarifications && (
              <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-teal-900">AI Suggested Questions (click to populate)</p>
                  <ProviderPill provider={clarifications.provider} model={clarifications.model} />
                </div>
                <div className="space-y-1.5">
                  {clarifications.questions.map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setReqQuestion(q)}
                      className="w-full text-left rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-[11px] text-navy-800 hover:bg-teal-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {clarifications.rationale && (
                  <p className="text-[10px] text-slate-600 italic">{clarifications.rationale}</p>
                )}
              </div>
            )}

            <div className="rounded-lg border border-slate-200 p-3 space-y-2 bg-slate-50">
              <p className="font-semibold text-navy-800">Send Structured Clarification Request</p>
              <textarea
                rows={2}
                value={reqQuestion}
                onChange={(e) => setReqQuestion(e.target.value)}
                placeholder="Question for citizen (e.g., How deep is the water and is the road passable?)"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Reason (optional, e.g., Required for verification)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={reqDeadline}
                  onChange={(e) => setReqDeadline(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <Button
                size="sm"
                variant="primary"
                loading={busyAction === 'send-clarification'}
                onClick={handleSendClarification}
              >
                <Send className="w-3.5 h-3.5" /> Send Clarification Request
              </Button>
            </div>

            {requests.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-navy-800">Sent Requests ({requests.length})</p>
                {requests.map((r) => (
                  <div key={r._id} className="rounded-lg border border-slate-200 p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-navy-900">{r.question}</p>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          r.status === 'answered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    {r.reason && <p className="text-[10px] text-slate-500">Reason: {r.reason}</p>}
                    {r.citizenReply ? (
                      <p className="rounded bg-emerald-50 border border-emerald-200 p-2 text-[11px] text-emerald-900">
                        <b>Citizen reply:</b> {r.citizenReply}
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-400">Awaiting citizen reply…</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PRIORITY RECOMMENDATION */}
        {activeTab === 'priority' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-[10px] text-slate-500 uppercase">Citizen Reported Category</p>
                <p className="font-bold text-navy-900 mt-0.5">{incident.category}</p>
                {incident.isSos && <p className="text-[10px] text-emergency-600 font-bold">SOS Flagged</p>}
              </div>
              <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-2.5">
                <p className="text-[10px] text-teal-700 uppercase">AI Suggested Priority</p>
                <p className="font-bold text-navy-900 mt-0.5">{priorityRec.suggestedPriority || ai.suggestedPriority || 'P3 - Standard'}</p>
                {priorityRec.safetyFloorApplied && (
                  <p className="text-[10px] text-amber-700 font-semibold">Deterministic safety floor applied</p>
                )}
              </div>
              <div className="rounded-lg border border-navy-200 bg-navy-50/40 p-2.5">
                <p className="text-[10px] text-navy-700 uppercase">Admin-Approved Priority</p>
                <p className="font-bold text-navy-900 mt-0.5">{incident.approvedPriority || 'Not yet approved'}</p>
              </div>
            </div>

            {priorityRec.reasons?.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="font-semibold text-navy-800 mb-1">Reasoning & Supporting Facts</p>
                <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                  {priorityRec.reasons.map((r, i) => <li key={i}>{r}</li>)}
                  {(priorityRec.supportingFacts || []).map((f, i) => <li key={`f-${i}`}>{f}</li>)}
                </ul>
              </div>
            )}

            {priorityRec.recommendedNextAction && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 text-amber-900">
                <b>Recommended next action:</b> {priorityRec.recommendedNextAction}
                {priorityRec.uncertainty && <p className="text-[10px] mt-1 opacity-80">{priorityRec.uncertainty}</p>}
              </div>
            )}

            <div className="rounded-lg border border-slate-200 p-3 bg-slate-50 flex flex-wrap items-center gap-2">
              <select
                value={approvedPriorityDraft}
                onChange={(e) => setApprovedPriorityDraft(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input
                value={priorityNote}
                onChange={(e) => setPriorityNote(e.target.value)}
                placeholder="Justification note (logged to AuditLog)…"
                className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <Button
                size="sm"
                variant="primary"
                loading={busyAction === 'priority'}
                onClick={handleApprovePriority}
              >
                Approve Priority
              </Button>
            </div>
          </div>
        )}

        {/* TAB 6: RESPONSE PLAN */}
        {activeTab === 'plan' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">
                  {plan?.generatedAt ? `Generated: ${formatDateTime(plan.generatedAt)}` : 'No plan generated yet'}
                </span>
                {plan && <ProviderPill provider={plan.provider} model={plan.model} />}
              </div>
              <Button
                size="sm"
                variant="primary"
                loading={busyAction === 'plan'}
                onClick={handleGeneratePlan}
              >
                <Sparkles className="w-3.5 h-3.5" /> {plan ? 'Regenerate Plan' : 'Generate Response Plan'}
              </Button>
            </div>

            {!plan ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-slate-500">
                Click &ldquo;Generate Response Plan&rdquo; for an AI-assisted coordination checklist, safety precautions, and responder briefing.
              </p>
            ) : (
              <div className="space-y-2.5 rounded-lg border border-teal-200 bg-teal-50/30 p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <p><b>Recommended Dept:</b> {plan.recommendedDepartment}</p>
                  <p><b>Escalation Advice:</b> {plan.escalationAdvice || 'Standard review'}</p>
                </div>
                <p className="rounded bg-white border border-teal-100 p-2">
                  <b>Responder Briefing:</b> {plan.responderBrief}
                </p>
                <div>
                  <b>Action Checklist:</b>
                  <ul className="list-disc list-inside text-slate-700 mt-0.5 space-y-0.5">
                    {(plan.checklist || []).map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
                <div>
                  <b>Safety Precautions:</b>
                  <ul className="list-disc list-inside text-amber-800 mt-0.5 space-y-0.5">
                    {(plan.safetyPrecautions || []).map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
                {plan.suggestedResources?.length > 0 && (
                  <div>
                    <b>Suggested General Resources (unconfirmed availability):</b>{' '}
                    <span className="text-slate-700">{plan.suggestedResources.join(' • ')}</span>
                  </div>
                )}
                <p className="text-[10px] text-slate-500 italic">{plan.disclaimer}</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: AI HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-2">
            {history.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-slate-500">
                No AI history entries recorded yet on this report.
              </p>
            ) : (
              <ol className="space-y-2 border-l-2 border-teal-200 pl-3.5">
                {history.map((h, idx) => (
                  <li key={h._id || idx} className="relative rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="w-2 h-2 rounded-full bg-teal-500 absolute -left-[19px] top-3" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold uppercase text-[10px] text-navy-900">
                          {h.kind.replace(/_/g, ' ')}
                        </span>
                        <ProviderPill provider={h.provider} model={h.model} />
                      </div>
                      <span className="text-[10px] text-slate-400">{formatDateTime(h.createdAt)}</span>
                    </div>
                    <p className="text-navy-800 mt-1">{h.summary}</p>
                    <div className="flex flex-wrap gap-2 mt-1 text-[10px] text-slate-500">
                      {h.suggestedCategory && <span>Category: <b>{h.suggestedCategory}</b></span>}
                      {h.suggestedSeverity && <span>Severity: <b>{h.suggestedSeverity}</b></span>}
                      {h.suggestedPriority && <span>Priority: <b>{h.suggestedPriority}</b></span>}
                      {typeof h.confidence === 'number' && <span>Confidence: <b>{Math.round(h.confidence * 100)}%</b></span>}
                      <span>Actor: {h.actorName} ({h.actorRole})</span>
                    </div>
                    {h.payload?.previousSeverity && h.payload.previousSeverity !== h.suggestedSeverity && (
                      <p className="text-[10px] text-amber-700 mt-0.5">
                        Severity changed: {h.payload.previousSeverity} → {h.suggestedSeverity}
                      </p>
                    )}
                    {h.payload?.previousCategory && h.payload.previousCategory !== h.suggestedCategory && (
                      <p className="text-[10px] text-amber-700 mt-0.5">
                        Category changed: {h.payload.previousCategory} → {h.suggestedCategory}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
