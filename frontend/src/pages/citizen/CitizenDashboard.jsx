import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  FileText,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, StatCard, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';
import { EMERGENCY_AWARENESS, SAFETY_DISCLAIMER } from '../../lib/constants';
import { formatRelativeTime } from '../../lib/formatters';

export const CitizenDashboard = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [myReports, setMyReports] = useState([]);
  const [verifiedIncidents, setVerifiedIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [mine, pub] = await Promise.all([
          api.get('/incidents/my-reports?limit=5'),
          api.get('/incidents/public'),
        ]);
        setMyReports(mine.data.incidents || []);
        setVerifiedIncidents((pub.data.incidents || []).slice(0, 5));
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load dashboard data.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const verifiedCount = myReports.filter((r) => r.verificationStatus === 'Verified').length;
  const pendingCount = myReports.filter((r) => r.verificationStatus === 'Pending').length;

  return (
    <Layout
      title={`Welcome, ${user?.name?.split(' ')[0] || 'Citizen'}`}
      subtitle="Report community hazards, track verification status, and stay informed."
      actions={
        <Link to="/citizen/report">
          <Button variant="emergency" size="sm">
            <AlertTriangle className="w-4 h-4" />
            Report Emergency
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Welcome Banner */}
        <Card className="p-5 sm:p-6 bg-navy-800 text-white border-navy-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-lg sm:text-xl font-bold">See a hazard? Report it clearly.</h2>
            <p className="text-xs sm:text-sm text-navy-200">
              Submit English or Hindi descriptions with optional photos and GPS. Our AI engine
              flags preliminary severity and potential duplicates for administrator review.
            </p>
          </div>
          <Link to="/citizen/report" className="shrink-0">
            <Button variant="emergency" size="lg">
              <AlertTriangle className="w-4 h-4" />
              Report an Emergency
            </Button>
          </Link>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="My Reports" value={myReports.length} icon={FileText} accent="navy" />
          <StatCard label="Awaiting Verification" value={pendingCount} icon={Clock} accent="amber" />
          <StatCard label="Verified Reports" value={verifiedCount} icon={CheckCircle2} accent="teal" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* My Recent Reports */}
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-800">My Reported Incidents</h3>
              <Link
                to="/citizen/my-reports"
                className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            {loading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : myReports.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No reports submitted yet"
                description="Your submitted emergency reports and their tracking IDs will appear here."
                action={
                  <Link to="/citizen/report">
                    <Button variant="primary" size="sm">Submit your first report</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {myReports.map((inc) => (
                  <button
                    key={inc._id}
                    onClick={() => setSelected(inc)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-navy-800 truncate">{inc.title}</p>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {formatRelativeTime(inc.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-mono text-slate-500">{inc.reportId}</span>
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                      <VerificationBadge status={inc.verificationStatus} />
                      <StatusBadge status={inc.incidentStatus} />
                      {inc.isDemo && <DemoTag />}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Verified Nearby Preview */}
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-800">Verified Community Incidents</h3>
              <Link
                to="/citizen/nearby"
                className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
              >
                Open map <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            {loading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : verifiedIncidents.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No verified incidents to display"
                description="Note: absence of reported incidents does not guarantee an area or route is safe."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {verifiedIncidents.map((inc) => (
                  <button
                    key={inc._id}
                    onClick={() => setSelected(inc)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-navy-800 truncate">{inc.title}</p>
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{inc.category}</span>
                      <span>•</span>
                      <span className="truncate">{inc.address || 'Verified location'}</span>
                      {inc.isDemo && <DemoTag />}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Emergency Awareness */}
        <div>
          <h3 className="text-sm font-bold text-navy-800 mb-3 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-emergency-500" />
            Emergency Awareness & Preparedness
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {EMERGENCY_AWARENESS.map((item) => (
              <Card key={item.title} className="p-4">
                <h4 className="text-xs font-bold text-navy-800 uppercase tracking-wide mb-2">
                  {item.title}
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside leading-snug">
                  {item.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">{SAFETY_DISCLAIMER}</p>
        </div>
      </div>

      <IncidentDetailModal incident={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
};
