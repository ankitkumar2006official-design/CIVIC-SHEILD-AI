import React, { useEffect, useState, useCallback } from 'react';
import { Building2, Plus } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export const AdminDepartmentsPage = () => {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/departments');
      setDepartments(data.departments || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const createDept = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/departments', form);
      toast.success('Department created.');
      setForm({ name: '', code: '', description: '' });
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleDept = async (d) => {
    try {
      await api.patch(`/admin/departments/${d._id}`, { isActive: !d.isActive });
      toast.success(`Department ${!d.isActive ? 'activated' : 'paused'}.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Layout
      title="Department Management"
      subtitle="Internal coordination units — does not imply official government agency partnership."
      actions={
        <Button size="sm" variant="teal" onClick={() => setShowForm((s) => !s)}>
          <Plus className="w-4 h-4" /> Add Department
        </Button>
      }
    >
      <div className="space-y-5">
        {showForm && (
          <Card className="p-5">
            <form onSubmit={createDept} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Department name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="Code (e.g. RESCUE)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase"
              />
              <input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Role / scope description"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" variant="teal" size="sm">Create Unit</Button>
              </div>
            </form>
          </Card>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((d) => (
              <Card key={d._id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-navy-50 text-teal-600 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-navy-800">{d.name}</h3>
                      <span className="text-[10px] font-mono text-slate-500">{d.code}</span>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      d.isActive ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {d.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{d.description}</p>
                <div className="flex flex-wrap gap-1">
                  {(d.categories || []).map((c) => (
                    <span key={c} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {c}
                    </span>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Assigned incidents: <b>{d.assignedIncidentCount || 0}</b>
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => toggleDept(d)}>
                    {d.isActive ? 'Pause' : 'Activate'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};
