import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {
  LocateFixed,
  Filter,
  AlertCircle,
  Maximize2,
  Minimize2,
  Flame,
  List,
  Map as MapIcon,
  Building2,
  Search,
} from 'lucide-react';
import { INCIDENT_CATEGORIES, SEVERITY_COLORS, SEVERITY_LEVELS } from '../lib/constants';
import { hasValidCoords, formatRelativeTime } from '../lib/formatters';
import { Button } from './ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from './ui/Badge';

const DEFAULT_CENTER = [28.6139, 77.209];

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const IncidentMap = ({
  incidents = [],
  facilities = [],
  clusters = [],
  onSelectIncident,
  height = '440px',
  showFilters = true,
  allowUnverifiedToggle = false,
}) => {
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const clusterRef = useRef(null);
  const heatLayerRef = useRef(null);
  const facilityLayerRef = useRef(null);
  const riskClusterLayerRef = useRef(null);
  const userMarkerRef = useRef(null);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('map');
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showFacilities, setShowFacilities] = useState(true);
  const [showRiskClusters, setShowRiskClusters] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (categoryFilter && inc.category !== categoryFilter) return false;
      if (severityFilter && inc.severity !== severityFilter) return false;
      if (verificationFilter && inc.verificationStatus !== verificationFilter) return false;
      if (dateFilter) {
        const incDate = new Date(inc.createdAt).toISOString().slice(0, 10);
        if (incDate !== dateFilter) return false;
      }
      if (q) {
        const hay = `${inc.reportId} ${inc.title} ${inc.address} ${inc.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incidents, categoryFilter, severityFilter, verificationFilter, dateFilter, searchQuery]);

  const validIncidents = useMemo(
    () => filteredIncidents.filter((inc) => hasValidCoords(inc)),
    [filteredIncidents]
  );

  const validFacilities = useMemo(
    () => facilities.filter((f) => hasValidCoords(f)),
    [facilities]
  );

  useEffect(() => {
    if (viewMode !== 'map' || !containerRef.current || mapRef.current) return;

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

    const heatLayer = L.layerGroup();
    const facilityLayer = L.layerGroup();
    const riskClusterLayer = L.layerGroup();

    map.addLayer(cluster);
    map.addLayer(heatLayer);
    map.addLayer(facilityLayer);
    map.addLayer(riskClusterLayer);

    mapRef.current = map;
    clusterRef.current = cluster;
    heatLayerRef.current = heatLayer;
    facilityLayerRef.current = facilityLayer;
    riskClusterLayerRef.current = riskClusterLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      heatLayerRef.current = null;
      facilityLayerRef.current = null;
      riskClusterLayerRef.current = null;
    };
  }, [viewMode]);

  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 150);
    }
  }, [isFullscreen, viewMode]);

  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterRef.current;
    const heatLayer = heatLayerRef.current;
    const facilityLayer = facilityLayerRef.current;
    const riskClusterLayer = riskClusterLayerRef.current;
    if (!map || !cluster || !heatLayer || !facilityLayer || !riskClusterLayer) return;

    cluster.clearLayers();
    heatLayer.clearLayers();
    facilityLayer.clearLayers();
    riskClusterLayer.clearLayers();

    const bounds = [];

    validIncidents.forEach((inc) => {
      const [lng, lat] = inc.coordinates.coordinates;
      bounds.push([lat, lng]);

      const color = SEVERITY_COLORS[inc.severity]?.hex || '#3B82F6';
      const isVerified = inc.verificationStatus === 'Verified';

      if (showHeatmap) {
        const radius =
          inc.severity === 'Critical' ? 700 : inc.severity === 'High' ? 520 : inc.severity === 'Medium' ? 380 : 260;
        L.circle([lat, lng], {
          radius,
          color,
          fillColor: color,
          fillOpacity: 0.24,
          weight: 0,
        }).addTo(heatLayer);
      }

      const icon = L.divIcon({
        className: '',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="
          width:20px;height:20px;border-radius:9999px;background:${color};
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
        if (btn && onSelectIncident) btn.onclick = () => onSelectIncident(inc);
      });

      cluster.addLayer(marker);
    });

    if (showFacilities) {
      validFacilities.forEach((fac) => {
        const [lng, lat] = fac.coordinates.coordinates;
        bounds.push([lat, lng]);
        const facIcon = L.divIcon({
          className: '',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: `<div style="width:20px;height:20px;border-radius:5px;background:#16B8A6;border:2px solid #fff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,0.28);">H</div>`,
        });
        L.marker([lat, lng], { icon: facIcon })
          .bindPopup(
            `<div style="padding:10px;font-family:Inter,system-ui,sans-serif;">
              <div style="font-size:10px;font-weight:700;color:#0F9486;text-transform:uppercase;">${escapeHtml(fac.category)}</div>
              <div style="font-size:12px;font-weight:700;color:#101B35;margin:3px 0;">${escapeHtml(fac.name)}</div>
              <div style="font-size:11px;color:#64748B;">${escapeHtml(fac.address)}</div>
              ${fac.phone ? `<div style="font-size:11px;color:#101B35;margin-top:4px;"><b>Contact:</b> ${escapeHtml(fac.phone)}</div>` : ''}
            </div>`
          )
          .addTo(facilityLayer);
      });
    }

    if (showRiskClusters && clusters.length > 0) {
      const levelColors = { Critical: '#E5484D', High: '#F97316', Moderate: '#EAB308', Low: '#3B82F6' };
      clusters.forEach((cl) => {
        const pair = cl.centerCoordinates?.coordinates;
        if (!Array.isArray(pair) || pair.length !== 2) return;
        const [lng, lat] = pair;
        bounds.push([lat, lng]);
        const cColor = levelColors[cl.riskLevel] || '#3B82F6';
        L.circle([lat, lng], {
          radius: 900,
          color: cColor,
          weight: 2,
          dashArray: cl.verifiedCount === 0 ? '6 5' : undefined,
          fillColor: cColor,
          fillOpacity: 0.14,
        })
          .bindPopup(
            `<div style="padding:10px;font-family:Inter,system-ui,sans-serif;">
              <div style="font-size:10px;font-weight:700;color:${cColor};text-transform:uppercase;">
                ${escapeHtml(cl.clusterId || 'Cluster')} • ${escapeHtml(cl.riskLevel)} (${escapeHtml(cl.riskScore)}/100)
              </div>
              <div style="font-size:12px;font-weight:700;color:#101B35;margin:3px 0;">${escapeHtml(cl.areaLabel)}</div>
              <div style="font-size:11px;color:#475569;">${escapeHtml(cl.reportCount)} report(s): ${escapeHtml(cl.verifiedCount)} verified, ${escapeHtml(cl.unverifiedCount)} unverified</div>
              <div style="font-size:10px;color:#64748B;margin-top:4px;font-family:monospace;">${escapeHtml((cl.contributingReportIds || []).join(', '))}</div>
            </div>`
          )
          .addTo(riskClusterLayer);
      });
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [validIncidents, validFacilities, clusters, showHeatmap, showFacilities, showRiskClusters, onSelectIncident]);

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
          if (userMarkerRef.current) userMarkerRef.current.remove();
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
    <div
      ref={wrapperRef}
      className={`bg-white rounded-xl border border-slate-200 shadow-card overflow-hidden flex flex-col ${
        isFullscreen ? 'fixed inset-0 z-[1100] rounded-none' : ''
      }`}
    >
      {showFilters && (
        <div className="p-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Filter className="w-3.5 h-3.5" />
          </div>

          <div className="relative min-w-[150px] flex-1 max-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search location/ID…"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2 py-1.5"
          >
            <option value="">All Categories</option>
            {INCIDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2 py-1.5"
          >
            <option value="">All Severities</option>
            {SEVERITY_LEVELS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          {allowUnverifiedToggle && (
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              className="text-xs rounded-lg border border-slate-300 bg-white px-2 py-1.5"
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
            className="text-xs rounded-lg border border-slate-300 bg-white px-2 py-1.5"
            aria-label="Filter by date"
          />

          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setShowHeatmap((h) => !h)}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition-colors ${
                showHeatmap
                  ? 'bg-emergency-50 text-emergency-700 border-emergency-200'
                  : 'bg-white text-slate-600 border-slate-300'
              }`}
              title="Toggle density heatmap layer"
            >
              <Flame className="w-3.5 h-3.5" /> Heat
            </button>

            {clusters.length > 0 && (
              <button
                onClick={() => setShowRiskClusters((r) => !r)}
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition-colors ${
                  showRiskClusters
                    ? 'bg-navy-800 text-teal-400 border-navy-800'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
                title="Toggle DBSCAN cluster boundary layer"
              >
                Clusters
              </button>
            )}

            {validFacilities.length > 0 && (
              <button
                onClick={() => setShowFacilities((f) => !f)}
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition-colors ${
                  showFacilities
                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" /> Facilities
              </button>
            )}

            <button
              onClick={() => setViewMode((m) => (m === 'map' ? 'list' : 'map'))}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border bg-white text-navy-800 border-slate-300"
            >
              {viewMode === 'map' ? <List className="w-3.5 h-3.5" /> : <MapIcon className="w-3.5 h-3.5" />}
              {viewMode === 'map' ? 'List' : 'Map'}
            </button>

            <Button size="sm" variant="secondary" loading={locating} onClick={locateUser}>
              <LocateFixed className="w-3.5 h-3.5" />
            </Button>

            <button
              onClick={() => setIsFullscreen((f) => !f)}
              className="p-1.5 rounded-lg border bg-white text-slate-600 border-slate-300 hover:text-navy-800"
              aria-label="Toggle fullscreen map"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {geoMessage && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {geoMessage}
        </div>
      )}

      {viewMode === 'map' ? (
        <div
          ref={containerRef}
          style={{ height: isFullscreen ? 'calc(100vh - 108px)' : height }}
          className="w-full"
        />
      ) : (
        <div
          className="overflow-y-auto divide-y divide-slate-100"
          style={{ maxHeight: isFullscreen ? 'calc(100vh - 108px)' : height }}
        >
          {filteredIncidents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No incidents match these filters.</div>
          ) : (
            filteredIncidents.map((inc) => (
              <button
                key={inc._id}
                onClick={() => onSelectIncident?.(inc)}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-navy-800">{inc.reportId}</span>
                    <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                    <VerificationBadge status={inc.verificationStatus} />
                    <StatusBadge status={inc.incidentStatus} />
                    {inc.isDemo && <DemoTag />}
                  </div>
                  <p className="text-xs font-semibold text-navy-800 mt-1 truncate">{inc.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{inc.address || 'No manual address'}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatRelativeTime(inc.createdAt)}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          {SEVERITY_LEVELS.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: SEVERITY_COLORS[s].hex }} />
              {s}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 text-slate-500 border-l border-slate-300 pl-3">
            <span className="w-2.5 h-2.5 rounded-full inline-block bg-slate-400 border border-dashed border-navy-800" />
            Dashed = Unverified
          </span>
          <span className="text-slate-500">({validIncidents.length} mapped)</span>
        </div>
        <span className="text-[10px] text-slate-500">
          Stored coordinates only. Absence of markers does not certify a route as safe.
        </span>
      </div>
    </div>
  );
};
