import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FileText, AlertTriangle, Search } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { useSocket } from '../../context/SocketContext';
import { useLanguage } from '../../context/LanguageContext';
import { INCIDENT_CATEGORIES, INCIDENT_STATUSES } from '../../lib/constants';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/formatters';

const STEP_INDEX = {
  Submitted: 1,
  'Under Review': 2,
  Verified: 3,
  Assigned: 4,
  'In Progress': 5,
  Resolved: 6,
  Rejected: 0,
};

export const MyReportsPage = () => {
  const { socket } = useSocket();
  const { t } = useLanguage();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((inc) => {
      if (categoryFilter && inc.category !== categoryFilter) return false;
      if (statusFilter && inc.incidentStatus !== statusFilter) return false;
      if (dateFilter && new Date(inc.createdAt).toISOString().slice(0, 10) !== dateFilter) return false;
      if (q && !`${inc.reportId} ${inc.title} ${inc.address}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reports, search, categoryFilter, statusFilter, dateFilter]);

  return (
    <Layout
      title={t('myReports.title')}
      subtitle={t('myReports.subtitle')}
      actions={
        <Link to="/citizen/report">
          <Button variant="emergency" size="sm">
            <AlertTriangle className="w-3.5 h-3.5" /> {t('myReports.newReport')}
          </Button>
        </Link>
      }
    >
      <div className="space-y-4">
        <Card className="p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('myReports.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="">{t('myReports.allCategories')}</option>
            {INCIDENT_CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`, c)}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <option value="">{t('myReports.allStatuses')}</option>
            {INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5" aria-label="Filter by date" />
        </Card>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={t('myReports.emptyTitle')}
              description={t('myReports.emptyDesc')}
              action={
                <Link to="/citizen/report">
                  <Button variant="emergency" size="sm">{t('myReports.newReport')}</Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((inc) => {
                const step = STEP_INDEX[inc.incidentStatus] ?? 1;
                const pct = inc.incidentStatus === 'Rejected' ? 100 : Math.round((step / 6) * 100);
                return (
                  <button
                    key={inc._id}
                    onClick={() => setSelected(inc)}
                    className="w-full text-left p-4 hover:bg-slate-50 transition-colors space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-navy-800">{inc.reportId}</span>
                          <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                          <VerificationBadge status={inc.verificationStatus} />
                          <StatusBadge status={inc.incidentStatus} />
                          {inc.isDemo && <DemoTag />}
                        </div>
                        <p className="text-sm font-semibold text-navy-800 mt-1 truncate">{inc.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {t(`categories.${inc.category}`, inc.category)} • {formatDateTime(inc.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden" aria-label={`Status progress ${pct}%`}>
                      <div
                        className={`h-full transition-all ${inc.incidentStatus === 'Rejected' ? 'bg-emergency-500' : inc.incidentStatus === 'Resolved' ? 'bg-teal-500' : 'bg-navy-700'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>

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
