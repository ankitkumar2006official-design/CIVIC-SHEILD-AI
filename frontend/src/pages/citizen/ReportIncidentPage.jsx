import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LocateFixed,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  X,
  GitCompareArrows,
  Mic,
  MicOff,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge } from '../../components/ui/Badge';
import { LocationPickerMap } from '../../components/LocationPickerMap';
import { INCIDENT_CATEGORIES, SAFETY_DISCLAIMER } from '../../lib/constants';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export const ReportIncidentPage = () => {
  const toast = useToast();
  const [form, setForm] = useState({
    title: '',
    category: 'Flood',
    description: '',
    address: '',
    contactDetails: '',
    latitude: null,
    longitude: null,
    coordinateSource: 'none',
    isAnonymous: false,
  });
  const [files, setFiles] = useState([]);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState('en-IN');

  const startVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.error('Voice input is not supported in this browser.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (evt) => {
      const transcript = evt.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setForm((f) => ({
          ...f,
          description: f.description ? `${f.description} ${transcript}` : transcript,
        }));
        toast.success('Voice description captured.');
      }
    };
    rec.onerror = () => toast.error('Could not capture voice audio.');
    rec.onend = () => setListening(false);
    rec.start();
  };

  const captureGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          coordinateSource: 'gps',
        }));
        toast.success('GPS coordinates captured with your permission.');
        setLocating(false);
      },
      () => {
        toast.error('Location permission denied. You can pin the location on the map or enter an address manually.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 4);
    setFiles(selected);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('description', form.description);
      fd.append('address', form.address);
      fd.append('contactDetails', form.contactDetails);
      fd.append('coordinateSource', form.coordinateSource);
      fd.append('isAnonymous', String(Boolean(form.isAnonymous)));
      if (form.latitude !== null && form.longitude !== null) {
        fd.append('latitude', String(form.latitude));
        fd.append('longitude', String(form.longitude));
      }
      files.forEach((f) => fd.append('images', f));

      const { data } = await api.post('/incidents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setResult(data);
      toast.success(`Report ${data.reportId} submitted for verification!`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to submit report.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const inc = result.incident;
    const ai = inc?.aiAnalysis || {};
    return (
      <Layout
        title="Report Submitted"
        subtitle="Your incident has been saved and queued for human verification."
      >
        <div className="max-w-2xl mx-auto space-y-5">
          <Card className="p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-navy-800">Emergency Report Received</h2>
            <p className="text-xs text-slate-500">Save your unique tracking Report ID:</p>
            <div className="inline-block font-mono text-lg font-bold px-4 py-2 rounded-lg bg-navy-800 text-teal-400 tracking-wider">
              {result.reportId}
            </div>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Administrators have been notified. Track status changes anytime under My Reports.
            </p>
          </Card>

          <Card className="p-5 border-teal-200 bg-teal-50/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-800">
                <Sparkles className="w-4 h-4" /> Preliminary AI Assessment
              </span>
              <SeverityBadge severity={ai.severity || inc?.severity} source="ai_preliminary" />
            </div>
            <p className="text-sm text-navy-800">{ai.summary || inc?.aiSummary}</p>
            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              <span>
                <strong>AI Category:</strong> {ai.category || inc?.category}
              </span>
              <span>
                <strong>Classifier Confidence:</strong>{' '}
                {typeof ai.confidence === 'number' ? `${Math.round(ai.confidence * 100)}%` : '—'}
              </span>
              <span>
                <strong>Engine:</strong>{' '}
                {ai.provider === 'groq' ? `Groq (${ai.model})` : 'Rule-based fallback'}
              </span>
            </div>
            {result.duplicateCount > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <GitCompareArrows className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {result.duplicateCount} potentially related report(s) were linked for admin
                  verification. Your report was NOT deleted.
                </span>
              </div>
            )}
            <p className="text-[11px] text-teal-800">
              This is an unverified AI assessment — emergency services have NOT been automatically dispatched.
            </p>
          </Card>

          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/citizen/my-reports">
              <Button variant="primary">Track My Reports</Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setResult(null);
                setFiles([]);
                setForm({
                  title: '',
                  category: 'Flood',
                  description: '',
                  address: '',
                  contactDetails: '',
                  latitude: null,
                  longitude: null,
                  coordinateSource: 'none',
                });
              }}
            >
              Submit Another Report
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      title="Report an Emergency"
      subtitle="Supports English & Hindi descriptions, photos, and GPS location."
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-xl bg-emergency-50 border border-emergency-200 px-4 py-3 text-xs text-emergency-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{SAFETY_DISCLAIMER}</p>
        </div>

        <Card className="p-5 sm:p-6">
          {error && (
            <div className="mb-4 rounded-lg bg-emergency-50 border border-emergency-200 px-3 py-2.5 text-xs text-emergency-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-navy-800 mb-1">
                  Incident Title *
                </label>
                <input
                  required
                  minLength={4}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g., Waterlogging blocking Main Street underpass"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">
                  Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {INCIDENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-navy-800">
                  Detailed Description (English, हिन्दी, or Hinglish) *
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value)}
                    className="text-[11px] rounded border border-slate-300 bg-white px-2 py-1"
                    aria-label="Voice language"
                  >
                    <option value="en-IN">Voice: English</option>
                    <option value="hi-IN">Voice: हिन्दी</option>
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant={listening ? 'emergency' : 'secondary'}
                    onClick={startVoice}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {listening ? 'Listening…' : 'Speak'}
                  </Button>
                </div>
              </div>
              <textarea
                required
                minLength={10}
                rows={4}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Describe what happened, approximate scale, visible hazards, and landmarks…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {/* Photos */}
            <div>
              <label className="block text-xs font-semibold text-navy-800 mb-1">
                Photographs (optional, up to 4 images, max 5 MB each)
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-5 cursor-pointer hover:border-teal-500 hover:bg-teal-50/20 transition-colors">
                <Upload className="w-5 h-5 text-slate-400 mb-1" />
                <span className="text-xs font-medium text-slate-600">
                  Click to select JPEG, PNG, or WebP photos
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {files.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {files.map((file, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 text-xs bg-slate-100 border border-slate-200 rounded-md px-2.5 py-1"
                    >
                      {file.name}
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-emergency-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Location */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-navy-800">
                  Location Details & Optional GPS Pin
                </label>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" loading={locating} onClick={captureGPS}>
                    <LocateFixed className="w-3.5 h-3.5" />
                    Use My GPS
                  </Button>
                  {form.latitude !== null && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          latitude: null,
                          longitude: null,
                          coordinateSource: 'none',
                        }))
                      }
                    >
                      Clear Pin
                    </Button>
                  )}
                </div>
              </div>

              <input
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Street name, landmark, ward/sector…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />

              <LocationPickerMap
                latitude={form.latitude}
                longitude={form.longitude}
                onPick={(lat, lng, src) =>
                  setForm((f) => ({
                    ...f,
                    latitude: Number(lat.toFixed(6)),
                    longitude: Number(lng.toFixed(6)),
                    coordinateSource: src,
                  }))
                }
              />

              {form.latitude !== null && (
                <p className="text-[11px] font-mono text-teal-700">
                  Pinned coordinates: {form.latitude}, {form.longitude} ({form.coordinateSource})
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-800 mb-1">
                Contact Details (optional)
              </label>
              <input
                value={form.contactDetails}
                onChange={(e) => setForm((f) => ({ ...f, contactDetails: e.target.value }))}
                placeholder="Phone number if command centre needs clarification"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isAnonymous}
                onChange={(e) => setForm((f) => ({ ...f, isAnonymous: e.target.checked }))}
                className="mt-0.5"
              />
              <span>
                Submit anonymously (hides your identity from public views; you still receive a tracking ID inside your account).
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <Link to="/citizen">
                <Button variant="secondary">Cancel</Button>
              </Link>
              <Button type="submit" variant="emergency" size="lg" loading={submitting}>
                <Sparkles className="w-4 h-4" />
                Submit & Run AI Analysis
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </Layout>
  );
};
