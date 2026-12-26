import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  MapPin,
  Clock,
  GitCompareArrows,
  Languages,
  AlertTriangle,
  Printer,
  Upload,
  Flag,
  History,
} from 'lucide-react';
import { Modal } from './ui/Card';
import { Button } from './ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from './ui/Badge';
import { formatDateTime, formatCoords } from '../lib/formatters';
import { api, resolveMediaUrl, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const IncidentDetailModal = ({ incident, onClose, onRefresh, footer }) => {
  const { user } = useAuth();
  const toast = useToast();
  const [evNote, setEvNote] = useState('');
  const [evFiles, setEvFiles] = useState([]);
  const [uploadingEv, setUploadingEv] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [replyTexts, setReplyTexts] = useState({});
  const [replyFiles, setReplyFiles] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState('');

  if (!incident) return null;

  const submitClarificationReply = async (requestId) => {
    const reply = (replyTexts[requestId] || '').trim();
    const files = replyFiles[requestId] || [];
    if (!reply && !files.length) return;
    setSendingReplyId(requestId);
    try {
      const fd = new FormData();
      fd.append('reply', reply);
      files.forEach((f) => fd.append('images', f));
      const { data } = await api.post(`/incidents/${incident._id}/evidence-requests/${requestId}/reply`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Clarification submitted.');
      setReplyTexts((m) => ({ ...m, [requestId]: '' }));
      setReplyFiles((m) => ({ ...m, [requestId]: [] }));
      onRefresh?.(data.incident);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSendingReplyId('');
    }
  };

  const coords = formatCoords(incident.coordinates);
  const ai = incident.aiAnalysis || {};
  const canSubmitEvidence =
    user &&
    (user.id === (incident.reportedBy?._id || incident.reportedBy) ||
      ['admin', 'super_admin', 'department_admin'].includes(user.role));

  const submitEvidence = async (e) => {
    e.preventDefault();
    if (!evNote.trim() && !evFiles.length) return;
    setUploadingEv(true);
    try {
      const fd = new FormData();
      fd.append('note', evNote.trim());
      evFiles.forEach((f) => fd.append('images', f));
      const { data } = await api.post(`/incidents/${incident._id}/evidence`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Additional evidence submitted.');
      setEvNote('');
      setEvFiles([]);
      onRefresh?.(data.incident);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploadingEv(false);
    }
  };

  const downloadSummary = () => {
    const text = [
      `CIVICSHIELD AI — INCIDENT REPORT`,
      `Report ID: ${incident.reportId}`,
      `Title: ${incident.title}`,
      `Category: ${incident.category}`,
      `Severity: ${incident.severity} (${incident.severitySource})`,
      `Verification: ${incident.verificationStatus}`,
      `Status: ${incident.incidentStatus}`,
      `Submitted: ${formatDateTime(incident.createdAt)}`,
      `Address: ${incident.address || 'Not provided'}`,
      `GPS Coordinates: ${coords || 'Not provided'}`,
      `Simulated Demo: ${incident.isDemo ? 'YES' : 'NO'}`,
      ``,
      `ORIGINAL DESCRIPTION:`,
      incident.description,
      ``,
      `AI PRELIMINARY ASSESSMENT (${ai.provider || 'unavailable'}):`,
      ai.summary || incident.aiSummary || 'None',
      ai.translatedSummary ? `Translated Summary: ${ai.translatedSummary}` : '',
      ``,
      `DISCLAIMER: AI assessments are preliminary and not a verified emergency dispatch confirmation.`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${incident.reportId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={Boolean(incident)}
      onClose={onClose}
      title={`${incident.reportId} — ${incident.title}`}
      subtitle={`Submitted ${formatDateTime(incident.createdAt)} • Category: ${incident.category}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Status Bar + Download */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={incident.severity} source={incident.severitySource} />
            <VerificationBadge status={incident.verificationStatus} />
            <StatusBadge status={incident.incidentStatus} />
            {incident.isSos && (
              <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase bg-emergency-600 text-white">
                SOS
              </span>
            )}
            {incident.isDemo && <DemoTag />}
          </div>
          <Button size="sm" variant="secondary" onClick={downloadSummary}>
            <Printer className="w-3.5 h-3.5" /> Download Report
          </Button>
        </div>

        {/* Citizen Report Original */}
        <div className="rounded-xl border border-slate-200 p-4 bg-white">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Original Citizen Report
          </h3>
          <p className="text-sm text-navy-800 whitespace-pre-wrap leading-relaxed">
            {incident.description}
          </p>

          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{incident.address || 'No manual address provided'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                {coords
                  ? `Stored GPS: ${coords} (${incident.coordinateSource})`
                  : 'No coordinates stored'}
              </span>
            </div>
          </div>

          {incident.imageUrls?.length > 0 && (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {incident.imageUrls.map((url, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setLightboxUrl(resolveMediaUrl(url))}
                  className="block rounded-lg overflow-hidden border border-slate-200 hover:border-teal-500 transition-colors text-left"
                  title="Click to inspect full-screen"
                >
                  <img
                    src={resolveMediaUrl(url)}
                    alt={`Incident attachment ${idx + 1}`}
                    loading="lazy"
                    className="w-full h-28 object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {incident.mediaIntegrity?.length > 0 && (
            <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-2.5 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Evidence SHA-256 Integrity Hashes
              </p>
              {incident.mediaIntegrity.map((m, idx) => (
                <p key={idx} className="text-[10px] font-mono text-slate-600 break-all">
                  #{idx + 1} ({m.mimeType}): {m.sha256}
                </p>
              ))}
              <p className="text-[10px] text-slate-400 italic">
                Hash verifies post-upload file integrity only — it does not prove photograph authenticity.
              </p>
            </div>
          )}

          {incident.videoUrls?.length > 0 && (
            <div className="mt-3 space-y-2">
              {incident.videoUrls.map((url, idx) => (
                <video
                  key={idx}
                  src={resolveMediaUrl(url)}
                  controls
                  className="w-full max-h-56 rounded-lg border border-slate-200 bg-black"
                />
              ))}
            </div>
          )}
        </div>

        {/* AI Preliminary Assessment */}
        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
              <Sparkles className="w-3.5 h-3.5" />
              AI Preliminary Assessment (Unverified)
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white border border-teal-200 text-teal-700">
              {ai.provider === 'groq' ? `Groq (${ai.model || 'LLM'})` : 'Rule-based fallback'}
            </span>
          </div>

          <p className="text-sm text-navy-800">
            {ai.summary || incident.aiSummary || 'No AI summary generated.'}
          </p>

          {ai.explanation && (
            <p className="text-xs text-slate-600">
              <strong>Severity rationale:</strong> {ai.explanation}
            </p>
          )}

          {ai.translatedSummary && (
            <div className="flex items-start gap-2 rounded-lg bg-white border border-teal-100 p-2.5 text-xs text-slate-700">
              <Languages className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-navy-800">
                  Normalized Summary ({ai.detectedLanguage}):
                </span>{' '}
                {ai.translatedSummary}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white rounded-lg p-2 border border-teal-100">
              <p className="text-[10px] text-slate-500">AI Category</p>
              <p className="font-semibold text-navy-800">{ai.category || '—'}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border border-teal-100">
              <p className="text-[10px] text-slate-500">Verification Priority</p>
              <p className="font-semibold text-navy-800">{ai.verificationPriority || 'Standard'}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border border-teal-100">
              <p className="text-[10px] text-slate-500">Classifier Confidence</p>
              <p className="font-semibold text-navy-800">
                {typeof (ai.confidence ?? incident.aiConfidence) === 'number'
                  ? `${Math.round((ai.confidence ?? incident.aiConfidence) * 100)}%`
                  : '—'}
              </p>
            </div>
            <div className="bg-white rounded-lg p-2 border border-teal-100">
              <p className="text-[10px] text-slate-500">Human Review</p>
              <p className="font-semibold text-amber-700">Required</p>
            </div>
          </div>

          {ai.recommendedSkills?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-600">Suggested volunteer skills:</span>
              {ai.recommendedSkills.map((sk) => (
                <span key={sk} className="bg-white border border-teal-200 rounded px-2 py-0.5 text-teal-800">
                  {sk}
                </span>
              ))}
            </div>
          )}

          {ai.missingInfo?.length > 0 && (
            <div className="text-[11px] text-slate-600">
              <strong>Helpful details to verify:</strong> {ai.missingInfo.join(' • ')}
            </div>
          )}

          {ai.visionNote && (
            <p className="text-[11px] text-slate-500 italic">{ai.visionNote}</p>
          )}

          <p className="text-[11px] text-teal-800 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            Confidence reflects text-classification certainty, NOT real-world severity. Emergency services are NOT dispatched automatically.
          </p>
        </div>

        {/* Review Flags (Neutral, non-accusatory) */}
        {incident.suspiciousFlags?.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
              <Flag className="w-3.5 h-3.5" /> Automated Review Flags (Human Verification Needed)
            </div>
            <ul className="space-y-1 text-xs text-amber-900 list-disc list-inside">
              {incident.suspiciousFlags.map((fl, idx) => (
                <li key={idx}>{fl.message}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Linked Duplicate Candidates */}
        {incident.relatedReports?.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 mb-2">
              <GitCompareArrows className="w-3.5 h-3.5" />
              Potentially Related / Duplicate Reports ({incident.relatedReports.length})
            </div>
            <div className="space-y-2">
              {incident.relatedReports.map((rel, i) => (
                <div
                  key={i}
                  className="bg-white rounded-lg border border-amber-200 p-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-navy-800">{rel.reportId}</span>
                    <span className="text-slate-600 ml-2">{rel.reason}</span>
                  </div>
                  <span className="font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    {Math.round(rel.similarityScore * 100)}% match
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Incident Timeline */}
        {incident.timeline?.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-800 mb-3">
              <History className="w-3.5 h-3.5 text-teal-600" /> Incident Timeline
            </div>
            <ol className="space-y-2.5 border-l-2 border-slate-200 pl-3.5">
              {incident.timeline.map((t, idx) => (
                <li key={idx} className="text-xs relative">
                  <span className="w-2 h-2 rounded-full bg-teal-500 absolute -left-[19px] top-1" />
                  <p className="font-semibold text-navy-800">{t.event}</p>
                  {t.detail && <p className="text-slate-600">{t.detail}</p>}
                  <p className="text-[10px] text-slate-400">
                    {t.actorName} ({t.actorRole}) • {formatDateTime(t.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Structured Clarification Requests from Admin */}
        {incident.evidenceRequests?.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Information Requests from Administrator ({incident.evidenceRequests.length})
            </div>
            {incident.evidenceRequests.map((req) => (
              <div key={req._id} className="rounded-lg border border-amber-200 bg-white p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-navy-900">{req.question}</p>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      req.status === 'answered'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
                {req.reason && <p className="text-[11px] text-slate-600"><b>Reason:</b> {req.reason}</p>}
                {req.deadline && (
                  <p className="text-[11px] text-slate-500"><b>Response deadline:</b> {formatDateTime(req.deadline)}</p>
                )}
                {req.status === 'answered' ? (
                  <div className="rounded bg-emerald-50 border border-emerald-200 p-2 text-emerald-900">
                    <b>Your reply:</b> {req.citizenReply}
                  </div>
                ) : canSubmitEvidence ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={replyTexts[req._id] || ''}
                      onChange={(e) => setReplyTexts((m) => ({ ...m, [req._id]: e.target.value }))}
                      placeholder="Write your clarification reply…"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(e) =>
                          setReplyFiles((m) => ({ ...m, [req._id]: Array.from(e.target.files || []).slice(0, 3) }))
                        }
                        className="text-[11px] text-slate-600"
                      />
                      <Button
                        size="sm"
                        variant="teal"
                        loading={sendingReplyId === req._id}
                        onClick={() => submitClarificationReply(req._id)}
                      >
                        Send Reply
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {/* Additional Evidence Upload */}
        {canSubmitEvidence && (
          <form onSubmit={submitEvidence} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
            <p className="text-xs font-bold text-navy-800 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-teal-600" /> Submit Additional Evidence
            </p>
            <input
              value={evNote}
              onChange={(e) => setEvNote(e.target.value)}
              placeholder="Add updated observation or landmark detail…"
              className="w-full text-xs rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => setEvFiles(Array.from(e.target.files || []).slice(0, 4))}
                className="text-xs text-slate-600"
              />
              <Button type="submit" size="sm" variant="teal" loading={uploadingEv}>
                Attach Update
              </Button>
            </div>
          </form>
        )}

        {/* Verification & Admin Notes */}
        {(incident.rejectionReason || incident.adminNotes?.length > 0 || incident.verificationStatus === 'Verified') && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-800 mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
              Verified Command Status & Notes
            </div>
            {incident.rejectionReason && (
              <p className="text-xs text-emergency-700 bg-emergency-50 border border-emergency-200 rounded p-2 mb-2">
                <strong>Rejection reason:</strong> {incident.rejectionReason}
              </p>
            )}
            {incident.adminNotes?.length > 0 ? (
              <ul className="space-y-2">
                {incident.adminNotes.map((n, i) => (
                  <li key={i} className="text-xs bg-white border border-slate-200 rounded-lg p-2.5">
                    <p className="text-navy-800">{n.note}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {n.authorName || 'Administrator'} • {formatDateTime(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No administrator notes added yet.</p>
            )}
          </div>
        )}

        {footer && <div className="pt-2 border-t border-slate-200">{footer}</div>}
      </div>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[1300] bg-navy-950/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl('')}
        >
          <img
            src={lightboxUrl}
            alt="Full-screen evidence view"
            className="max-w-full max-h-[90vh] rounded-lg border border-slate-600 shadow-2xl"
          />
          <button
            onClick={() => setLightboxUrl('')}
            className="absolute top-4 right-4 text-white bg-navy-800/80 hover:bg-navy-700 rounded-full px-3 py-1 text-sm font-bold"
          >
            ✕ Close
          </button>
        </div>
      )}
    </Modal>
  );
};
