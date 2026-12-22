import React, { useEffect, useState, useCallback } from 'react';
import { Building2, Plus, ShieldCheck } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Card, EmptyState } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DemoTag, VerificationBadge } from '../components/ui/Badge';
import { FACILITY_CATEGORIES } from '../lib/constants';
import { api, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const FacilitiesPage = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = ['admin', 'super_admin', 'department_admin'].includes(user?.role);

  const [facilities, setFacilities] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'Shelter',
    address: '',
    city: '',
    phone: '',
    operatingHours: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (category) qs.set('category', category);
      if (search.trim()) qs.set('search', search.trim());
      const { data } = await api.get(`/facilities?${qs.toString()}`);
      setFacilities(data.facilities || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [category, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/facilities', form);
      toast.success(data.message);
      setShowForm(false);
      setForm({ name: '', category: 'Shelter', address: '', city: '', phone: '', operatingHours: '', notes: '' });
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (id, verificationStatus) => {
    try {
      await api.patch(`/facilities/${id}/verify`, { verificationStatus });
      toast.success(`Facility ${verificationStatus.toLowerCase()}.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Layout
      title="Emergency Resource Directory"
      subtitle="Verified shelters, medical aid centres, NGOs, and official response facilities."
      actions={
        <Button variant="teal" size="sm" onClick={() => setShowForm((s) => !s)}>
          <Plus className="w-4 h-4" /> Submit Facility
        </Button>
      }
    >
      <div className="space-y-5">
        {showForm && (
          <Card className="p-5">
            <h3 className="text-sm font-bold text-navy-800 mb-3">
              {isAdmin ? 'Add Verified Facility' : 'Submit Facility for Verification'}
            </h3>
            <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Facility name *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {FACILITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                required
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Full address *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="Verified phone (leave blank if unconfirmed)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                value={form.operatingHours}
                onChange={(e) => setForm((f) => ({ ...f, operatingHours: e.target.value }))}
                placeholder="Operating hours"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" variant="teal" size="sm" loading={submitting}>Submit</Button>
              </div>
            </form>
          </Card>
        )}

        <Card className="p-3 flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search facility name or address…"
            className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">All Categories</option>
            {FACILITY_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Card>

        {facilities.length === 0 ? (
          <Card>
            <EmptyState
              icon={Building2}
              title="No matching facilities found"
              description="Only administrator-verified facilities are shown publicly. Live availability is not fabricated."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {facilities.map((fac) => (
              <Card key={fac._id} className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase text-teal-700">{fac.category}</span>
                  <div className="flex items-center gap-1">
                    <VerificationBadge status={fac.verificationStatus} />
                    {fac.isDemo && <DemoTag />}
                  </div>
                </div>
                <h3 className="text-sm font-bold text-navy-800">{fac.name}</h3>
                <p className="text-xs text-slate-600">{fac.address}</p>
                {fac.phone && <p className="text-xs font-medium text-navy-800">Contact: {fac.phone}</p>}
                <p className="text-[11px] text-slate-500">Hours: {fac.operatingHours || 'Unverified'}</p>
                {fac.notes && <p className="text-[11px] text-slate-500 italic">{fac.notes}</p>}
                {isAdmin && fac.verificationStatus === 'Pending' && (
                  <div className="pt-2 flex gap-2">
                    <Button size="sm" variant="teal" onClick={() => verify(fac._id, 'Verified')}>
                      <ShieldCheck className="w-3.5 h-3.5" /> Approve
                    </Button>
                    <Button size="sm" variant="dangerOutline" onClick={() => verify(fac._id, 'Rejected')}>
                      Reject
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};
