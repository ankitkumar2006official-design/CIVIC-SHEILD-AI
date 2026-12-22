import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const LocationPickerMap = ({ latitude, longitude, onPick }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter =
      latitude != null && longitude != null ? [latitude, longitude] : [28.6139, 77.209];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    map.on('click', (e) => {
      onPick(e.latlng.lat, e.latlng.lng, 'map_picker');
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (latitude != null && longitude != null && !Number.isNaN(latitude) && !Number.isNaN(longitude)) {
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else {
        markerRef.current = L.circleMarker([latitude, longitude], {
          radius: 9,
          color: '#101B35',
          fillColor: '#E5484D',
          fillOpacity: 0.95,
          weight: 2.5,
        }).addTo(map);
      }
      map.setView([latitude, longitude], Math.max(map.getZoom(), 14));
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude]);

  return (
    <div className="rounded-lg overflow-hidden border border-slate-300">
      <div ref={containerRef} className="h-56 w-full" />
      <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-200">
        Click anywhere on the map to pin the exact incident location (optional).
      </div>
    </div>
  );
};
