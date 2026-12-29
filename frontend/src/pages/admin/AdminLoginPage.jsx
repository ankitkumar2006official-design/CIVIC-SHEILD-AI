import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Globe,
  LogIn,
} from 'lucide-react';
import { Logo } from '../../components/Logo';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../../i18n/translations';
import { getErrorMessage } from '../../lib/api';

// Matches App.jsx ADMIN_ALL so authorized existing admin/verifier accounts work;
// strictly rejects citizen, volunteer, responder, and unknown/undefined roles.
const AUTHORIZED_ADMIN_ROLES = new Set(['admin', 'super_admin', 'department_admin', 'verifier']);

export const AdminLoginPage = () => {
  const { login, logout } = useAuth();
  const toast = useToast();
  const { lang, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isHi = lang === 'hi';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email.trim(), password, 'admin');
      const userRoles = Array.isArray(user?.roles) && user.roles.length ? user.roles : [user?.role];
      if (!user || !userRoles.some((r) => AUTHORIZED_ADMIN_ROLES.has(r))) {
        logout();
        setError('This account does not have administrator permissions.');
        return;
      }
      toast.success(
        isHi ? `कमांड सेंटर में स्वागत है, ${user.name}` : `Welcome to Command Centre, ${user.name}`
      );
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isHi ? 'प्रशासक प्रमाणीकरण विफल रहा।' : 'Invalid administrator email or password.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071426] via-[#0B1B30] to-[#10243B] text-[#F8FAFC] flex flex-col relative overflow-x-hidden">
      <div className="pointer-events-none absolute inset-0 cs-intel-grid opacity-55" aria-hidden="true" />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-2 flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0">
          <Logo dark />
        </Link>

        <div
          className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 p-0.5 text-[11px] font-semibold"
          role="group"
          aria-label="Language switcher"
        >
          <Globe className="w-3.5 h-3.5 text-[#22D3C5] ml-1.5 mr-1 hidden sm:inline" />
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              className={`px-2 py-1 rounded-md transition-colors ${
                lang === l.code
                  ? 'bg-[#22D3C5] text-[#071426] font-bold'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full max-w-md space-y-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3C5] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isHi ? 'खाता चयन पर वापस जाएँ' : 'Back to Account Selection'}
          </Link>

          <div className="bg-white text-[#0F172A] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-[#0B1B30] text-[#22D3C5] border border-[#22D3C5]/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  <Lock className="w-3 h-3" />
                  {isHi ? 'अधिकृत कमांड प्रवेश' : 'Authorised Command Access'}
                </span>
                <h1 className="text-xl font-extrabold text-[#0F172A] leading-tight mt-0.5">
                  {isHi ? 'प्रशासक लॉग इन' : 'Administrator Login'}
                </h1>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  {isHi ? 'पंजीकृत ईमेल पता' : 'Registered email address'}
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@organization.org"
                  className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  {isHi ? 'पासवर्ड' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isHi ? 'अपना पासवर्ड दर्ज करें' : 'Enter administrator password'}
                    className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] pl-3 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 p-0.5 text-slate-500 hover:text-slate-900"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                <LogIn className="w-4 h-4" />
                {isHi ? 'साइन इन करें' : 'Sign In'}
              </Button>
            </form>

            <div className="pt-3 border-t border-slate-100 text-center space-y-1.5">
              <p className="text-[11px] text-slate-500">
                {isHi
                  ? 'प्रशासक खाते केवल अधिकृत सिस्टम प्रशासकों द्वारा बनाए जाते हैं। सभी कार्य ऑडिट लॉग में दर्ज होते हैं।'
                  : 'Administrator accounts are provisioned by authorised system owners. All actions are audit-logged.'}
              </p>
              <Link to="/login" className="inline-block text-xs font-semibold text-teal-700 hover:underline">
                {isHi ? 'खाता चयन पर वापस जाएँ' : 'Back to Account Selection'}
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-4 px-4 text-center text-xs text-slate-400">
        CivicShield AI — AI-Powered Emergency Intelligence &amp; Response Coordination
      </footer>
    </div>
  );
};
