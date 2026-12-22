import React from 'react';

export const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-xl border border-slate-200/80 shadow-card ${className}`}>
    {children}
  </div>
);

export const StatCard = ({ label, value, icon: Icon, accent = 'navy', helper }) => {
  const accents = {
    navy: 'bg-navy-50 text-navy-800',
    red: 'bg-emergency-50 text-emergency-600',
    orange: 'bg-orange-50 text-orange-600',
    teal: 'bg-teal-50 text-teal-600',
    amber: 'bg-amber-50 text-amber-600',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <Card className="p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
        <p className="mt-1.5 text-2xl font-bold text-navy-800 tabular-nums">{value}</p>
        {helper && <p className="mt-1 text-xs text-slate-500 truncate">{helper}</p>}
      </div>
      {Icon && (
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${accents[accent] || accents.navy}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </Card>
  );
};

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6">
    {Icon && (
      <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
    )}
    <h3 className="text-sm font-semibold text-navy-800">{title}</h3>
    {description && <p className="mt-1 text-xs text-slate-500 max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Skeleton = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded bg-slate-200/70 ${className}`} />
);

export const Modal = ({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[1050] flex items-center justify-center p-4 bg-navy-900/55 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white rounded-xl border border-slate-200 shadow-elevated overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-navy-800 truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-navy-800 rounded-lg p-1 hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-5 flex-1">{children}</div>
      </div>
    </div>
  );
};
