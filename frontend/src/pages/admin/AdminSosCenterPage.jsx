import React, { useEffect, useState, useCallback } from 'react';
import { PhoneCall, ShieldAlert, CheckCircle2, Flame, AlertTriangle } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { useDemo } from '../../context/DemoContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';
import { formatDateTime, formatCoords } from '../../lib/formatters';

export const AdminSosCenterPage = () => {
  const { includeDemo } = useDemo();
  const { socket } = useSocket();
  const toast = useToast();
  const [sosReports, setSosReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/admin/incidents?isSos=true&includeDemo=${includeDemo}&limit=50`);
      setSosReports(data.incidents || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [includeDemo, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onNew = () => load();
    socket.on('incident:new', onNew);
    socket.on('incident:updated', onNew);
    return () => {
      socket.off('incident:new', onNew);
      socket.off('incident:updated', onNew);
    };
  }, [socket, load]);

  const acknowledge = async (inc) => {
    setBusyId(inc._id);
    try {
      await api.post(`/admin/incidents/${inc._id}/acknowledge`, {
        note: 'SOS acknowledged in Command Center for immediate verification.',
      });
      toast.success(`SOS ${inc.reportId} acknowledged.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const escalate = async (inc) => {
    setBusyId(inc._id);
    try {
      await api.patch(`/admin/incidents/${inc._id}/severity`, {
        severity: 'Critical',
        note: 'Escalated inside SOS Control Center.',
      });
      toast.success(`${inc.reportId} escalated to Critical.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const markHandled = async (inc) => {
    setBusyId(inc._id);
    try {
      await api.patch(`/incidents/${inc._id}/status`, {
        incidentStatus: 'Resolved',
        note: 'SOS report marked handled by command administrator.',
      });
      toast.success(`${inc.reportId} marked Resolved.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Layout
      title="SOS Emergency Control Center"
      subtitle="Dedicated high-priority triage for citizen SOS submissions."
    >
      <div className="space-y-5">
        <div className="rounded-xl bg-emergency-600 text-white px-4 py-3 text-xs flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            <strong>Important:</strong> CivicShield AI does <strong>NOT</strong> automatically contact
            official police (100), fire (101), or ambulance (108 / 112) services. Administrators must
            coordinate with official emergency services directly where life safety is at risk.
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : sosReports.length === 0 ? (
          <Card>
            <EmptyState
              icon={PhoneCall}
              title="No active SOS reports"
              description="Urgent citizen SOS reports submitted from /citizen/sos will appear here immediately."
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {sosReports.map((inc) => {
              const coords = formatCoords(inc.coordinates);
              return (
                <Card
                  key={inc._id}
                  className={`p-5 border-l-4 ${
                    inc.incidentStatus === 'Resolved'
                      ? 'border-l-teal-500'
                      : inc.acknowledgedAt
                      ? 'border-l-amber-500'
                      : 'border-l-emergency-600'
                  } space-y-3`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-emergency-600 text-white text-[10px] font-bold uppercase">
                          SOS
                        </span>
                        <span className="font-mono text-xs font-bold text-navy-800">{inc.reportId}</span>
                        <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                        <VerificationBadge status={inc.verificationStatus} />
                        <StatusBadge status={inc.incidentStatus} />
                        {inc.isDemo && <DemoTag />}
                      </div>
                      <h3 className="text-sm font-bold text-navy-800">{inc.title}</h3>
                      <p className="text-xs text-slate-700 leading-relaxed">{inc.description}</p>
                    </div>
                    <div className="text-[11px] text-slate-500 text-right">
                      <p>{formatDateTime(inc.createdAt)}</p>
                      {inc.acknowledgedAt && (
                        <p className="text-teal-700 font-semibold mt-0.5">
                          Ack: {formatDateTime(inc.acknowledgedAt)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 flex flex-wrap gap-4 border-t border-slate-100 pt-2.5">
                    <span>
                      <b>Reporter:</b> {inc.reportedBy?.name || 'Anonymous'}
                      {inc.reportedBy?.phone ? ` (${inc.reportedBy.phone})` : ''}
                    </span>
                    <span><b>Address:</b> {inc.address || 'Not provided'}</span>
                    <span><b>GPS:</b> {coords || 'Not shared'}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!inc.acknowledgedAt && (
                      <Button size="sm" variant="emergency" loading={busyId === inc._id} onClick={() => acknowledge(inc)}>
                        <AlertTriangle className="w-3.5 h-3.5" /> Acknowledge SOS
                      </Button>
                    )}
                    {inc.severity !== 'Critical' && (
                      <Button size="sm" variant="dangerOutline" loading={busyId === inc._id} onClick={() => escalate(inc)}>
                        <Flame className="w-3.5 h-3.5" /> Escalate Critical
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setSelected(inc)}>
                      Inspect Full Record
                    </Button>
                    {inc.incidentStatus !== 'Resolved' && (
                      <Button size="sm" variant="teal" loading={busyId === inc._id} onClick={() => markHandled(inc)}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Handled
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <IncidentDetailModal incident={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
};
