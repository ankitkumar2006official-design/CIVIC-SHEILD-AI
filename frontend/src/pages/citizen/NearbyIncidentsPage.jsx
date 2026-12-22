import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/Layout';
import { IncidentMap } from '../../components/IncidentMap';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { api } from '../../lib/api';

export const NearbyIncidentsPage = () => {
  const [incidents, setIncidents] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api
      .get('/incidents/public')
      .then((res) => setIncidents(res.data.incidents || []))
      .catch(() => {});
  }, []);

  return (
    <Layout
      title="Nearby Verified Incidents"
      subtitle="Only administrator-verified reports with actual stored coordinates are displayed."
    >
      <div className="space-y-4">
        <IncidentMap
          incidents={incidents}
          height="540px"
          showFilters
          onSelectIncident={(inc) => setSelected(inc)}
        />
      </div>
      <IncidentDetailModal incident={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
};
