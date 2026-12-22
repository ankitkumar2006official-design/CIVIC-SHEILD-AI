import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Radio, Flame, CloudRain, Activity, Building2, AlertTriangle } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, StatCard } from '../../components/ui/Card';
import { SeverityBadge, VerificationBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentMap } from '../../components/IncidentMap';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { useDemo } from '../../context/DemoContext';
import { useSocket } from '../../context/SocketContext';
import { api } from '../../lib/api';
import { formatRelativeTime } from '../../lib/formatters';

export const AdminSituationRoomPage = () => {
  const { includeDemo } = useDemo();
  const { socket, connected } = useSocket();
  const [incidents, setIncidents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [riskClusters, setRiskClusters] = useState([]);
  const [weather, setWeather] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    const qs = `?includeDemo=${includeDemo}`;
    const [incRes, deptRes, riskRes, wxRes] = await Promise.all([
      api.get(`/admin/incidents${qs}&limit=100`),
      api.get('/admin/departments').catch(() => ({ data: { departments: [] } })),
      api.get(`/risk/assessments${qs}&days=30`).catch(() => ({ data: { clusters: [] } })),
      api.get('/weather?lat=28.6139&lng=77.209').catch(() => ({ data: null })),
    ]);
    setIncidents(incRes.data.incidents || []);
    setDepartments(deptRes.data.departments || []);
    setRiskClusters(riskRes.data.clusters || []);
    setWeather(wxRes.data);
  }, [includeDemo]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    socket.on('incident:new', load);
    socket.on('incident:updated', load);
    socket.on('assignment:updated', load);
    return () => {
      socket.off('incident:new', load);
      socket.off('incident:updated', load);
      socket.off('assignment:updated', load);
    };
  }, [socket, load]);

  const criticalOpen = incidents.filter(
    (i) => i.severity === 'Critical' && !['Resolved', 'Rejected'].includes(i.incidentStatus)
  );
  const sosOpen = incidents.filter(
    (i) => i.isSos && !['Resolved', 'Rejected'].includes(i.incidentStatus)
  );
  const unassignedUrgent = incidents.filter(
    (i) =>
      ['Critical', 'High'].includes(i.severity) &&
      (!i.assignedVolunteers || i.assignedVolunteers.length === 0) &&
      !['Resolved', 'Rejected'].includes(i.incidentStatus)
  );

  return (
    <Layout
      title="Emergency Situation Room"
      subtitle="Unified live command view: critical queue, GIS operations, weather context, risk clusters, and department load."
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Critical Open" value={criticalOpen.length} icon={Flame} accent="red" />
          <StatCard label="Open SOS Alerts" value={sosOpen.length} icon={AlertTriangle} accent="orange" />
          <StatCard label="Unassigned Urgent" value={unassignedUrgent.length} icon={Radio} accent="amber" />
          <StatCard
            label="Socket Stream"
            value={connected ? 'LIVE' : 'RETRY'}
            helper={`${riskClusters.length} risk cluster(s)`}
            icon={Activity}
            accent="teal"
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8">
            <IncidentMap
              incidents={incidents}
              height="440px"
              showFilters
              allowUnverifiedToggle
              onSelectIncident={setSelected}
            />
          </div>

          <div className="xl:col-span-4 space-y-4">
            <Card className="p-4 space-y-2 border-teal-200 bg-teal-50/30">
              <div className="flex items-center justify-between text-xs font-bold text-teal-800 uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <CloudRain className="w-4 h-4" /> Weather Observation
                </span>
                <span>Open-Meteo</span>
              </div>
              {weather?.observation ? (
                <div className="text-xs text-navy-800 space-y-0.5">
                  <p className="font-semibold">
                    {weather.observation.condition} • {weather.observation.temperatureC}°C • Rain:{' '}
                    {weather.observation.precipitationMm ?? 0} mm
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Model risk indicator: <b>{weather.observation.riskEstimate?.level}</b> (not an official warning)
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Weather data unavailable right now.</p>
              )}
            </Card>

            <Card className="p-4 space-y-2 max-h-60 overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-navy-800">Priority Incidents</h3>
                <Link to="/admin/incidents" className="text-[11px] font-semibold text-teal-700 hover:underline">
                  Verify →
                </Link>
              </div>
              {unassignedUrgent.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No unassigned urgent incidents.</p>
              ) : (
                unassignedUrgent.slice(0, 6).map((inc) => (
                  <button
                    key={inc._id}
                    onClick={() => setSelected(inc)}
                    className="w-full text-left rounded-lg border border-slate-200 p-2.5 hover:border-emergency-400 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-navy-800">{inc.reportId}</span>
                      <span className="text-[10px] text-slate-400">{formatRelativeTime(inc.createdAt)}</span>
                    </div>
                    <p className="text-xs font-semibold text-navy-800 truncate">{inc.title}</p>
                    <div className="flex flex-wrap gap-1">
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                      <VerificationBadge status={inc.verificationStatus} />
                      {inc.isDemo && <DemoTag />}
                    </div>
                  </button>
                ))
              )}
            </Card>

            <Card className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-navy-800 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-teal-600" /> Department Load
                </h3>
                <Link to="/admin/departments" className="text-[11px] font-semibold text-teal-700 hover:underline">
                  Manage →
                </Link>
              </div>
              <div className="space-y-1.5 text-xs">
                {departments.slice(0, 5).map((d) => (
                  <div key={d._id} className="flex items-center justify-between">
                    <span className="text-slate-700 truncate">{d.name}</span>
                    <span className="font-mono font-bold text-navy-800">{d.assignedIncidentCount || 0}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>

      <IncidentDetailModal incident={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
};
