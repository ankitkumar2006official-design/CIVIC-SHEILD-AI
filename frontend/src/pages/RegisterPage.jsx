import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, UserPlus, Eye, EyeOff } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getRoleHome } from '../components/ProtectedRoute';
import { getErrorMessage } from '../lib/api';

export const RegisterPage = () => {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'volunteer' ? 'volunteer' : 'citizen';

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: initialRole,
    phone: '',
    city: '',
    serviceArea: '',
    skillsText: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role, // Backend also strictly blocks self-assignment of admin
        phone: form.phone,
        city: form.city,
        serviceArea: form.serviceArea,
        skills:
          form.role === 'volunteer' && form.skillsText
            ? form.skillsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
      };
      const user = await register(payload);
      toast.success('Account created successfully!');
      navigate(getRoleHome(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-lg space-y-5">
        <div className="flex justify-center">
          <Link to="/">
            <Logo />
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-card p-6 sm:p-7">
          <h1 className="text-xl font-bold text-navy-800">Create your account</h1>
          <p className="text-xs text-slate-500 mt-1">
            Join as a Citizen or Community Volunteer. Administrator accounts are provisioned securely.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-emergency-50 border border-emergency-200 px-3 py-2.5 text-xs text-emergency-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'citizen', label: 'Citizen', desc: 'Report & track incidents' },
                { id: 'volunteer', label: 'Volunteer', desc: 'Assist safely in community' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, role: opt.id }))}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    form.role === opt.id
                      ? 'border-teal-500 bg-teal-50/50 text-navy-800'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <p className="text-xs font-bold">{opt.label}</p>
                  <p className="text-[11px] opacity-80">{opt.desc}</p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">Full name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">Phone (optional)</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-800 mb-1">Email address</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">
                  Password (min 8 chars)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                <label className="block text-xs font-semibold text-navy-800 mb-1">City</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {form.role === 'volunteer' && (
              <div className="space-y-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-navy-800 mb-1">
                    Preferred service area
                  </label>
                  <input
                    value={form.serviceArea}
                    onChange={(e) => setForm((f) => ({ ...f, serviceArea: e.target.value }))}
                    placeholder="e.g., Central Zone, Sector 12"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-800 mb-1">
                    Skills (comma-separated)
                  </label>
                  <input
                    value={form.skillsText}
                    onChange={(e) => setForm((f) => ({ ...f, skillsText: e.target.value }))}
                    placeholder="e.g., First Aid Awareness, Logistics, Hindi & English"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  Volunteers are assigned only to safe, non-hazardous community assistance tasks. Never attempt dangerous rescue operations without official authorisation.
                </p>
              </div>
            )}

            <Button type="submit" variant="teal" size="lg" loading={loading} className="w-full">
              <UserPlus className="w-4 h-4" />
              Create Account
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-navy-800 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
