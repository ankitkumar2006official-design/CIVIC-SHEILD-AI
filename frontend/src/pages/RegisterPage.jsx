import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Users,
  HeartHandshake,
  AlertCircle,
  UserPlus,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Globe,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import { getRoleHome } from '../components/ProtectedRoute';
import { getErrorMessage, api } from '../lib/api';

const ROLE_CARDS = [
  {
    id: 'admin',
    icon: ShieldCheck,
    title: { en: 'Administrator', hi: 'प्रशासक' },
    desc: {
      en: 'Manage emergency operations, verify incidents, coordinate departments and monitor response.',
      hi: 'आपातकालीन संचालन प्रबंधित करें, घटनाएँ सत्यापित करें और विभाग समन्वित करें।',
    },
    cta: { en: 'Continue as Administrator', hi: 'प्रशासक के रूप में जारी रखें' },
    badge: { en: 'Authorised Only', hi: 'केवल अधिकृत' },
    iconBg: 'bg-[#0B1B30] text-[#22D3C5] border-[#22D3C5]/30',
    accentBorder: 'hover:border-[#22D3C5]',
    btnVariant: 'primary',
  },
  {
    id: 'citizen',
    icon: Users,
    title: { en: 'Citizen', hi: 'नागरिक' },
    desc: {
      en: 'Report emergencies with photos and GPS, track verification status and receive safety updates.',
      hi: 'फ़ोटो और GPS के साथ आपातकाल रिपोर्ट करें, स्थिति ट्रैक करें और सुरक्षा अपडेट पाएँ।',
    },
    cta: { en: 'Register as Citizen', hi: 'नागरिक पंजीकरण करें' },
    badge: { en: 'Public Account', hi: 'सार्वजनिक खाता' },
    iconBg: 'bg-blue-50 text-[#3185FF] border-blue-200',
    accentBorder: 'hover:border-[#3185FF]',
    btnVariant: 'teal',
  },
  {
    id: 'volunteer',
    icon: HeartHandshake,
    title: { en: 'Volunteer', hi: 'स्वयंसेवक' },
    desc: {
      en: 'Support safe community assistance tasks, accept assignments and coordinate with response teams.',
      hi: 'सुरक्षित सामुदायिक सहायता कार्य स्वीकार करें और टीमों के साथ समन्वय करें।',
    },
    cta: { en: 'Register as Volunteer', hi: 'स्वयंसेवक पंजीकरण करें' },
    badge: { en: 'Community Support', hi: 'सामुदायिक सहायता' },
    iconBg: 'bg-teal-50 text-teal-700 border-teal-200',
    accentBorder: 'hover:border-teal-500',
    btnVariant: 'primary',
  },
];

