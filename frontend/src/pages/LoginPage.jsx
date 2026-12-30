import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Users,
  HeartHandshake,
  AlertCircle,
  FlaskConical,
  LogIn,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Globe,
  Lock,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import { getRoleHome } from '../components/ProtectedRoute';
import { api, getErrorMessage } from '../lib/api';

const ROLE_SETS = {
  admin: new Set(['admin', 'super_admin', 'department_admin', 'verifier']),
  citizen: new Set(['citizen']),
  volunteer: new Set(['volunteer', 'responder']),
};

const ROLE_CARDS = [
  {
    id: 'admin',
    icon: ShieldCheck,
    title: { en: 'Sign in as Administrator', hi: 'प्रशासक के रूप में साइन इन करें' },
    desc: {
      en: 'Manage emergency operations, verify incidents, coordinate departments and monitor response activities.',
      hi: 'आपातकालीन संचालन प्रबंधित करें, घटनाएँ सत्यापित करें, विभाग समन्वित करें और प्रतिक्रिया की निगरानी करें।',
    },
    cta: { en: 'Continue as Admin', hi: 'एडमिन के रूप में जारी रखें' },
    badge: { en: 'Restricted Access', hi: 'प्रतिबंधित प्रवेश' },
    iconBg: 'bg-[#0B1B30] text-[#22D3C5] border-[#22D3C5]/30',
    accentBorder: 'hover:border-[#22D3C5]',
    btnVariant: 'primary',
    canRegister: false,
  },
  {
    id: 'citizen',
    icon: Users,
    title: { en: 'Sign in as Citizen', hi: 'नागरिक के रूप में साइन इन करें' },
    desc: {
      en: 'Report emergencies, request assistance, track incidents and receive safety updates.',
      hi: 'आपातकाल की रिपोर्ट करें, सहायता माँगें, घटनाओं को ट्रैक करें और सुरक्षा अपडेट प्राप्त करें।',
    },
    cta: { en: 'Continue as Citizen', hi: 'नागरिक के रूप में जारी रखें' },
    badge: { en: 'Public Portal', hi: 'सार्वजनिक पोर्टल' },
    iconBg: 'bg-blue-50 text-[#3185FF] border-blue-200',
    accentBorder: 'hover:border-[#3185FF]',
    btnVariant: 'teal',
    canRegister: true,
  },
  {
    id: 'volunteer',
    icon: HeartHandshake,
    title: { en: 'Sign in as Volunteer', hi: 'स्वयंसेवक के रूप में साइन इन करें' },
    desc: {
      en: 'Coordinate with response teams, accept assignments and support emergency operations.',
      hi: 'प्रतिक्रिया टीमों के साथ समन्वय करें, कार्य स्वीकार करें और आपातकालीन संचालन में सहायता करें।',
    },
    cta: { en: 'Continue as Volunteer', hi: 'स्वयंसेवक के रूप में जारी रखें' },
    badge: { en: 'Responder Ops', hi: 'सहायता पोर्टल' },
    iconBg: 'bg-teal-50 text-teal-700 border-teal-200',
    accentBorder: 'hover:border-teal-500',
    btnVariant: 'primary',
    canRegister: true,
  },
];

const roleLabel = (role) => {
  if (ROLE_SETS.admin.has(role)) return 'Administrator';
  if (ROLE_SETS.volunteer.has(role)) return 'Volunteer';
  return 'Citizen';
};

