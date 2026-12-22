import React, { useEffect, useState } from 'react';
import { GitCompareArrows, MapPin } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, EmptyState } from '../../components/ui/Card';
import { useDemo } from '../../context/DemoContext';
import { api } from '../../lib/api';

export const AdminRelationshipPage = () => {
  const { includeDemo } = useDemo();
  const [graph, setGraph] = useState({ nodes: [], edges: [], recurringAreas: [], note: '' });

  useEffect(() => {
    api
      .get(`/admin/relationship-graph?includeDemo=${includeDemo}`)
      .then((res) => setGraph(res.data))
      .catch(() => {});
  }, [includeDemo]);

  return (
    <Layout
      title="Incident Relationship Intelligence"
      subtitle="Candidate duplicate clusters, admin-approved merges, and recurring hazard locations."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-teal-600" />
              Linked Report Relationships ({graph.edges.length})
            </h3>
            {graph.edges.length === 0 ? (
              <EmptyState icon={GitCompareArrows} title="No linked report relationships found" />
            ) : (
              <div className="space-y-2.5">
                {graph.edges.map((e, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-navy-800">
                        {e.from} ↔ {e.to}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          e.type === 'merged'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {e.type === 'merged' ? 'Merged' : `${Math.round((e.similarityScore || 0) * 100)}% Match`}
                      </span>
                    </div>
                    <p className="text-slate-600">{e.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emergency-500" />
              Recurring Hazard Locations ({graph.recurringAreas.length})
            </h3>
            {graph.recurringAreas.length === 0 ? (
              <EmptyState icon={MapPin} title="No locations with 2+ reports yet" />
            ) : (
              <div className="space-y-2.5">
                {graph.recurringAreas.map((a, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-navy-800">{a.area}</p>
                      <p className="text-slate-500 mt-0.5">{a.categories.join(', ')}</p>
                    </div>
                    <span className="font-mono font-bold bg-navy-800 text-teal-400 px-2.5 py-1 rounded">
                      {a.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        {graph.note && <p className="text-[11px] text-slate-500">{graph.note}</p>}
      </div>
    </Layout>
  );
};
