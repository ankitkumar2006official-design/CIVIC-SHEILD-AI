import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-navy-800 text-white hover:bg-navy-700 border-navy-800 focus:ring-navy-400',
  emergency: 'bg-emergency-500 text-white hover:bg-emergency-600 border-emergency-500 focus:ring-emergency-400',
  teal: 'bg-teal-600 text-white hover:bg-teal-700 border-teal-600 focus:ring-teal-400',
  secondary: 'bg-white text-navy-800 hover:bg-slate-50 border-slate-300 focus:ring-navy-300',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-navy-800 border-transparent',
  dangerOutline: 'bg-white text-emergency-600 hover:bg-emergency-50 border-emergency-200 focus:ring-emergency-300',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm font-semibold',
};

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-55 disabled:cursor-not-allowed ${
      VARIANTS[variant] || VARIANTS.primary
    } ${SIZES[size] || SIZES.md} ${className}`}
    {...props}
  >
    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
    {children}
  </button>
);
