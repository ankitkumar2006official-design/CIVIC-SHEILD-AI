import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export const AdminNotificationsPage = () => {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', message: '', targetRole: '' });
  const [sending, setSending] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const { data } = await api.post('/admin/notifications/broadcast', form);
      toast.success(data.message);
      setForm({ title: '', message: '', targetRole: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Layout
      title="Notification Broadcasts"
      subtitle="Send persistent safety advisories to citizens, volunteers, or all users."
    >
      <Card className="max-w-xl p-6">
        <form onSubmit={send} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-navy-800 mb-1">Audience</label>
            <select
              value={form.targetRole}
              onChange={(e) => setForm((f) => ({ ...f, targetRole: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All active users</option>
              <option value="citizen">Citizens only</option>
              <option value="volunteer">Volunteers only</option>
              <option value="admin">Admins only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-800 mb-1">Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Heavy Rainfall Advisory"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-800 mb-1">Message</label>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              placeholder="Write a clear, factual advisory without unverified claims…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" variant="primary" loading={sending}>
            <Send className="w-4 h-4" /> Send Broadcast
          </Button>
        </form>
      </Card>
    </Layout>
  );
};
