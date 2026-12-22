import React, { useEffect, useState } from 'react';
import { History, Download } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DemoTag } from '../../components/ui/Badge';
import { useDemo } from '../../context/DemoContext';
import { API_BASE_URL, api } from '../../lib/api';
import { formatDateTime } from '../../lib/formatters';

export const AdminAuditLogPage = () => {
  const { includeDemo } = useDemo();
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api
      .get(`/admin/audit-logs?includeDemo=${includeDemo}`)
      .then((res) => setLogs(res.data.logs || []));
  }, [includeDemo]);

  const exportCsv = async () => {
    const token = localStorage.getItem('civicshield_token');
    const res = await fetch(`${API_BASE_URL}/api/admin/audit-logs/export/csv?includeDemo=${includeDemo}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civicshield-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout
      title="Audit Logs"
      subtitle="Immutable-style append-only trail of administrator verification and coordination actions."
      actions={
        <Button size="sm" variant="secondary" onClick={exportCsv}>
          <Download className="w-3.5 h-3.5" /> Export CSV
        </Button>
      }
    >
      <Card className="overflow-hidden">
        {logs.length === 0 ? (
          <EmptyState icon={History} title="No audit logs recorded yet" />
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log._id} className="p-4 flex flex-wrap items-start justify-between gap-2 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-navy-800 bg-slate-100 px-2 py-0.5 rounded">
                      {log.action}
                    </span>
                    {log.reportId && (
                      <span className="font-mono text-teal-700 font-semibold">{log.reportId}</span>
                    )}
                    {log.isDemo && <DemoTag />}
                  </div>
                  <p className="text-slate-600">
                    By <b>{log.adminName || log.adminId?.name}</b>
                  </p>
                  {log.details && Object.keys(log.details).length > 0 && (
                    <pre className="text-[11px] bg-slate-50 border border-slate-200 rounded p-2 text-slate-600 overflow-x-auto max-w-xl">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  )}
                </div>
                <span className="text-slate-400 whitespace-nowrap">{formatDateTime(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Layout>
  );
};
