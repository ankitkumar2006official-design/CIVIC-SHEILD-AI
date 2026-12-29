import React from 'react';

export const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-2xl border border-slate-200/85 shadow-card ${className}`}>
    {children}
  </div>
);

export const StatCard = ({ label, value, icon: Icon, accent = 'navy', helper }) => {
  const accents = {
    navy: { box: 'bg-[#EEF2F8] text-[#10243B] border-[#D6DFEE]', bar: 'bg-[#173653]' },
    blue: { box: 'bg-blue-50 text-blue-700 border-blue-200', bar: 'bg-[#3185FF]' },
    red: { box: 'bg-red-50 text-red-600 border-red-200', bar: 'bg-[#EF4444]' },
    orange: { box: 'bg-orange-50 text-orange-600 border-orange-200', bar: 'bg-orange-500' },
    teal: { box: 'bg-teal-50 text-teal-700 border-teal-200', bar: 'bg-[#22D3C5]' },
    emerald: { box: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-[#10B981]' },
    amber: { box: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-[#F59E0B]' },
    slate: { box: 'bg-slate-100 text-slate-700 border-slate-200', bar: 'bg-slate-500' },
  };
  const style = accents[accent] || accents.navy;

  return (
    <Card className="relative overflow-hidden p-5 flex items-start justify-between gap-4 hover:shadow-elevated transition-shadow">
      <span className={`absolute top-0 left-0 right-0 h-0.5 ${style.bar}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
          {label}
        </p>
        <p className="mt-1.5 text-2xl sm:text-[1.75rem] font-extrabold text-navy-800 tabular-nums leading-none">
          {value}
        </p>
        {helper && <p className="mt-1.5 text-[11px] text-slate-500 truncate">{helper}</p>}
      </div>
      {Icon && (
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.box}`}
        >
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