export const RegisterPage = () => {
  const { register } = useAuth();
  const toast = useToast();
  const { lang, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const paramRole = searchParams.get('role');
  const initialRole = ['admin', 'citizen', 'volunteer'].includes(paramRole) ? paramRole : null;

  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    city: '',
    serviceArea: '',
    skillsText: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isHi = lang === 'hi';
  const activeCard = ROLE_CARDS.find((c) => c.id === selectedRole) || null;

  const selectRole = (roleId) => {
    setSelectedRole(roleId);
    setError('');
    setSuccessMsg('');
    setShowPassword(false);
  };

  const handleAdminBootstrap = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register-admin-bootstrap', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      localStorage.setItem('civicshield_token', data.token);
      localStorage.setItem('civicshield_user', JSON.stringify(data.user));
      setSuccessMsg(data.message);
      toast.success('Authorized Administrator account activated!');
      window.location.href = '/admin';
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Administrator bootstrap registration failed. Check authorized email and bootstrap password.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedRole !== 'citizen' && selectedRole !== 'volunteer') return;
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        // SECURITY: Only citizen/volunteer allowed; backend Zod schema & controller also enforce this strictly
        role: selectedRole,
        phone: form.phone.trim(),
        city: form.city.trim(),
        serviceArea: selectedRole === 'volunteer' ? form.serviceArea.trim() : '',
        skills:
          selectedRole === 'volunteer' && form.skillsText
            ? form.skillsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
      };
      const user = await register(payload);
      setSuccessMsg(
        isHi ? 'खाता सफलतापूर्वक बनाया गया!' : 'Account created successfully! Redirecting…'
      );
      toast.success(isHi ? 'खाता सफलतापूर्वक बनाया गया!' : 'Account created successfully!');
      navigate(getRoleHome(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, isHi ? 'पंजीकरण विफल रहा।' : 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071426] via-[#0B1B30] to-[#10243B] text-[#F8FAFC] flex flex-col relative overflow-x-hidden">
      {/* Subtle grid */}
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

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12 w-full max-w-6xl mx-auto">
        <AnimatePresence mode="wait">
          {!selectedRole ? (
            <motion.div
              key="reg-roles"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="w-full space-y-8"
            >
              <div className="text-center max-w-2xl mx-auto space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#22D3C5]/35 bg-[#22D3C5]/10 px-3 py-1 text-[11px] font-semibold text-[#22D3C5] uppercase tracking-wider">
                  <UserPlus className="w-3 h-3" />
                  {isHi ? 'खाता पंजीकरण' : 'Account Registration'}
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                  {isHi ? 'CivicShield AI से जुड़ें' : 'Create your CivicShield AI account'}
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {isHi
                    ? 'अपना खाता प्रकार चुनें। प्रशासक खाते केवल अधिकृत सिस्टम प्रशासकों द्वारा बनाए जाते हैं।'
                    : 'Choose an account type to get started. Administrator accounts are provisioned securely.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
                {ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <motion.div
                      key={card.id}
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.18 }}
                      className={`rounded-2xl bg-white text-[#0F172A] border-2 border-slate-200 ${card.accentBorder} shadow-2xl p-6 flex flex-col justify-between gap-5 transition-colors`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${card.iconBg}`}>
                            <Icon className="w-6 h-6" />
                          </div>
                          <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            {isHi ? card.badge.hi : card.badge.en}
                          </span>
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-[#0F172A]">
                            {isHi ? card.title.hi : card.title.en}
                          </h2>
                          <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                            {isHi ? card.desc.hi : card.desc.en}
                          </p>
                        </div>
                      </div>

                      <Button
                        variant={card.btnVariant}
                        size="lg"
                        onClick={() => selectRole(card.id)}
                        className="w-full"
                      >
                        {isHi ? card.cta.hi : card.cta.en}
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </motion.div>
                  );
                })}
              </div>

              <p className="text-center text-xs text-slate-300">
                {isHi ? 'पहले से खाता है?' : 'Already registered?'}{' '}
                <Link to="/login" className="font-semibold text-[#22D3C5] hover:underline">
                  {isHi ? 'लॉग इन पर वापस जाएँ' : 'Back to Login'}
                </Link>
              </p>
            </motion.div>
          ) : selectedRole === 'admin' ? (
            <motion.div
              key="reg-admin-restricted"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-md space-y-4"
            >
              <button
                type="button"
                onClick={() => selectRole(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3C5] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {isHi ? 'भूमिका चयन पर वापस जाएँ' : 'Back to Role Selection'}
              </button>

              <div className="bg-white text-[#0F172A] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5">
                <div className="flex items-start gap-3.5">
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${activeCard.iconBg}`}>
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                      {isHi ? 'प्रतिबंधित पंजीकरण' : 'Restricted Provisioning'}
                    </span>
                    <h1 className="text-xl font-extrabold text-[#0F172A]">
                      {isHi ? 'प्रशासक खाता पहुँच' : 'Administrator Account Access'}
                    </h1>
                  </div>
                </div>

                <div
                  role="status"
                  className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1"
                >
                  <p className="font-bold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    Restricted one-time bootstrap registration
                  </p>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Permits only the single project-owner email configured on the backend using{' '}
                    <code className="rounded bg-amber-100 px-1">ADMIN_BOOTSTRAP_PASSWORD</code>.
                    Auto-disables permanently once activated.
                  </p>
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

                {successMsg && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <form onSubmit={handleAdminBootstrap} className="space-y-3.5">
                  <div>
                    <label htmlFor="adm-reg-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Full name
                    </label>
                    <input
                      id="adm-reg-name"
                      required
                      minLength={2}
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Primary Administrator"
                      className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-reg-email" className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Authorized email address
                    </label>
                    <input
                      id="adm-reg-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="authorized-owner@example.com"
                      className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-reg-password" className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Bootstrap password
                    </label>
                    <div className="relative">
                      <input
                        id="adm-reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={form.password}
                        onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                        placeholder="Matches ADMIN_BOOTSTRAP_PASSWORD"
                        className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-900"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                    <ShieldCheck className="w-4 h-4" />
                    Register Authorized Administrator
                  </Button>
                </form>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <Link to="/admin/login" className="font-semibold text-teal-700 hover:underline">
                    Already registered? Admin Login →
                  </Link>
                  <Link to="/login" className="text-slate-500 hover:text-slate-900">
                    Back to Login
                  </Link>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`reg-form-${selectedRole}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-lg space-y-4"
            >
              <button
                type="button"
                onClick={() => selectRole(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3C5] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {isHi ? 'भूमिका चयन पर वापस जाएँ' : 'Back to Role Selection'}
              </button>

              <div className="bg-white text-[#0F172A] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5">
                <div className="flex items-start gap-3.5">
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${activeCard.iconBg}`}>
                    <activeCard.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      {isHi ? activeCard.badge.hi : activeCard.badge.en}
                    </span>
                    <h1 className="text-xl font-extrabold text-[#0F172A]">
                      {isHi ? activeCard.cta.hi : activeCard.cta.en}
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

                {successMsg && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {isHi ? 'पूरा नाम' : 'Full name'}
                      </label>
                      <input
                        id="reg-name"
                        required
                        minLength={2}
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {isHi ? 'फ़ोन (वैकल्पिक)' : 'Phone (optional)'}
                      </label>
                      <input
                        id="reg-phone"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {isHi ? 'ईमेल पता' : 'Email address'}
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {isHi ? 'पासवर्ड (न्यूनतम 8 अक्षर)' : 'Password (min 8 chars)'}
                      </label>
                      <div className="relative">
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={form.password}
                          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                          className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-900"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-city" className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {isHi ? 'शहर' : 'City'}
                      </label>
                      <input
                        id="reg-city"
                        value={form.city}
                        onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                      />
                    </div>
                  </div>

                  {selectedRole === 'volunteer' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label htmlFor="reg-area" className="block text-xs font-semibold text-[#0F172A] mb-1">
                          {isHi ? 'पसंदीदा सेवा क्षेत्र' : 'Preferred service area'}
                        </label>
                        <input
                          id="reg-area"
                          value={form.serviceArea}
                          onChange={(e) => setForm((f) => ({ ...f, serviceArea: e.target.value }))}
                          placeholder="e.g., Central Zone, Sector 12"
                          className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-skills" className="block text-xs font-semibold text-[#0F172A] mb-1">
                          {isHi ? 'कौशल (अल्पविराम से अलग)' : 'Skills (comma-separated)'}
                        </label>
                        <input
                          id="reg-skills"
                          value={form.skillsText}
                          onChange={(e) => setForm((f) => ({ ...f, skillsText: e.target.value }))}
                          placeholder="e.g., First Aid Awareness, Logistics, Hindi & English"
                          className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                        />
                      </div>
                      <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                        {isHi
                          ? 'स्वयंसेवकों को केवल सुरक्षित, गैर-खतरनाक सामुदायिक सहायता कार्य दिए जाते हैं।'
                          : 'Volunteers are assigned only to safe, non-hazardous community assistance tasks. Never attempt dangerous rescue operations without official authorisation.'}
                      </p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant={activeCard.btnVariant}
                    size="lg"
                    loading={loading}
                    className="w-full"
                  >
                    <UserPlus className="w-4 h-4" />
                    {isHi ? activeCard.cta.hi : activeCard.cta.en}
                  </Button>
                </form>

                <p className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600">
                  {isHi ? 'पहले से खाता है?' : 'Already registered?'}{' '}
                  <Link to="/login" className="font-semibold text-teal-700 hover:underline">
                    {isHi ? 'लॉग इन पर वापस जाएँ' : 'Back to Login'}
                  </Link>
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-4 px-4 text-center text-xs text-slate-400">
        CivicShield AI — AI-Powered Emergency Intelligence &amp; Response Coordination
      </footer>
    </div>
  );
};
