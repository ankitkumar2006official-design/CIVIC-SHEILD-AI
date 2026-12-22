import React, { useEffect, useState } from 'react';
import { CloudRain, Wind, Thermometer, Droplets, LocateFixed, AlertTriangle } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Card, StatCard, Skeleton } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { api, getErrorMessage } from '../lib/api';
import { useToast } from '../context/ToastContext';

export const WeatherPage = () => {
  const toast = useToast();
  const [coords, setCoords] = useState({ lat: 28.6139, lng: 77.209, label: 'New Delhi (Default)' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadWeather = async (target = coords) => {
    setLoading(true);
    try {
      const res = await api.get(
        `/weather?lat=${target.lat}&lng=${target.lng}&label=${encodeURIComponent(target.label)}`
      );
      setData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Live weather provider unavailable.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeather();
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('Geolocation not supported.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          label: 'Your GPS Location',
        };
        setCoords(next);
        loadWeather(next);
      },
      () => toast.error('Location permission denied.')
    );
  };

  const obs = data?.observation;

  return (
    <Layout
      title="Weather & Rainfall Intelligence"
      subtitle="Live Open-Meteo observations with transparent risk indicators."
      actions={
        <Button size="sm" variant="secondary" onClick={useMyLocation}>
          <LocateFixed className="w-3.5 h-3.5" /> Use My Location
        </Button>
      }
    >
      <div className="space-y-5">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : obs ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Temperature"
                value={obs.temperatureC != null ? `${obs.temperatureC}°C` : '—'}
                helper={obs.condition}
                icon={Thermometer}
                accent="navy"
              />
              <StatCard
                label="Precipitation / Rain"
                value={`${obs.precipitationMm ?? 0} mm`}
                helper={`Rain: ${obs.rainMm ?? 0} mm`}
                icon={CloudRain}
                accent="teal"
              />
              <StatCard
                label="Humidity"
                value={obs.humidityPercent != null ? `${obs.humidityPercent}%` : '—'}
                icon={Droplets}
                accent="slate"
              />
              <StatCard
                label="Wind Speed"
                value={obs.windSpeedKmh != null ? `${obs.windSpeedKmh} km/h` : '—'}
                icon={Wind}
                accent="amber"
              />
            </div>

            <Card className="p-5 space-y-2 border-teal-200 bg-teal-50/30">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-800">
                  Model-Generated Rainfall Risk Indicator: {obs.riskEstimate?.level}
                </h3>
                <span className="text-[11px] font-mono text-slate-500">
                  {coords.label} ({obs.latitude}, {obs.longitude})
                </span>
              </div>
              <p className="text-xs text-slate-700">{obs.riskEstimate?.note}</p>
              {data.correlation && (
                <p className="text-xs text-slate-600 pt-1">
                  <strong>Stored Flood Reports (last 48h):</strong>{' '}
                  {data.correlation.floodReportsLast48h} — {data.correlation.note}
                </p>
              )}
            </Card>

            {data.forecast?.length > 0 && (
              <Card className="p-5">
                <h3 className="text-sm font-bold text-navy-800 mb-3">3-Day Precipitation Forecast</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {data.forecast.map((d) => (
                    <div key={d.date} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="font-bold text-navy-800">{d.date}</p>
                      <p className="text-slate-600 mt-0.5">{d.condition}</p>
                      <p className="font-semibold text-teal-700 mt-1">
                        Total precip: {d.precipitationSumMm ?? 0} mm
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p>{data.disclaimer}</p>
            </div>
          </>
        ) : (
          <Card className="p-6 text-sm text-slate-600">
            Weather data is currently unavailable. Check your internet connection and retry.
          </Card>
        )}
      </div>
    </Layout>
  );
};
