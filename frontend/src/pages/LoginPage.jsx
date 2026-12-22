import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, FlaskConical, LogIn } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getRoleHome } from '../components/ProtectedRoute';
import { api, getErrorMessage } from '../lib/api';

export const LoginPage = () => {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState([]);

  useEffect(() => {
    api
      .get('/demo/info')
      .then((res) => setDemoAccounts(res.data.accounts || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}`);
      const next = location.state?.from || getRoleHome(user.role);
      navigate(next, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to sign in.'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-5/12 bg-navy-800 text-white p-12 flex-col justify-between">
        <Link to="/">
          <Logo dark />
        </Link>
        <div className="space-y-4">
          <h2 className="text-3xl font-bold leading-tight">
            Trusted coordination when communities need clarity.
          </h2>
          <p className="text-navy-200 text-sm leading-relaxed">
            Access your role-specific workspace to report emergencies, coordinate safe volunteer
            assistance, or monitor live geospatial intelligence from the command centre.
          </p>
        </div>
        <p className="text-xs text-navy-300">
          Secured with JWT authentication, bcrypt hashing, and strict role-based access control.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex justify-center mb-2">
            <Link to="/">
              <Logo />
            </Link>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-card p-6 sm:p-7">
            <h1 className="text-xl font-bold text-navy-800">Sign in to CivicShield AI</h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your registered email and password to continue.
            </p>

            {error && (
              <div className="mt-4 rounded-lg bg-emergency-50 border border-emergency-200 px-3 py-2.5 text-xs text-emergency-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                <LogIn className="w-4 h-4" />
                Sign In
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-600">
              Don’t have an account?{' '}
              <Link to="/register" className="font-semibold text-teal-700 hover:underline">
                Create citizen or volunteer account
              </Link>
            </p>
          </div>

          {/* Demo Accounts Quick-Fill */}
          {demoAccounts.length > 0 && (
            <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 mb-2">
                <FlaskConical className="w-3.5 h-3.5" />
                Hackathon Demo Accounts (Simulated)
              </div>
              <p className="text-[11px] text-amber-800 mb-2.5">
                Click to autofill credentials after running <code className="bg-amber-100 px-1 rounded">npm run seed:demo</code>:
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc)}
                    className="flex items-center justify-between text-left rounded-lg bg-white border border-amber-200 hover:border-amber-400 px-3 py-2 text-xs transition-colors"
                  >
                    <div>
                      <span className="font-semibold text-navy-800 capitalize">{acc.role}</span>
                      <span className="text-slate-500 ml-2 font-mono text-[11px]">{acc.email}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-amber-700">Fill →</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
