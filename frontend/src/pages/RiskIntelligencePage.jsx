import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  RefreshCw,
  AlertTriangle,
  CloudRain,
  ShieldCheck,
  HelpCircle,
  Sparkles,
  Bell,
  Check,
  XCircle,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { Card, StatCard, EmptyState, Skeleton } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DemoTag } from '../components/ui/Badge';
import { IncidentMap } from '../components/IncidentMap';
import { useDemo } from '../context/DemoContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { INCIDENT_CATEGORIES } from '../lib/constants';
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
  const { socket } = useSocket();
  const toast = useToast();
  const isAdmin = ['admin', 'super_admin', 'department_admin'].includes(user?.role);

  const [days, setDays] = useState(7);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [clusters, setClusters] = useState([]);
  const [mapIncidents, setMapIncidents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [algorithm, setAlgorithm] = useState('DBSCAN (Haversine)');
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [dismissReasons, setDismissReasons] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ days: String(days), includeDemo: String(includeDemo) });
      if (categoryFilter) qs.set('category', categoryFilter);
      if (severityFilter) qs.set('severity', severityFilter);

      const reqs = [
        api.get(`/risk/assessments?${qs.toString()}`),
        api.get(isAdmin ? `/admin/incidents?includeDemo=${includeDemo}&limit=100` : '/incidents/public'),
      ];
      if (isAdmin) reqs.push(api.get(`/risk/alerts?includeDemo=${includeDemo}`));

      const [riskRes, incRes, alertRes] = await Promise.all(reqs);
      setClusters(riskRes.data.clusters || []);
      setAlgorithm(riskRes.data.algorithm || 'DBSCAN (Haversine)');
      setDisclaimer(riskRes.data.disclaimer || '');
      setMapIncidents(incRes.data.incidents || []);
      if (alertRes) setAlerts(alertRes.data.alerts || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load risk intelligence.'));
    } finally {
      setLoading(false);
    }
  }, [days, includeDemo, categoryFilter, severityFilter, isAdmin, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket || !isAdmin) return;
    const onAlert = () => load();
    socket.on('risk:alert', onAlert);
    socket.on('risk:alert_updated', onAlert);
    return () => {
      socket.off('risk:alert', onAlert);
      socket.off('risk:alert_updated', onAlert);
    };
  }, [socket, isAdmin, load]);

  const recompute = async () => {
    setEvaluating(true);
    try {
      const { data } = await api.post('/risk/evaluate', { days, epsKm: 1.5, includeDemo });
      toast.success(`DBSCAN refreshed: ${data.clusters?.length || 0} cluster(s), ${data.newAlertsCount || 0} new alert(s).`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setEvaluating(false);
    }
  };

  const runAiAnalyst = async () => {
    setAnalyzingAi(true);
    try {
      const { data } = await api.post('/risk/ai-analyst', { days, includeDemo });
      setAiAnalysis(data.analysis);
      toast.success('AI Risk Analyst report generated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAnalyzingAi(false);
    }
  };

  const handleAckAlert = async (id) => {
    try {
      await api.post(`/risk/alerts/${id}/acknowledge`, {});
      toast.success('Alert acknowledged.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDismissAlert = async (id) => {
    const reason = (dismissReasons[id] || '').trim();
    if (reason.length < 4) {
      toast.error('Please enter a mandatory dismissal reason (min 4 chars).');
      return;
    }
    try {
      await api.post(`/risk/alerts/${id}/dismiss`, { reason });
      toast.success('Alert dismissed.');
      setDismissReasons((m) => ({ ...m, [id]: '' }));
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const counts = {
    critical: clusters.filter((c) => c.riskLevel === 'Critical').length,
    high: clusters.filter((c) => c.riskLevel === 'High').length,
    moderate: clusters.filter((c) => c.riskLevel === 'Moderate').length,
    low: clusters.filter((c) => c.riskLevel === 'Low').length,
  };

  const activeAlerts = alerts.filter((a) => a.status !== 'dismissed');

  return (
    <Layout
      title="Civic Risk Intelligence"
      subtitle={`${algorithm} • Explainable clusters, scoring factors, risk alerts, and Groq AI Risk Analyst.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <Button size="sm" variant="primary" loading={analyzingAi} onClick={runAiAnalyst}>
                <Sparkles className="w-3.5 h-3.5" /> Analyse Civic Risk with AI
              </Button>
              <Button size="sm" variant="teal" loading={evaluating} onClick={recompute}>
                <RefreshCw className="w-3.5 h-3.5" /> Re-Evaluate
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* 3-Layer Data Separation Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#3185FF]">
              1 · Observed Incident Data
            </p>
            <p className="text-slate-600 mt-1">
              Stored MongoDB citizen reports, timestamps, and verified GPS coordinates.
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
              2 · Computed Risk Indicators
            </p>
            <p className="text-amber-900 mt-1">
              Deterministic DBSCAN clusters & scores — NOT confirmed disaster predictions. Single unverified report capped ≤39.
            </p>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
              3 · AI-Generated Recommendations
            </p>
            <p className="text-teal-900 mt-1">
              Groq narrative explanations supporting human administrators — never automated verification or dispatch.
            </p>
          </div>
        </div>

        {/* Filters */}
        <Card className="p-3 flex flex-wrap items-center gap-2.5">
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value={7}>Past 7 days</option>
            <option value={30}>Past 30 days</option>
            <option value={90}>Past 90 days</option>
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="">All Categories</option>
            {INCIDENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Moderate">Moderate</option>
            <option value="Low">Low</option>
          </select>
        </Card>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Critical Clusters" value={counts.critical} icon={Activity} accent="red" />
          <StatCard label="High Risk" value={counts.high} icon={AlertTriangle} accent="orange" />
          <StatCard label="Moderate Risk" value={counts.moderate} icon={HelpCircle} accent="amber" />
          <StatCard label="Low Risk" value={counts.low} icon={ShieldCheck} accent="teal" />
        </div>

        {/* Groq AI Risk Analyst Panel */}
        {aiAnalysis && (
          <Card className="p-5 border-teal-200 bg-teal-50/40 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> AI Risk Analyst Report ({aiAnalysis.provider} / {aiAnalysis.model})
              </h3>
              <button onClick={() => setAiAnalysis(null)} className="text-[11px] text-slate-500 hover:text-navy-800">Dismiss</button>
            </div>
            <p className="text-sm font-semibold text-navy-800">{aiAnalysis.clusterSummary}</p>
            <p className="text-slate-700"><b>Trend:</b> {aiAnalysis.frequencyChanges}</p>
            <p className="text-slate-700"><b>Interpretation:</b> {aiAnalysis.riskInterpretation}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <p className="font-bold text-navy-800 mb-1">Recommended Admin Actions</p>
                <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                  {(aiAnalysis.recommendedActions || []).map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-bold text-navy-800 mb-1">Geographic Patterns</p>
                <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                  {(aiAnalysis.geographicPatterns || []).map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            </div>
            <p className="text-[10px] text-slate-500">
              Generated: {formatDateTime(aiAnalysis.generatedAt)} • {aiAnalysis.uncertaintyNote} • {aiAnalysis.disclaimer}
            </p>
          </Card>
        )}

        {/* Intelligent Admin Risk Alerts */}
        {isAdmin && activeAlerts.length > 0 && (
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emergency-500" />
              Active Risk Alerts ({activeAlerts.length})
            </h3>
            <div className="space-y-2.5">
              {activeAlerts.map((al) => (
                <div key={al._id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-navy-800">{al.alertId}</span>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${RISK_BADGE[al.severity] || RISK_BADGE.Moderate}`}>
                        {al.severity}
                      </span>
                      <span className="text-[10px] font-mono bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">{al.ruleCode}</span>
                      <span className="text-[10px] uppercase font-semibold text-teal-700">{al.status}</span>
                      {al.includesDemoData && <DemoTag />}
                    </div>
                    <span className="text-[10px] text-slate-400">{formatDateTime(al.createdAt)}</span>
                  </div>
                  <p className="text-slate-700">{al.triggerReason}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {al.status === 'active' && (
                      <Button size="sm" variant="teal" onClick={() => handleAckAlert(al._id)}>
                        <Check className="w-3 h-3" /> Acknowledge
                      </Button>
                    )}
                    <input
                      value={dismissReasons[al._id] || ''}
                      onChange={(e) => setDismissReasons((m) => ({ ...m, [al._id]: e.target.value }))}
                      placeholder="Mandatory reason to dismiss…"
                      className="flex-1 min-w-[160px] rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <Button size="sm" variant="dangerOutline" onClick={() => handleDismissAlert(al._id)}>
                      <XCircle className="w-3 h-3" /> Dismiss
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Interactive GIS Heatmap & DBSCAN Cluster Overlay */}
        <IncidentMap
          incidents={mapIncidents}
          clusters={clusters}
          height="380px"
          showFilters
          allowUnverifiedToggle={isAdmin}
        />

        {/* Cluster Cards with Explainable Factor Breakdown */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : clusters.length === 0 ? (
          <Card>
            <EmptyState
              icon={Activity}
              title="No risk clusters detected in this window"
              description="Absence of clusters does not guarantee an area is free of hazards."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {clusters.map((cl, idx) => (
              <Card key={cl._id || idx} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {cl.clusterId && <span className="font-mono text-[10px] font-bold text-slate-500">{cl.clusterId}</span>}
                      <span className={`text-xs font-bold uppercase px-2 py-0.5 rounded border ${RISK_BADGE[cl.riskLevel] || RISK_BADGE.Low}`}>
                        {cl.riskLevel} ({cl.riskScore}/100)
                      </span>
                      <span className="text-[11px] font-semibold text-teal-700">{cl.riskCategoryLabel}</span>
                      {cl.includesDemoData && <DemoTag />}
                    </div>
                    <h3 className="text-sm font-bold text-navy-800 mt-1.5">{cl.areaLabel}</h3>
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <p>Reliability: <b>{Math.round((cl.reliabilityScore || 0) * 100)}%</b></p>
                    <p>Sufficiency: <b>{cl.dataSufficiency || 'Low'}</b></p>
                  </div>
                </div>

                <div className="text-xs text-slate-700 space-y-1.5 bg-slate-50 rounded-lg border border-slate-200 p-3">
                  <p><strong>What was detected:</strong> {cl.explanation?.whatDetected}</p>
                  <p><strong>Why this level:</strong> {cl.explanation?.whyLevel}</p>
                  {cl.scoringFactors?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {cl.scoringFactors.map((f, i) => (
                        <span key={i} className="text-[10px] bg-white border border-slate-200 rounded px-2 py-0.5 text-slate-700" title={f.detail}>
                          {f.factor}: <b>+{f.points}</b>
                        </span>
                      ))}
                    </div>
                  )}
                  {cl.explanation?.missingInfo?.length > 0 && (
                    <p className="text-amber-800"><strong>Missing / uncertain:</strong> {cl.explanation.missingInfo.join(' • ')}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-600">Evidence:</span>
                    {(cl.contributingReportIds || []).map((rid) => (
                      <span key={rid} className="font-mono bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">{rid}</span>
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
                  Evaluated {formatDateTime(cl.evaluatedAt)} • {cl.firstReportedAt ? `Range: ${formatDateTime(cl.firstReportedAt)} → ${formatDateTime(cl.lastReportedAt)}` : `${cl.timeWindowDays}d window`}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};
