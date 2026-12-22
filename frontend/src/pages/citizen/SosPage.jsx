import React, { useState } from 'react';
import { PhoneCall, AlertTriangle, LocateFixed, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { OFFICIAL_HELPLINES } from '../../lib/constants';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export const SosPage = () => {
  const toast = useToast();
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);
  const [submittedId, setSubmittedId] = useState('');

  const grabGps = () => {
    if (!navigator.geolocation) return toast.error('Geolocation not supported.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        toast.success('GPS location attached with your consent.');
        setLocating(false);
      },
      () => {
        toast.error('Location permission denied.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submitSos = async (e) => {
    e.preventDefault();
    if (!confirmed) return toast.error('Please confirm before sending an SOS report.');
    setSending(true);
    try {
      const fd = new FormData();
      fd.append('title', 'URGENT SOS: Community assistance requested');
      fd.append('category', 'Medical emergency');
      fd.append('description', description.trim());
      fd.append('address', address.trim());
      fd.append('isSos', 'true');
      fd.append('coordinateSource', coords ? 'gps' : 'none');
      if (coords) {
        fd.append('latitude', String(coords.lat));
        fd.append('longitude', String(coords.lng));
      }
      const { data } = await api.post('/incidents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSubmittedId(data.reportId);
      toast.success(`SOS report ${data.reportId} logged with CivicShield command.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Layout
      title="Emergency SOS"
      subtitle="Direct official helplines & high-priority community report submission."
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-xl bg-emergency-600 text-white p-5 flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">Call official emergency services FIRST</h2>
            <p className="text-xs text-emergency-100 leading-relaxed">
              CivicShield AI does <strong>NOT</strong> automatically contact police, fire, or
              ambulance services. If someone is in immediate danger, dial an official helpline
              below directly.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {OFFICIAL_HELPLINES.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              className="bg-white rounded-xl border border-slate-200 hover:border-emergency-400 p-4 text-center shadow-card transition-colors"
            >
              <PhoneCall className="w-4 h-4 text-emergency-500 mx-auto mb-1" />
              <p className="text-xl font-extrabold text-navy-800">{h.number}</p>
              <p className="text-xs font-semibold text-navy-700">{h.label}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">{h.desc}</p>
            </a>
          ))}
        </div>

        {submittedId ? (
          <Card className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-teal-600 mx-auto" />
            <h3 className="text-lg font-bold text-navy-800">SOS Report Logged</h3>
            <p className="font-mono text-base font-bold bg-navy-800 text-teal-400 inline-block px-4 py-1.5 rounded-lg">
              {submittedId}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Logged inside CivicShield AI and flagged for administrator review. Remember: external
              emergency services were NOT dispatched by this platform.
            </p>
          </Card>
        ) : (
          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-emergency-500" />
              Log an Urgent CivicShield SOS Report
            </h3>
            <form onSubmit={submitSos} className="space-y-4">
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the immediate situation, injuries or hazards, and exact landmarks (English, Hindi, or Hinglish)…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Exact address / landmark"
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <Button variant="secondary" loading={locating} onClick={grabGps}>
                  <LocateFixed className="w-4 h-4" />
                  {coords ? `${coords.lat}, ${coords.lng}` : 'Share GPS'}
                </Button>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I understand this submits a high-priority report to CivicShield AI administrators
                  only and does <strong>not</strong> automatically dispatch official emergency services.
                </span>
              </label>
              <Button type="submit" variant="emergency" size="lg" loading={sending} className="w-full">
                Confirm & Submit SOS Report
              </Button>
            </form>
          </Card>
        )}
      </div>
    </Layout>
  );
};
