import React, { useEffect, useState } from 'react';
import { Download, Clock, ShieldCheck, Flag } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Layout } from '../../components/Layout';
import { Card, StatCard } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useDemo } from '../../context/DemoContext';
import { API_BASE_URL, api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export const AdminAnalyticsPage = () => {
  const { includeDemo } = useDemo();
  const toast = useToast();
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    api
      .get(`/admin/analytics?includeDemo=${includeDemo}`)
      .then((res) => setAnalytics(res.data.analytics))
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [includeDemo, toast]);

  const downloadCsv = async () => {
    try {
      const token = localStorage.getItem('civicshield_token');
      const res = await fetch(`${API_BASE_URL}/api/admin/export/csv?includeDemo=${includeDemo}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `civicshield-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV export downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Layout
      title="Analytics & Reporting"
      subtitle="Database-grounded metrics, resolution times, and CSV data export."
      actions={
        <Button variant="teal" size="sm" onClick={downloadCsv}>
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Verification Rate"
            value={analytics ? `${analytics.verificationRate ?? 0}%` : '—'}
            icon={ShieldCheck}
            accent="teal"
          />
          <StatCard
            label="Avg Resolution Time"
            value={
              analytics?.avgResolutionHours != null
                ? `${analytics.avgResolutionHours} hrs`
                : 'N/A'
            }
            helper="Computed from stored timestamps"
            icon={Clock}
            accent="navy"
          />
          <StatCard
            label="Flagged for Review"
            value={analytics ? analytics.suspiciousCount ?? 0 : '—'}
            helper="Neutral human-verification queue"
            icon={Flag}
            accent="amber"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">7-Day Incident Trend</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics?.dailyTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#16B8A6" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">Verification Breakdown</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.byVerification || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#101B35" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
};
