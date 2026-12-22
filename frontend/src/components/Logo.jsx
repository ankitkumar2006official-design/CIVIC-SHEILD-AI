import React from 'react';

export const Logo = ({ dark = false, compact = false }) => (
  <div className="inline-flex items-center gap-2.5 select-none">
    <div className="relative flex items-center justify-center w-9 h-9 rounded-lg bg-navy-800 border border-navy-600/40 shrink-0 shadow-sm">
      <svg
        viewBox="0 0 36 36"
        className="w-6 h-6"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M18 3L5.5 8.2V17.4C5.5 25.1 10.8 31.6 18 33.8C25.2 31.6 30.5 25.1 30.5 17.4V8.2L18 3Z"
          stroke="#16B8A6"
          strokeWidth="2.4"
          fill="#101B35"
        />
        <path
          d="M11.5 18.2H14.8L16.8 13.4L19.6 22.8L21.5 18.2H24.5"
          stroke="#E5484D"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="9.6" r="1.7" fill="#16B8A6" />
      </svg>
    </div>
    {!compact && (
      <div className="leading-tight">
        <div
          className={`text-base font-bold tracking-tight ${
            dark ? 'text-white' : 'text-navy-800'
          }`}
        >
          CivicShield <span className="text-teal-500">AI</span>
        </div>
        <div
          className={`text-[10px] font-medium tracking-wider uppercase ${
            dark ? 'text-navy-200' : 'text-slate-500'
          }`}
        >
          Intelligence for Safer Communities
        </div>
      </div>
    )}
  </div>
);