export const LoginPage = () => {
  const { login, logout } = useAuth();
  const toast = useToast();
  const { lang, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedRole, setSelectedRole] = useState(null); // 'admin' | 'citizen' | 'volunteer' | null
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Demo accounts state (dedicated Demo Admin + collapsible Citizen/Volunteer demo drawer)
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoAdmin, setDemoAdmin] = useState(null);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [demoLoaded, setDemoLoaded] = useState(false);
  const [demoNotice, setDemoNotice] = useState('');

  useEffect(() => {
    api
      .get('/demo/info')
      .then((res) => {
        setDemoAdmin(res.data.demoAdmin || null);
        // Keep citizen/volunteer accounts separate from the dedicated Hackathon Demo Administrator
        setDemoAccounts((res.data.accounts || []).filter((a) => a.role !== 'admin'));
      })
      .catch(() => {
        setDemoAdmin(null);
        setDemoAccounts([]);
      })
      .finally(() => setDemoLoaded(true));
  }, []);

  const handleDemoAdminClick = () => {
    const emailToUse = demoAdmin?.email || 'admin.demo@civicshield.ai';
    setSelectedRole('admin');
    setEmail(emailToUse);
    setError('');
    if (demoAdmin?.enabled === false) {
      setPassword('');
      setDemoNotice(
        demoAdmin.instructions ||
          'Hackathon Demo Administrator access is disabled in this environment.'
      );
      return;
    }
    if (demoAdmin?.credentialsAvailable && demoAdmin?.password) {
      setPassword(demoAdmin.password);
      setDemoNotice('Demo Administrator credentials filled. Click "Continue as Admin" to sign in.');
    } else {
      setPassword('');
      setDemoNotice(
        demoAdmin?.instructions ||
          'Email filled. Obtain DEMO_ADMIN_PASSWORD from the hackathon organizer or backend environment settings, then click Sign In.'
      );
    }
  };

  const activeCard = ROLE_CARDS.find((c) => c.id === selectedRole) || null;
  const isHi = lang === 'hi';

  const selectRole = (roleId) => {
    setSelectedRole(roleId);
    setError('');
    setShowPassword(false);
  };

  const goBack = () => {
    setSelectedRole(null);
    setError('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRole) return;
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password, selectedRole);
      const userRoles = Array.isArray(user.roles) && user.roles.length ? user.roles : [user.role];
      const actualAllowed = ROLE_SETS[selectedRole];
      // SECURITY: Never trust the selected role card — verify the user's real backend roles
      if (!userRoles.some((r) => actualAllowed?.has(r))) {
        logout();
        setError(
          selectedRole === 'admin'
            ? 'This account does not have administrator permissions.'
            : `Your account does not currently have ${
                selectedRole === 'volunteer' ? 'Volunteer' : 'Citizen'
              } access. Contact an authorized administrator to request this role.`
        );
        return;
      }

      toast.success(isHi ? `स्वागत है, ${user.name}` : `Welcome back, ${user.name}`);
      const requestedFrom = location.state?.from;
      const roleHome = getRoleHome(user.activeRole || selectedRole);
      const safeFrom =
        requestedFrom &&
        ((selectedRole === 'admin' && requestedFrom.startsWith('/admin')) ||
          (selectedRole === 'volunteer' && requestedFrom.startsWith('/volunteer')) ||
          (selectedRole === 'citizen' && requestedFrom.startsWith('/citizen')))
          ? requestedFrom
          : roleHome;
      navigate(safeFrom, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, isHi ? 'साइन इन नहीं हो सका।' : 'Unable to sign in.'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (acc) => {
    if (!acc.password) {
      toast.error('Demo autofill passwords are disabled in this environment.');
      return;
    }
    const targetRole = ROLE_SETS.admin.has(acc.role)
      ? 'admin'
      : ROLE_SETS.volunteer.has(acc.role)
      ? 'volunteer'
      : 'citizen';
    setSelectedRole(targetRole);
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071426] via-[#0B1B30] to-[#10243B] text-[#F8FAFC] flex flex-col relative overflow-x-hidden">
      {/* Subtle tactical grid */}
      <div className="pointer-events-none absolute inset-0 cs-intel-grid opacity-55" aria-hidden="true" />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-2 flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0">
          <Logo dark />
        </Link>

        <div className="flex items-center gap-2.5">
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
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12 w-full max-w-6xl mx-auto">
        <AnimatePresence mode="wait">
          {!selectedRole ? (
            <motion.div
              key="role-select"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="w-full space-y-8"
            >
              {/* Heading */}
              <div className="text-center max-w-2xl mx-auto space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#22D3C5]/35 bg-[#22D3C5]/10 px-3 py-1 text-[11px] font-semibold text-[#22D3C5] uppercase tracking-wider">
                  <Lock className="w-3 h-3" />
                  {isHi ? 'रोल-आधारित सुरक्षित प्रवेश' : 'Role-Based Secure Access'}
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                  {isHi ? 'CivicShield AI में आपका स्वागत है' : 'Welcome to CivicShield AI'}
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {isHi
                    ? 'आपातकालीन प्रतिक्रिया प्रणाली से जुड़ने के लिए अपना पोर्टल चुनें।'
                    : 'Choose your access portal to connect with the emergency response ecosystem.'}
                </p>
              </div>

              {/* Three Prominent Role Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
                {ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <motion.div
                      key={card.id}
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.18 }}
                      className={`group rounded-2xl bg-white text-[#0F172A] border-2 border-slate-200 ${card.accentBorder} shadow-2xl p-6 flex flex-col justify-between gap-5 transition-colors`}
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

                      <div className="space-y-2">
                        <Button
                          variant={card.btnVariant}
                          size="lg"
                          onClick={() => selectRole(card.id)}
                          className="w-full"
                        >
                          {isHi ? card.cta.hi : card.cta.en}
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                        {card.canRegister ? (
                          <p className="text-center text-[11px] text-slate-500">
                            {isHi ? 'नए उपयोगकर्ता?' : 'New here?'}{' '}
                            <Link
                              to={`/register?role=${card.id}`}
                              className="font-semibold text-teal-700 hover:underline"
                            >
                              {isHi ? 'खाता बनाएँ' : 'Create account'}
                            </Link>
                          </p>
                        ) : (
                          <p className="text-center text-[11px] text-slate-400">
                            {isHi
                              ? 'प्रशासक खाते केवल अधिकृत प्रक्रिया से बनते हैं।'
                              : 'Provisioned through authorised access only.'}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Security & Privacy Note */}
              <p className="text-center text-xs text-slate-400 max-w-xl mx-auto">
                {isHi
                  ? 'JWT प्रमाणीकरण, bcrypt पासवर्ड सुरक्षा और बैकएंड रोल सत्यापन द्वारा सुरक्षित। आपकी चुनी हुई कार्ड भूमिका केवल लॉगिन इंटरफ़ेस के लिए है — वास्तविक अनुमति सर्वर द्वारा जाँची जाती है।'
                  : 'Protected with JWT authentication, bcrypt hashing, and backend role verification. Your selected portal card never overrides server-assigned permissions.'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="role-form"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-md space-y-4"
            >
              <button
                type="button"
                onClick={goBack}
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
                    <h1 className="text-xl font-extrabold text-[#0F172A] leading-tight">
                      {isHi ? activeCard.title.hi : activeCard.title.en}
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

                {demoNotice && selectedRole === 'admin' && !error && (
                  <div
                    role="status"
                    className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2"
                  >
                    <FlaskConical className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>{demoNotice}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {isHi ? 'पंजीकृत ईमेल पता' : 'Registered email address'}
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-300 bg-white text-[#0F172A] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22D3C5]"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {isHi ? 'पासवर्ड' : 'Password'}
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isHi ? 'अपना पासवर्ड दर्ज करें' : 'Enter your password'}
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
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {isHi
                        ? 'पासवर्ड भूल गए? कृपया सिस्टम प्रशासक से रीसेट का अनुरोध करें।'
                        : 'Forgot password? Self-service reset is not enabled yet — contact your administrator.'}
                    </p>
                  </div>

                  <Button
                    type="submit"
                    variant={activeCard.btnVariant}
                    size="lg"
                    loading={loading}
                    className="w-full"
                  >
                    <LogIn className="w-4 h-4" />
                    {isHi ? activeCard.cta.hi : activeCard.cta.en}
                  </Button>
                </form>

                <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600">
                  {activeCard.canRegister ? (
                    <>
                      {isHi ? 'खाता नहीं है?' : "Don't have an account?"}{' '}
                      <Link
                        to={`/register?role=${activeCard.id}`}
                        className="font-semibold text-teal-700 hover:underline"
                      >
                        {isHi
                          ? `${activeCard.id === 'volunteer' ? 'स्वयंसेवक' : 'नागरिक'} खाता बनाएँ`
                          : `Create ${activeCard.id} account`}
                      </Link>
                    </>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      {isHi
                        ? 'प्रशासक खातों का सार्वजनिक पंजीकरण उपलब्ध नहीं है। सभी कार्य ऑडिट लॉग में दर्ज होते हैं।'
                        : 'Public Administrator registration is disabled. All admin actions are audit-logged.'}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dedicated Hackathon Demo Access (Admin Demo + separate Citizen/Volunteer accounts) */}
        <div className="w-full max-w-2xl mt-8 space-y-3">
          <div className="rounded-2xl border border-[#22D3C5]/35 bg-[#0B1B30]/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#22D3C5] flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4" />
                Hackathon Demo Access
              </p>
              <p className="text-[11px] text-slate-300">
                Dedicated <span className="font-mono text-white">{demoAdmin?.email || 'admin.demo@civicshield.ai'}</span> sandbox — simulated records only, never touches real citizen data.
              </p>
            </div>
            <Button
              type="button"
              variant="teal"
              size="sm"
              onClick={handleDemoAdminClick}
              className="shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              Login as Demo Administrator
            </Button>
          </div>

          <div className="rounded-xl border border-amber-400/35 bg-[#0B1B30]/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setDemoOpen((o) => !o)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-amber-200 hover:bg-white/5 transition-colors"
              aria-expanded={demoOpen}
            >
              <span className="inline-flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-400" />
                {isHi ? 'नागरिक व स्वयंसेवक डेमो खाते' : 'Try Citizen & Volunteer Demo Accounts'}
              </span>
              {demoOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {demoOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-white/10 space-y-2.5 text-xs">
                {!demoLoaded ? (
                  <p className="text-slate-300">Checking available demo accounts…</p>
                ) : demoAccounts.length === 0 ? (
                  <p className="text-slate-300">
                    No demo accounts are currently available. Seed them locally with{' '}
                    <code className="rounded bg-black/30 px-1.5 py-0.5 text-amber-200">
                      npm run seed:demo
                    </code>{' '}
                    inside <code className="rounded bg-black/30 px-1 py-0.5">backend/</code>.
                  </p>
                ) : !demoAccounts.some((a) => a.password) ? (
                  <p className="text-slate-300">
                    Demo credential autofill is disabled in production for security. Enter your
                    registered credentials above.
                  </p>
                ) : (
                  <>
                    <p className="text-[11px] text-amber-100/80">
                      Click any simulated account below to autofill its portal login form (requires{' '}
                      <code className="rounded bg-black/30 px-1 py-0.5">npm run seed:demo</code>):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {demoAccounts.map((acc) => (
                        <button
                          key={acc.email}
                          type="button"
                          onClick={() => fillDemo(acc)}
                          className="flex items-center justify-between text-left rounded-lg bg-white/5 border border-amber-300/25 hover:border-amber-300/70 hover:bg-white/10 px-3 py-2 text-xs transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-white capitalize block">
                              {roleLabel(acc.role)} ({acc.name})
                            </span>
                            <span className="text-slate-300 font-mono text-[10px] truncate block">
                              {acc.email}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-[#22D3C5] shrink-0 ml-2">
                            Fill →
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-4 px-4 text-center text-xs text-slate-400">
        CivicShield AI — AI-Powered Emergency Intelligence &amp; Response Coordination
      </footer>
    </div>
  );
};
