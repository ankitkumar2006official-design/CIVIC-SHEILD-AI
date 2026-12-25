import React, { useState } from 'react';
import { Save, KeyRound, MapPin, Trash2, Upload } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../../i18n/translations';
import { api, getErrorMessage, resolveMediaUrl } from '../../lib/api';

export const CitizenProfilePage = () => {
  const { user, updateLocalUser } = useAuth();
  const toast = useToast();
  const { lang, setLanguage, t } = useLanguage();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    city: user?.location?.city || '',
    address: user?.location?.address || '',
    preferredLanguage: user?.preferredLanguage || lang || 'en',
    notificationPreferences: {
      inApp: user?.notificationPreferences?.inApp ?? true,
      browserPush: user?.notificationPreferences?.browserPush ?? false,
      emailAlerts: user?.notificationPreferences?.emailAlerts ?? false,
    },
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [locForm, setLocForm] = useState({ label: '', address: '', latitude: '', longitude: '' });
  const [saving, setSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/auth/profile', form);
      updateLocalUser(data.user);
      if (form.preferredLanguage && form.preferredLanguage !== lang) {
        setLanguage(form.preferredLanguage);
      }
      toast.success('Profile & preferences updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const { data } = await api.post('/auth/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateLocalUser(data.user);
      toast.success('Profile picture updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      const { data } = await api.post('/auth/change-password', pwForm);
      toast.success(data.message);
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPwSaving(false);
    }
  };

  const addLocation = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/saved-locations', {
        label: locForm.label,
        address: locForm.address,
        latitude: Number(locForm.latitude),
        longitude: Number(locForm.longitude),
      });
      updateLocalUser(data.user);
      setLocForm({ label: '', address: '', latitude: '', longitude: '' });
      toast.success('Location saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const removeLocation = async (locId) => {
    try {
      const { data } = await api.delete(`/auth/saved-locations/${locId}`);
      updateLocalUser(data.user);
      toast.success('Location removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Layout title="Profile & Account Settings" subtitle="Manage profile, avatar, password, saved locations, and preferences.">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-navy-800 text-teal-400 flex items-center justify-center font-bold text-xl overflow-hidden shrink-0">
              {user?.profileImage ? (
                <img src={resolveMediaUrl(user.profileImage)} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                (user?.name || 'C').charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Photo
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatar} className="sr-only" />
              </label>
              <p className="text-[11px] text-slate-500 mt-1">JPEG, PNG or WebP (max 2 MB)</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-navy-800 mb-1">Email (read-only)</label>
              <input disabled value={user?.email || ''} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">Full Name</label>
                <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">Phone</label>
                <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">City</label>
                <input value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1">Area / Address</label>
                <input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-navy-800 mb-1">
                {t('nav.language', 'Preferred Language')}
              </label>
              <select
                value={form.preferredLanguage}
                onChange={(e) => {
                  const nextLang = e.target.value;
                  setForm((f) => ({ ...f, preferredLanguage: nextLang }));
                  setLanguage(nextLang);
                }}
                className="w-full sm:w-56 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.full})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-navy-800">Notification Preferences</p>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.notificationPreferences.inApp}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      notificationPreferences: { ...f.notificationPreferences, inApp: e.target.checked },
                    }))
                  }
                />
                In-app real-time alerts (Socket.IO)
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.notificationPreferences.browserPush}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      notificationPreferences: { ...f.notificationPreferences, browserPush: e.target.checked },
                    }))
                  }
                />
                Browser notification preference (provider-dependent)
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.notificationPreferences.emailAlerts}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      notificationPreferences: { ...f.notificationPreferences, emailAlerts: e.target.checked },
                    }))
                  }
                />
                Email alerts (enabled once SMTP provider is configured)
              </label>
            </div>

            <Button type="submit" variant="primary" loading={saving}>
              <Save className="w-4 h-4" /> Save Changes
            </Button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-teal-600" /> Change Password
            </h3>
            <form onSubmit={handlePasswordChange} className="space-y-3">
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                placeholder="Current password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                placeholder="New password (min 8 characters)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit" variant="secondary" loading={pwSaving}>Update Password</Button>
            </form>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal-600" /> Saved Locations
            </h3>
            {(user?.savedLocations || []).length === 0 ? (
              <p className="text-xs text-slate-500">No saved locations yet (e.g., Home, Office).</p>
            ) : (
              <div className="space-y-2">
                {user.savedLocations.map((loc) => (
                  <div key={loc._id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs">
                    <div>
                      <p className="font-bold text-navy-800">{loc.label}</p>
                      <p className="text-slate-500">{loc.address || `${loc.latitude}, ${loc.longitude}`}</p>
                    </div>
                    <button onClick={() => removeLocation(loc._id)} className="text-slate-400 hover:text-emergency-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={addLocation} className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <input required value={locForm.label} onChange={(e) => setLocForm((f) => ({ ...f, label: e.target.value }))} placeholder="Label (Home)" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
              <input value={locForm.address} onChange={(e) => setLocForm((f) => ({ ...f, address: e.target.value }))} placeholder="Address" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
              <input required type="number" step="any" value={locForm.latitude} onChange={(e) => setLocForm((f) => ({ ...f, latitude: e.target.value }))} placeholder="Latitude" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
              <input required type="number" step="any" value={locForm.longitude} onChange={(e) => setLocForm((f) => ({ ...f, longitude: e.target.value }))} placeholder="Longitude" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
              <Button type="submit" size="sm" variant="teal" className="col-span-2">Save Location</Button>
            </form>
          </Card>
        </div>
      </div>
    </Layout>
  );
};
