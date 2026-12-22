import React from 'react';
import {
  Sparkles,
  ShieldCheck,
  MapPin,
  Clock,
  GitCompareArrows,
  Languages,
  AlertTriangle,
} from 'lucide-react';
import { Modal } from './ui/Card';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from './ui/Badge';
import { formatDateTime, formatCoords } from '../lib/formatters';
import { resolveMediaUrl } from '../lib/api';

export const IncidentDetailModal = ({ incident, onClose, footer }) => {
  if (!incident) return null;

  const coords = formatCoords(incident.coordinates);
  const ai = incident.aiAnalysis || {};

  return (
    <Modal
      open={Boolean(incident)}
      onClose={onClose}
      title={`${incident.reportId} — ${incident.title}`}
      subtitle={`Submitted ${formatDateTime(incident.createdAt)} • Category: ${incident.category}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Status Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={incident.severity} source={incident.severitySource} />
          <VerificationBadge status={incident.verificationStatus} />
          <StatusBadge status={incident.incidentStatus} />
          {incident.isDemo && <DemoTag />}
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
              <span className="truncate">
                {incident.address || 'No manual address provided'}
              </span>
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
                <a
                  key={idx}
                  href={resolveMediaUrl(url)}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-lg overflow-hidden border border-slate-200 hover:border-teal-500 transition-colors"
                >
                  <img
                    src={resolveMediaUrl(url)}
                    alt={`Incident attachment ${idx + 1}`}
                    className="w-full h-28 object-cover"
                  />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Clear Separation: AI Preliminary Assessment */}
        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
              <Sparkles className="w-3.5 h-3.5" />
              AI Preliminary Assessment (Unverified)
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white border border-teal-200 text-teal-700">
              {ai.provider === 'groq'
                ? `Groq (${ai.model || 'LLM'})`
                : 'Rule-based fallback'}
            </span>
          </div>

          <p className="text-sm text-navy-800">
            {ai.summary || incident.aiSummary || 'No AI summary generated.'}
          </p>

          {ai.translatedSummary && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-white border border-teal-100 p-2.5 text-xs text-slate-700">
              <Languages className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-navy-800">
                  Multilingual Summary ({ai.detectedLanguage}):
                </span>{' '}
                {ai.translatedSummary}
              </div>
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white rounded-lg p-2 border border-teal-100">
              <p className="text-[10px] text-slate-500">AI Category</p>
              <p className="font-semibold text-navy-800">{ai.category || '—'}</p>
            </div>
            <div className="bg-white rounded-lg p-2 border border-teal-100">
              <p className="text-[10px] text-slate-500">AI Severity</p>
              <p className="font-semibold text-navy-800">{ai.severity || '—'}</p>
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

          {ai.assistanceRequired?.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                Suggested Assessment Needs:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ai.assistanceRequired.map((item, i) => (
                  <span
                    key={i}
                    className="text-[11px] bg-white border border-slate-200 rounded-md px-2 py-0.5 text-slate-700"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          <p className="mt-3 text-[11px] text-teal-800 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            Confidence reflects text-classification certainty, NOT real-world emergency severity. Emergency services are NOT dispatched automatically.
          </p>
        </div>

        {/* Linked Duplicate Candidates */}
        {incident.relatedReports?.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 mb-2">
              <GitCompareArrows className="w-3.5 h-3.5" />
              Potentially Related / Duplicate Reports ({incident.relatedReports.length})
            </div>
            <p className="text-[11px] text-amber-700 mb-2">
              Reports are never deleted automatically. Review linked items below before verifying.
            </p>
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
                  <div className="flex items-center gap-2 shrink-0">
                    {rel.distanceMeters != null && (
                      <span className="text-slate-500">{rel.distanceMeters}m away</span>
                    )}
                    <span className="font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                      {Math.round(rel.similarityScore * 100)}% match
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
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
    </Modal>
  );
};
