import React, { useState, useRef, useEffect } from 'react';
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
  RotateCcw,
  Film,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge } from '../../components/ui/Badge';
import { LocationPickerMap } from '../../components/LocationPickerMap';
import { INCIDENT_CATEGORIES, SAFETY_DISCLAIMER } from '../../lib/constants';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';

export const ReportIncidentPage = () => {
  const toast = useToast();
  const { lang, t } = useLanguage();
  const recRef = useRef(null);

  const [form, setForm] = useState({
    title: '',
    category: 'Flood',
    description: '',
    address: '',
    contactDetails: '',
    latitude: null,
    longitude: null,
    accuracyMeters: null,
    coordinateSource: 'none',
    isAnonymous: false,
  });
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Voice state
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState(lang === 'hi' ? 'hi-IN' : 'en-IN');
  const [voiceError, setVoiceError] = useState('');

  // Explicit AI reporting suggestions (never called per keystroke)
  const [aiTip, setAiTip] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    setVoiceLang(lang === 'hi' ? 'hi-IN' : 'en-IN');
  }, [lang]);

  useEffect(() => {
    const next = files.map((file) => ({
      name: file.name,
      sizeKb: Math.round(file.size / 1024),
      isVideo: file.type.startsWith('video/'),
      url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));
    setPreviews(next);
    return () => next.forEach((p) => p.url && URL.revokeObjectURL(p.url));
  }, [files]);

  const startVoice = () => {
    setVoiceError('');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError(t('report.voiceUnsupported'));
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = voiceLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recRef.current = rec;
      setListening(true);
      rec.onresult = (evt) => {
        const transcript = evt.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setForm((f) => ({
            ...f,
            description: f.description ? `${f.description} ${transcript}` : transcript,
          }));
          toast.success(lang === 'hi' ? 'आवाज़ से विवरण जोड़ा गया।' : 'Voice transcript captured — please review before submitting.');
        }
      };
      rec.onerror = (evt) => {
        if (evt.error === 'not-allowed' || evt.error === 'service-not-allowed') {
          setVoiceError(t('report.voiceDenied'));
        } else {
          setVoiceError(lang === 'hi' ? 'आवाज़ रिकॉर्ड नहीं हो सकी। कृपया फिर प्रयास करें या नीचे लिखें।' : 'Could not capture audio. Please retry or type below.');
        }
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setVoiceError(t('report.voiceUnsupported'));
    }
  };

  const stopVoice = () => {
    recRef.current?.stop?.();
    setListening(false);
  };

  const getAiSuggestions = async () => {
    if (form.description.trim().length < 8) {
      toast.error(lang === 'hi' ? 'पहले कम से कम 8 अक्षर लिखें या बोलें।' : 'Enter or speak at least a brief description first.');
      return;
    }
    setAiLoading(true);
    try {
      const { data } = await api.post('/ai/analyze-incident', {
        title: form.title,
        description: form.description,
        category: form.category,
        address: form.address,
      });
      setAiTip(data.analysis);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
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
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
          coordinateSource: 'gps',
        }));
        toast.success('GPS coordinates captured with your permission.');
        setLocating(false);
      },
      () => {
        toast.error('Location permission denied. Pin on the map or enter an address manually.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    const valid = [];
    for (const f of selected) {
      const isVideo = f.type.startsWith('video/');
      const limit = isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024;
      if (f.size > limit) {
        toast.error(`${f.name} exceeds ${isVideo ? '15 MB' : '5 MB'} limit.`);
        continue;
      }
      valid.push(f);
    }
    setFiles((prev) => [...prev, ...valid].slice(0, 5));
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setUploadProgress(0);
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
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
        },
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
      <Layout title={t('report.submittedTitle')} subtitle="Your incident has been saved and queued for human verification.">
        <div className="max-w-2xl mx-auto space-y-5">
          <Card className="p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-navy-800">{t('report.submittedTitle')}</h2>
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
            {result.duplicateCount > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <GitCompareArrows className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{result.duplicateCount} potentially related report(s) were linked for admin verification. Your report was NOT deleted.</span>
              </div>
            )}
          </Card>

          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/citizen/my-reports">
              <Button variant="primary">{t('report.trackBtn')}</Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setResult(null);
                setFiles([]);
                setAiTip(null);
                setForm({
                  title: '', category: 'Flood', description: '', address: '', contactDetails: '',
                  latitude: null, longitude: null, accuracyMeters: null, coordinateSource: 'none', isAnonymous: false,
                });
              }}
            >
              {t('report.anotherBtn')}
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={t('report.pageTitle')} subtitle={t('report.pageSubtitle')}>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-xl bg-emergency-50 border border-emergency-200 px-4 py-3 text-xs text-emergency-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{SAFETY_DISCLAIMER}</p>
        </div>

        {/* Dedicated Voice-Enabled Reporting CTA */}
        <Card className="p-4 bg-navy-800 text-white border-navy-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Mic className={`w-4 h-4 text-teal-400 ${listening ? 'animate-pulse' : ''}`} />
              {t('report.voiceTitle')}
            </h2>
            <p className="text-[11px] text-navy-200">
              {listening ? t('report.voiceListening') : t('report.voiceSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value)}
              className="text-xs rounded-lg border border-navy-600 bg-navy-900 text-white px-2.5 py-2"
              aria-label="Voice language"
            >
              <option value="en-IN">English (IN)</option>
              <option value="hi-IN">हिन्दी (HI)</option>
            </select>
            {listening ? (
              <Button type="button" size="sm" variant="emergency" onClick={stopVoice}>
                <MicOff className="w-4 h-4" /> {t('report.voiceStop')}
              </Button>
            ) : (
              <Button type="button" size="sm" variant="teal" onClick={startVoice}>
                {voiceError ? <RotateCcw className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {voiceError ? t('report.voiceRetry') : t('report.voiceStart')}
              </Button>
            )}
          </div>
        </Card>

        {voiceError && (
          <div role="alert" className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
            {voiceError}
          </div>
        )}

        <Card className="p-5 sm:p-6">
          {error && (
            <div role="alert" className="mb-4 rounded-lg bg-emergency-50 border border-emergency-200 px-3 py-2.5 text-xs text-emergency-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="inc-title" className="block text-xs font-semibold text-navy-800 mb-1">
                  {t('report.titleLabel')}
                </label>
                <input
                  id="inc-title"
                  required
                  minLength={4}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={t('report.titlePlaceholder')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="inc-cat" className="block text-xs font-semibold text-navy-800 mb-1">
                  {t('report.categoryLabel')}
                </label>
                <select
                  id="inc-cat"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {INCIDENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`categories.${c}`, c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label htmlFor="inc-desc" className="text-xs font-semibold text-navy-800">
                  {t('report.descLabel')}
                </label>
                <Button type="button" size="sm" variant="secondary" loading={aiLoading} onClick={getAiSuggestions}>
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" /> {t('report.aiAssistBtn')}
                </Button>
              </div>
              <textarea
                id="inc-desc"
                required
                minLength={10}
                rows={4}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder={t('report.descPlaceholder')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Optional AI Reporting Suggestions */}
            {aiTip && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-teal-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> {t('report.aiAssistTitle')}
                  </span>
                  <button type="button" onClick={() => setAiTip(null)} className="text-slate-500 hover:text-navy-800">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-slate-700"><b>Suggested category:</b> {t(`categories.${aiTip.category}`, aiTip.category)} ({aiTip.severity} preliminary)</p>
                {aiTip.category && aiTip.category !== form.category && (
                  <Button
                    type="button"
                    size="sm"
                    variant="teal"
                    onClick={() => setForm((f) => ({ ...f, category: aiTip.category }))}
                  >
                    {t('report.aiApplyCategory')}: {t(`categories.${aiTip.category}`, aiTip.category)}
                  </Button>
                )}
                {aiTip.missingInfo?.length > 0 && (
                  <div>
                    <p className="font-semibold text-navy-800">Helpful details you may add:</p>
                    <ul className="list-disc list-inside text-slate-700 space-y-0.5 mt-0.5">
                      {aiTip.missingInfo.map((m, i) => <li key={i}>{m}</li>)}
                    </ul>
                  </div>
                )}
                <p className="text-[10px] text-slate-500 italic">
                  Your original description is never overwritten automatically. Human admins verify every report.
                </p>
              </div>
            )}

            {/* Media Uploads with Previews */}
            <div>
              <label className="block text-xs font-semibold text-navy-800 mb-1">{t('report.mediaLabel')}</label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-5 cursor-pointer hover:border-teal-500 hover:bg-teal-50/20 transition-colors">
                <Upload className="w-5 h-5 text-slate-400 mb-1" />
                <span className="text-xs font-medium text-slate-600">{t('report.mediaHint')}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {previews.length > 0 && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {previews.map((p, idx) => (
                    <div key={idx} className="relative rounded-lg border border-slate-200 bg-slate-50 overflow-hidden p-1">
                      {p.url ? (
                        <img src={p.url} alt={p.name} className="w-full h-20 object-cover rounded" />
                      ) : (
                        <div className="w-full h-20 rounded bg-navy-800 text-teal-400 flex flex-col items-center justify-center text-[10px]">
                          <Film className="w-5 h-5 mb-1" /> Video
                        </div>
                      )}
                      <p className="text-[10px] text-slate-600 truncate mt-1 px-0.5">{p.name} ({p.sizeKb} KB)</p>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1.5 right-1.5 bg-navy-900/80 text-white rounded-full p-0.5 hover:bg-emergency-600"
                        aria-label={`Remove ${p.name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Location */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-navy-800">{t('report.locationLabel')}</label>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="secondary" loading={locating} onClick={captureGPS}>
                    <LocateFixed className="w-3.5 h-3.5" /> {t('report.useGps')}
                  </Button>
                  {form.latitude !== null && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setForm((f) => ({ ...f, latitude: null, longitude: null, accuracyMeters: null, coordinateSource: 'none' }))
                      }
                    >
                      {t('report.clearPin')}
                    </Button>
                  )}
                </div>
              </div>
              <input
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder={t('report.addressPlaceholder')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <LocationPickerMap
                latitude={form.latitude}
                longitude={form.longitude}
                onPick={(lat, lng, src) =>
                  setForm((f) => ({
                    ...f,
                    latitude: Number(lat.toFixed(6)),
                    longitude: Number(lng.toFixed(6)),
                    accuracyMeters: null,
                    coordinateSource: src,
                  }))
                }
              />
              {form.latitude !== null && (
                <p className="text-[11px] font-mono text-teal-700">
                  Pinned: {form.latitude}, {form.longitude} ({form.coordinateSource}
                  {form.accuracyMeters ? `, ±${form.accuracyMeters}m` : ''})
                </p>
              )}
            </div>

            <div>
              <label htmlFor="inc-contact" className="block text-xs font-semibold text-navy-800 mb-1">
                {t('report.contactLabel')}
              </label>
              <input
                id="inc-contact"
                value={form.contactDetails}
                onChange={(e) => setForm((f) => ({ ...f, contactDetails: e.target.value }))}
                placeholder="Phone number if command centre needs clarification"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isAnonymous}
                onChange={(e) => setForm((f) => ({ ...f, isAnonymous: e.target.checked }))}
                className="mt-0.5"
              />
              <span>{t('report.anonymousLabel')}</span>
            </label>

            {submitting && uploadProgress > 0 && (
              <div className="space-y-1">
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-teal-500 transition-all" style={{ width: `${uploadProgress}%` }} />
                </div>
                <p className="text-[11px] text-slate-500 text-right">{uploadProgress}% uploaded</p>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <Link to="/citizen">
                <Button variant="secondary">{t('report.cancel')}</Button>
              </Link>
              <Button type="submit" variant="emergency" size="lg" loading={submitting}>
                <Sparkles className="w-4 h-4" /> {t('report.submitBtn')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </Layout>
  );
};
