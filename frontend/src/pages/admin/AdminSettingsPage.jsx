import React, { useEffect, useState } from 'react';
import { Activity, Database, Cpu, Radio, Sun, Moon, KeyRound } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';

export const AdminSettingsPage = () => {
  const { isDark, toggleTheme } = useTheme();
  const { connected } = useSocket();
  const toast = useToast();
  const [health, setHealth] = useState(null);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/health').then((res) => setHealth(res.data)).catch(() => {});
  }, []);

  const changePassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/auth/change-password', pwForm);
      toast.success(data.message);
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout
      title="Administrator Settings"
      subtitle="Live system health, interface theme, and account security (no secrets exposed)."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl">
        <Card className="p-6 space-y-4">
          <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-600" /> System Health Overview
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Database className="w-4 h-4 text-teal-600" /> MongoDB Atlas
              </span>
              <span className={`font-bold ${health?.databaseConnected ? 'text-teal-700' : 'text-emergency-600'}`}>
                {health ? (health.databaseConnected ? 'Connected' : 'Disconnected') : 'Checking…'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Cpu className="w-4 h-4 text-teal-600" /> AI Engine
              </span>
              <span className="font-bold text-navy-800">
                {health?.ai ? `${health.ai.mode} (${health.ai.model})` : 'Checking…'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Radio className="w-4 h-4 text-teal-600" /> Real-Time Socket.IO
              </span>
              <span className={`font-bold ${connected ? 'text-teal-700' : 'text-amber-700'}`}>
                {connected ? 'Live' : 'Reconnecting'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <span className="font-medium text-slate-700">Vision Support</span>
              <span className="font-semibold text-slate-600">
                {health?.ai?.visionSupported ? 'Enabled' : 'Text-only model active'}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            API keys, JWT secrets, and database connection strings are never transmitted to the browser.
          </p>
        </Card>

        <div className="space-y-6">
          <Card className="p-6 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-navy-800">Interface Theme</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current mode: {isDark ? 'Dark Command Mode' : 'Light Mode'}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              Switch to {isDark ? 'Light' : 'Dark'}
            </Button>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-teal-600" /> Update Admin Password
            </h3>
            <form onSubmit={changePassword} className="space-y-3">
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                placeholder="Current password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                placeholder="New password (min 8 characters)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit" variant="primary" loading={saving}>Update Password</Button>
            </form>
          </Card>
        </div>
      </div>
    </Layout>
  );
};
