import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, AlertCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../lib/api';

const ADMIN_ROLES = new Set(['admin', 'super_admin', 'department_admin', 'verifier']);

export const AdminLoginPage = () => {
  const { login, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (!ADMIN_ROLES.has(user.role)) {
        logout();
        setError('Access denied. This portal is restricted to authorised administrators and verifiers.');
        return;
      }
      toast.success(`Command Centre authenticated: ${user.name}`);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Administrator authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Link to="/"><Logo dark /></Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-teal-400 bg-navy-800 border border-teal-500/30 rounded-full px-3 py-1 mt-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Restricted Command Access
          </span>
        </div>

        <div className="bg-navy-800 rounded-xl border border-navy-700 p-7 shadow-2xl">
          <h1 className="text-lg font-bold text-white">Administrator Sign In</h1>
          <p className="text-xs text-navy-200 mt-1">
            Super Admins, Department Admins, Verifiers, and Responder Managers only.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-emergency-600/20 border border-emergency-500/50 px-3 py-2.5 text-xs text-emergency-100 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-navy-100 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@organization.org"
                className="w-full rounded-lg border border-navy-600 bg-navy-900 text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-100 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full rounded-lg border border-navy-600 bg-navy-900 text-white pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" variant="teal" size="lg" loading={loading} className="w-full">
              <Lock className="w-4 h-4" /> Enter Command Center
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-navy-300">
            Citizen or Volunteer?{' '}
            <Link to="/login" className="text-teal-400 font-semibold hover:underline">
              Use standard login
            </Link>
          </p>
        </div>

        <p className="text-center text-[11px] text-navy-400">
          All administrator actions are logged in an append-only audit trail.
        </p>
      </div>
    </div>
  );
};
