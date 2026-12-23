import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, AlertTriangle } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { useSocket } from '../../context/SocketContext';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/formatters';

export const MyReportsPage = () => {
  const { socket } = useSocket();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const load = () =>
      api
        .get('/incidents/my-reports?limit=50')
        .then((res) => setReports(res.data.incidents || []))
        .finally(() => setLoading(false));
    load();
    if (!socket) return undefined;
    socket.on('incident:status', load);
    return () => socket.off('incident:status', load);
  }, [socket]);

  return (
    <Layout
      title="My Reported Incidents"
      subtitle="Track AI assessments, verification decisions, and response progress."
      actions={
        <Link to="/citizen/report">
          <Button variant="emergency" size="sm">
            <AlertTriangle className="w-3.5 h-3.5" /> New Report
          </Button>
        </Link>
      }
    >
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : reports.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No reports yet"
            description="Submit an emergency report to receive a tracking ID and real-time updates."
            action={
              <Link to="/citizen/report">
                <Button variant="emergency" size="sm">Report Emergency</Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Report</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reports.map((inc) => (
                  <tr
                    key={inc._id}
                    onClick={() => setSelected(inc)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-navy-800">{inc.reportId}</span>
                        {inc.isDemo && <DemoTag />}
                      </div>
                      <p className="text-slate-600 mt-0.5 max-w-xs truncate">{inc.title}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{inc.category}</td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                    </td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={inc.verificationStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inc.incidentStatus} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(inc.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <IncidentDetailModal
        incident={selected}
        onClose={() => setSelected(null)}
        onRefresh={(updated) => {
          setSelected(updated);
          setReports((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
        }}
      />
    </Layout>
  );
};
