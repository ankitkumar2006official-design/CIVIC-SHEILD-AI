import React, { useEffect, useState, useCallback } from 'react';
import { Clock, AlertTriangle, CheckCircle2, Flame } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, StatCard } from '../../components/ui/Card';
import { SeverityBadge, DemoTag } from '../../components/ui/Badge';
import { useDemo } from '../../context/DemoContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';

export const AdminSlaPage = () => {
  const { includeDemo } = useDemo();
  const toast = useToast();
  const [verifyTargetHrs, setVerifyTargetHrs] = useState(4);
  const [resolveTargetHrs, setResolveTargetHrs] = useState(24);
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get(
        `/admin/sla?includeDemo=${includeDemo}&verifyTargetHrs=${verifyTargetHrs}&resolveTargetHrs=${resolveTargetHrs}`
      );
      setData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [includeDemo, verifyTargetHrs, resolveTargetHrs, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const m = data?.metrics || {};

  return (
    <Layout
      title="Operational Performance & Internal Targets"
      subtitle="Configurable internal CivicShield turnaround benchmarks — NOT official government SLAs."
      actions={
        <div className="flex items-center gap-2 text-xs">
          <label className="text-slate-600">
            Verify target (h):
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={verifyTargetHrs}
              onChange={(e) => setVerifyTargetHrs(Number(e.target.value) || 4)}
              className="ml-1 w-14 rounded border border-slate-300 px-1.5 py-1"
            />
          </label>
          <label className="text-slate-600">
            Resolve (h):
            <input
              type="number"
              min="1"
              value={resolveTargetHrs}
              onChange={(e) => setResolveTargetHrs(Number(e.target.value) || 24)}
              className="ml-1 w-14 rounded border border-slate-300 px-1.5 py-1"
            />
          </label>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Pending Cases" value={m.pendingCount ?? '—'} icon={Clock} accent="amber" />
          <StatCard label="Beyond Verify Target" value={m.breachedVerificationCount ?? '—'} icon={AlertTriangle} accent="red" />
          <StatCard label="Critical Unassigned" value={m.criticalUnassignedCount ?? '—'} icon={Flame} accent="orange" />
          <StatCard
            label="Avg Verification Time"
            value={m.avgVerificationHours != null ? `${m.avgVerificationHours} h` : 'N/A'}
            helper={`Avg resolution: ${m.avgResolutionHours != null ? `${m.avgResolutionHours} h` : 'N/A'}`}
            icon={CheckCircle2}
            accent="teal"
          />
        </div>

        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-navy-800">Ageing Pending Verification Cases</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="px-4 py-3">Report</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Age (hrs)</th>
                  <th className="px-4 py-3">Target Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.ageingCases || []).map((c) => (
                  <tr key={c._id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-navy-800">{c.reportId}</span>
                        {c.isDemo && <DemoTag />}
                      </div>
                      <p className="text-slate-600 truncate max-w-xs">{c.title}</p>
                    </td>
                    <td className="px-4 py-3"><SeverityBadge severity={c.severity} /></td>
                    <td className="px-4 py-3 font-mono font-semibold">{c.ageHours}h</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          c.breachedVerifyTarget
                            ? 'bg-emergency-50 text-emergency-700'
                            : 'bg-teal-50 text-teal-700'
                        }`}
                      >
                        {c.breachedVerifyTarget ? 'Review Overdue' : 'Within Target'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Layout>
  );
};
