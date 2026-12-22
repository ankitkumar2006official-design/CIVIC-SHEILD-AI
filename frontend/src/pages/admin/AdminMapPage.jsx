import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../../components/Layout';
import { IncidentMap } from '../../components/IncidentMap';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { Button } from '../../components/ui/Button';
import { useDemo } from '../../context/DemoContext';
import { api } from '../../lib/api';

export const AdminMapPage = () => {
  const { includeDemo } = useDemo();
  const [incidents, setIncidents] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const qs = `?includeDemo=${includeDemo}&limit=100`;
    Promise.all([
      api.get(`/admin/incidents${qs}`),
      api.get(`/facilities?includeDemo=${includeDemo}`).catch(() => ({ data: { facilities: [] } })),
    ]).then(([iRes, fRes]) => {
      setIncidents(iRes.data.incidents || []);
      setFacilities(fRes.data.facilities || []);
    });
  }, [includeDemo]);

  const sosCount = incidents.filter((i) => i.isSos).length;

  return (
    <Layout
      title="Live GIS Command Map"
      subtitle={`Monitoring ${incidents.length} report(s) including ${sosCount} SOS alert(s). Actual stored coordinates only.`}
    >
      <IncidentMap
        incidents={incidents}
        facilities={facilities}
        height="calc(100vh - 200px)"
        showFilters
        allowUnverifiedToggle
        onSelectIncident={(inc) => setSelected(inc)}
      />
      <IncidentDetailModal
        incident={selected}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <div className="flex justify-end">
              <Link to={`/admin/incidents?focus=${selected._id}`}>
                <Button variant="primary" size="sm">Open Investigation Workspace →</Button>
              </Link>
            </div>
          )
        }
      />
    </Layout>
  );
};
