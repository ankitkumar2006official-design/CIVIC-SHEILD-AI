import React from 'react';
import {
  SEVERITY_COLORS,
  VERIFICATION_STYLES,
  STATUS_STYLES,
  ASSIGNMENT_STATUS_STYLES,
} from '../../lib/constants';

export const SeverityBadge = ({ severity, source }) => {
  const style = SEVERITY_COLORS[severity] || SEVERITY_COLORS.Medium;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${style.bg} ${style.text} ${style.border}`}
      title={
        source === 'admin_verified'
          ? 'Severity confirmed by administrator'
          : 'Preliminary AI-assessed severity (requires verification)'
      }
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {severity}
      {source === 'ai_preliminary' && (
        <span className="text-[10px] opacity-75 font-medium">(AI)</span>
      )}
    </span>
  );
};

export const VerificationBadge = ({ status }) => {
  const cls = VERIFICATION_STYLES[status] || VERIFICATION_STYLES.Pending;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
};

export const StatusBadge = ({ status }) => {
  const cls = STATUS_STYLES[status] || STATUS_STYLES.Submitted;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
};

export const AssignmentBadge = ({ status }) => {
  const cls = ASSIGNMENT_STATUS_STYLES[status] || ASSIGNMENT_STATUS_STYLES.pending;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${cls}`}>
      {status?.replace('_', ' ')}
    </span>
  );
};

export const DemoTag = () => (
  <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
    Simulated
  </span>
);
