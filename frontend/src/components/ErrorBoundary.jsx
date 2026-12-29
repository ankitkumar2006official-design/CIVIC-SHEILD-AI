import React from 'react';
import { ShieldAlert, RefreshCw, Home } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message ? String(error.message).slice(0, 180) : 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error, info) {
    console.error('[CivicShield UI ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#071426] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-white/15 bg-[#10243B] p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-red-500/15 border border-red-400/35 text-red-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold">Interface Recovery Mode</h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                A display error interrupted this view. No backend records or submitted reports were
                affected.
              </p>
              {this.state.message && (
                <p className="mt-2 text-[11px] font-mono text-slate-400 bg-black/25 rounded-lg px-3 py-2 break-words">
                  {this.state.message}
                </p>
              )}
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#22D3C5] text-[#071426] px-4 py-2 text-xs font-bold hover:opacity-90"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reload View
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/5 text-white px-4 py-2 text-xs font-semibold hover:bg-white/10"
              >
                <Home className="w-3.5 h-3.5" /> Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
