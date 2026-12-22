import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { LocateFixed, Filter, AlertCircle } from 'lucide-react';
import {
  INCIDENT_CATEGORIES,
  SEVERITY_COLORS,
  SEVERITY_LEVELS,
} from '../lib/constants';
import { hasValidCoords, formatRelativeTime } from '../lib/formatters';
import { Button } from './ui/Button';

const DEFAULT_CENTER = [28.6139, 77.209]; // Fallback viewport only when no markers exist

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const IncidentMap = ({
  incidents = [],
  onSelectIncident,
  height = '440px',
  showFilters = true,
  allowUnverifiedToggle = false,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const clusterRef = useRef(null);
  const userMarkerRef = useRef(null);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  // Filter strictly among incidents that actually have stored coordinates
  const validIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (!hasValidCoords(inc)) return false;
      if (categoryFilter && inc.category !== categoryFilter) return false;
      if (severityFilter && inc.severity !== severityFilter) return false;
      if (verificationFilter && inc.verificationStatus !== verificationFilter) return false;
      if (dateFilter) {
        const incDate = new Date(inc.createdAt).toISOString().slice(0, 10);
        if (incDate !== dateFilter) return false;
      }
      return true;
    });
  }, [incidents, categoryFilter, severityFilter, verificationFilter, dateFilter]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const cluster = L.markerClusterGroup({
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: (c) =>
        L.divIcon({
          html: `<div class="civic-cluster-icon" style="width:36px;height:36px;">${c.getChildCount()}</div>`,
          className: '',
          iconSize: [36, 36],
        }),
    });

    map.addLayer(cluster);
    mapRef.current = map;
    clusterRef.current = cluster;

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterRef.current;
    if (!map || !cluster) return;

    cluster.clearLayers();

    const bounds = [];

    validIncidents.forEach((inc) => {
      const [lng, lat] = inc.coordinates.coordinates;
      bounds.push([lat, lng]);

      const color = SEVERITY_COLORS[inc.severity]?.hex || '#3B82F6';
      const isVerified = inc.verificationStatus === 'Verified';

      const icon = L.divIcon({
        className: '',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="
          width:20px;
          height:20px;
          border-radius:9999px;
          background:${color};
          border:${isVerified ? '3px solid #FFFFFF' : '2.5px dashed #101B35'};
          box-shadow:0 2px 8px rgba(16,27,53,0.35);
          opacity:${isVerified ? '1' : '0.88'};
        "></div>`,
      });

      const marker = L.marker([lat, lng], { icon });

      const popupHtml = `
        <div style="padding:12px;font-family:Inter,system-ui,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
            <span style="font-size:10px;font-weight:700;text-transform:uppercase;color:${color};letter-spacing:0.04em;">
              ${escapeHtml(inc.severity)} • ${escapeHtml(inc.category)}
            </span>
            <span style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;background:${
              isVerified ? '#CCF6EE;color:#0E756B' : '#F1F5F9;color:#475569'
            };">
              ${escapeHtml(inc.verificationStatus)}
            </span>
          </div>
          <div style="font-size:13px;font-weight:700;color:#101B35;line-height:1.3;margin-bottom:4px;">
            ${escapeHtml(inc.title)}
          </div>
          ${
            inc.isDemo
              ? '<div style="display:inline-block;font-size:9px;font-weight:700;background:#FEF3C7;color:#92400E;border:1px solid #FCD34D;padding:1px 5px;border-radius:4px;margin-bottom:5px;">SIMULATED DEMO</div>'
              : ''
          }
          <div style="font-size:11px;color:#64748B;margin-bottom:6px;">
            ${escapeHtml(inc.address || 'Coordinates stored')}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#475569;border-top:1px solid #E2E8F0;padding-top:6px;">
            <span>Status: <b>${escapeHtml(inc.incidentStatus)}</b></span>
            <span>${escapeHtml(formatRelativeTime(inc.createdAt))}</span>
          </div>
          ${
            onSelectIncident
              ? `<button data-incident-id="${escapeHtml(
                  inc._id
                )}" style="margin-top:8px;width:100%;padding:6px 10px;border-radius:6px;background:#101B35;color:#fff;font-size:11px;font-weight:600;border:none;cursor:pointer;">
                  View Full Report
                </button>`
              : ''
          }
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('popupopen', (e) => {
        const btn = e.popup.getElement()?.querySelector('[data-incident-id]');
        if (btn && onSelectIncident) {
          btn.onclick = () => onSelectIncident(inc);
        }
      });

      cluster.addLayer(marker);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [validIncidents, onSelectIncident]);

  const locateUser = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setGeoMessage('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const map = mapRef.current;
        if (map) {
          if (userMarkerRef.current) {
            userMarkerRef.current.remove();
          }
          userMarkerRef.current = L.circleMarker([latitude, longitude], {
            radius: 8,
            color: '#16B8A6',
            fillColor: '#16B8A6',
            fillOpacity: 0.9,
            weight: 3,
          })
            .addTo(map)
            .bindPopup('<div style="padding:8px;font-size:12px;"><b>Your current location</b></div>');
          map.setView([latitude, longitude], 13);
        }
        setLocating(false);
      },
      () => {
        setGeoMessage('Location permission denied. Your location was not accessed.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-card overflow-hidden">
      {showFilters && (
        <div className="p-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
            <Filter className="w-3.5 h-3.5" /> Filters
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-navy-800"
          >
            <option value="">All Categories</option>
            {INCIDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-navy-800"
          >
            <option value="">All Severities</option>
            {SEVERITY_LEVELS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {allowUnverifiedToggle && (
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-navy-800"
            >
              <option value="">Verified & Unverified</option>
              <option value="Verified">Verified Only</option>
              <option value="Pending">Pending Only</option>
              <option value="Rejected">Rejected Only</option>
            </select>
          )}

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-navy-800"
            aria-label="Filter by date"
          />

          {(categoryFilter || severityFilter || verificationFilter || dateFilter) && (
            <button
              onClick={() => {
                setCategoryFilter('');
                setSeverityFilter('');
                setVerificationFilter('');
                setDateFilter('');
              }}
              className="text-xs font-medium text-emergency-600 hover:text-emergency-700 px-2"
            >
              Clear
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="text-[11px] text-slate-500 font-medium">
              {validIncidents.length} mapped
            </span>
            <Button size="sm" variant="secondary" loading={locating} onClick={locateUser}>
              <LocateFixed className="w-3.5 h-3.5" />
              My Location
            </Button>
          </div>
        </div>
      )}

      {geoMessage && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {geoMessage}
        </div>
      )}

      <div ref={containerRef} style={{ height }} className="w-full" />

      <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          {SEVERITY_LEVELS.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: SEVERITY_COLORS[s].hex }}
              />
              {s}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 text-slate-500 border-l border-slate-300 pl-3">
            <span className="w-2.5 h-2.5 rounded-full inline-block bg-slate-400 border border-dashed border-navy-800" />
            Dashed = Unverified
          </span>
        </div>
        <span className="text-[10px] text-slate-500">
          Stored coordinates only. Absence of markers does not guarantee a route is safe.
        </span>
      </div>
    </div>
  );
};
