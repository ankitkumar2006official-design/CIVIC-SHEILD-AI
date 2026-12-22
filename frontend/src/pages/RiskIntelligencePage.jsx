import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  RefreshCw,
  AlertTriangle,
  CloudRain,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { Card, StatCard, EmptyState, Skeleton } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DemoTag } from '../components/ui/Badge';
import { useDemo } from '../context/DemoContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import { formatDateTime } from '../lib/formatters';

const RISK_BADGE = {
  Critical: 'bg-emergency-50 text-emergency-700 border-emergency-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Moderate: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-blue-50 text-blue-700 border-blue-200',
};

export const RiskIntelligencePage = () => {
  const { includeDemo } = useDemo();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = ['admin', 'super_admin', 'department_admin'].includes(user?.role);

  const [days, setDays] = useState(7);
  const [clusters, setClusters] = useState([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/risk/assessments?days=${days}&includeDemo=${includeDemo}`);
      setClusters(data.clusters || []);
      setDisclaimer(data.disclaimer || '');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load risk assessments.'));
    } finally {
      setLoading(false);
    }
  }, [days, includeDemo, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const recompute = async () => {
    setEvaluating(true);
    try {
      const { data } = await api.post('/risk/evaluate', { days, includeDemo });
      setClusters(data.clusters || []);
      setDisclaimer(data.disclaimer || '');
      toast.success(`Risk evaluation refreshed (${data.clusters?.length || 0} cluster(s)).`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setEvaluating(false);
    }
  };

  const counts = {
    critical: clusters.filter((c) => c.riskLevel === 'Critical').length,
    high: clusters.filter((c) => c.riskLevel === 'High').length,
    moderate: clusters.filter((c) => c.riskLevel === 'Moderate').length,
    low: clusters.filter((c) => c.riskLevel === 'Low').length,
  };

  return (
    <Layout
      title="Civic Risk Intelligence"
      subtitle="Explainable hazard cluster indicators combining historical reports, verification reliability, and weather observations."
      actions={
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value={7}>Past 7 days</option>
            <option value={30}>Past 30 days</option>
            <option value={90}>Past 90 days</option>
          </select>
          {isAdmin && (
            <Button size="sm" variant="teal" loading={evaluating} onClick={recompute}>
              <RefreshCw className="w-3.5 h-3.5" /> Re-Evaluate
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>Responsible Intelligence Notice:</strong>{' '}
            {disclaimer ||
              'Risk levels are statistical indicators from stored reports and weather observations — NOT confirmed disaster predictions or official evacuation alerts. A single unverified report is automatically capped at Moderate.'}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Critical Clusters" value={counts.critical} icon={Activity} accent="red" />
          <StatCard label="High Risk" value={counts.high} icon={AlertTriangle} accent="orange" />
          <StatCard label="Moderate Risk" value={counts.moderate} icon={HelpCircle} accent="amber" />
          <StatCard label="Low Risk" value={counts.low} icon={ShieldCheck} accent="teal" />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : clusters.length === 0 ? (
          <Card>
            <EmptyState
              icon={Activity}
              title="No risk clusters detected in this time window"
              description="Note: absence of clusters does not guarantee an area is free of hazards."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {clusters.map((cl, idx) => (
              <Card key={cl._id || idx} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold uppercase px-2 py-0.5 rounded border ${
                          RISK_BADGE[cl.riskLevel] || RISK_BADGE.Low
                        }`}
                      >
                        {cl.riskLevel} ({cl.riskScore}/100)
                      </span>
                      <span className="text-[11px] font-semibold text-teal-700">
                        {cl.riskCategoryLabel}
                      </span>
                      {cl.includesDemoData && <DemoTag />}
                    </div>
                    <h3 className="text-sm font-bold text-navy-800 mt-1.5">{cl.areaLabel}</h3>
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <p>Reliability: <b>{Math.round((cl.reliabilityScore || 0) * 100)}%</b></p>
                    <p>{cl.timeWindowDays}d window</p>
                  </div>
                </div>

                <div className="text-xs text-slate-700 space-y-1.5 bg-slate-50 rounded-lg border border-slate-200 p-3">
                  <p>
                    <strong>What was detected:</strong> {cl.explanation?.whatDetected}
                  </p>
                  <p>
                    <strong>Why this level:</strong> {cl.explanation?.whyLevel}
                  </p>
                  {cl.explanation?.missingInfo?.length > 0 && (
                    <p className="text-amber-800">
                      <strong>Missing / uncertain:</strong> {cl.explanation.missingInfo.join(' • ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-600">Evidence:</span>
                    {(cl.contributingReportIds || []).map((rid) => (
                      <span key={rid} className="font-mono bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                        {rid}
                      </span>
                    ))}
                  </div>
                  {cl.weatherContext?.riskLevel && cl.weatherContext.riskLevel !== 'Unavailable' && (
                    <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                      <CloudRain className="w-3.5 h-3.5" />
                      Weather: {cl.weatherContext.riskLevel} ({cl.weatherContext.precipitationMm ?? 0} mm)
                    </span>
                  )}
                </div>

                <p className="text-[10px] text-slate-400">
                  Freshness: evaluated {formatDateTime(cl.evaluatedAt)} • {cl.explanation?.uncertaintyNote}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};
