import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/Layout';
import { IncidentMap } from '../../components/IncidentMap';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { api } from '../../lib/api';

export const NearbyIncidentsPage = () => {
  const [incidents, setIncidents] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/incidents/public'),
      api.get('/facilities').catch(() => ({ data: { facilities: [] } })),
    ]).then(([incRes, facRes]) => {
      setIncidents(incRes.data.incidents || []);
      setFacilities(facRes.data.facilities || []);
    });
  }, []);

  return (
    <Layout
      title="GIS Hazard Map"
      subtitle="Only administrator-verified reports & facilities with actual stored coordinates are displayed."
    >
      <IncidentMap
        incidents={incidents}
        facilities={facilities}
        height="540px"
        showFilters
        onSelectIncident={(inc) => setSelected(inc)}
      />
      <IncidentDetailModal incident={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
};
