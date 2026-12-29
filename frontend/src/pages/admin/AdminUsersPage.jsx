import React, { useEffect, useState, useCallback } from 'react';
import { Search, ShieldCheck, History } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card, Modal } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DemoTag } from '../../components/ui/Badge';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../lib/formatters';

const ALL_ROLES = [
  { id: 'citizen', label: 'Citizen', desc: 'Report & track incidents' },
  { id: 'volunteer', label: 'Volunteer', desc: 'Accept safe community tasks' },
  { id: 'responder', label: 'Responder', desc: 'Field response operations' },
  { id: 'verifier', label: 'Verifier', desc: 'Verify/review incident reports' },
  { id: 'department_admin', label: 'Department Admin', desc: 'Manage department incidents' },
  { id: 'admin', label: 'Admin', desc: 'Full command centre access' },
  { id: 'super_admin', label: 'Super Admin', desc: 'Can manage super_admin role' },
];

const ROLE_CHIP_STYLE = {
  super_admin: 'bg-[#0B1B30] text-[#22D3C5] border-[#22D3C5]/40',
  admin: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  department_admin: 'bg-purple-50 text-purple-800 border-purple-200',
  verifier: 'bg-sky-50 text-sky-800 border-sky-200',
  responder: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  volunteer: 'bg-teal-50 text-teal-800 border-teal-200',
  citizen: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const AdminUsersPage = () => {
  const { user: currentUser, roles: myRoles } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');

  // Role Management Modal
  const [editingUser, setEditingUser] = useState(null);
  const [draftRoles, setDraftRoles] = useState([]);
  const [reason, setReason] = useState('');
  const [savingRoles, setSavingRoles] = useState(false);

  // Role History Modal
  const [historyData, setHistoryData] = useState(null);

  const isSuperAdmin = myRoles.includes('super_admin');

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (roleFilter) qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());
      const { data } = await api.get(`/admin/users${qs.toString() ? `?${qs.toString()}` : ''}`);
      setUsers(data.users || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load users.'));
    }
  }, [roleFilter, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (u) => {
    try {
      await api.patch(`/admin/users/${u.id}/status`, { isActive: !u.isActive });
      toast.success(`Account ${!u.isActive ? 'activated' : 'deactivated'}.`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openRoleModal = (u) => {
    const existing = Array.isArray(u.roles) && u.roles.length ? u.roles : [u.role];
    setEditingUser(u);
    setDraftRoles([...new Set(existing)]);
    setReason('');
  };

  const toggleDraftRole = (roleId) => {
    setDraftRoles((prev) =>
      prev.includes(roleId) ? prev.filter((r) => r !== roleId) : [...prev, roleId]
    );
  };

  const saveRoles = async () => {
    if (!editingUser) return;
    if (draftRoles.length === 0) {
      toast.error('At least one role must remain assigned.');
      return;
    }
    setSavingRoles(true);
    try {
      const { data } = await api.patch(`/admin/users/${editingUser.id}/roles`, {
        roles: draftRoles,
        reason: reason.trim(),
      });
      toast.success(data.message);
      setEditingUser(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingRoles(false);
    }
  };

  const openHistory = async (u) => {
    try {
      const { data } = await api.get(`/admin/users/${u.id}/role-history`);
      setHistoryData(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Layout
      title="User & Multi-Role Management"
      subtitle="Search users, assign multiple portal roles, revoke access, and review audit history."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              className="pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">All Roles</option>
            {ALL_ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </div>
      }
    >
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Assigned Roles</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {users.map((u) => {
                const userRoles = Array.isArray(u.roles) && u.roles.length ? u.roles : [u.role];
                const isSelf = String(u.id) === String(currentUser?.id);
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-navy-800">{u.name}</span>
                        {u.isDemo && <DemoTag />}
                        {isSelf && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {userRoles.map((r) => (
                          <span
                            key={r}
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                              ROLE_CHIP_STYLE[r] || ROLE_CHIP_STYLE.citizen
                            }`}
                          >
                            {r.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          u.isActive
                            ? 'bg-teal-50 text-teal-700'
                            : 'bg-emergency-50 text-emergency-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(u.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="teal"
                          disabled={isSelf}
                          title={isSelf ? 'You cannot modify your own roles' : 'Grant or revoke roles'}
                          onClick={() => openRoleModal(u)}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> Roles
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => openHistory(u)}>
                          <History className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isSelf}
                          onClick={() => toggleActive(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5 mt-5">
        <h3 className="text-sm font-bold text-navy-800 mb-3">Role Permission Matrix</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Report &amp; Track</th>
                <th className="px-3 py-2">Accept Tasks</th>
                <th className="px-3 py-2">Verify Reports</th>
                <th className="px-3 py-2">Assign &amp; Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ['citizen', 'Yes', 'No', 'No', 'No'],
                ['volunteer / responder', 'Yes', 'Yes', 'No', 'No'],
                ['verifier', 'Yes', 'No', 'Yes', 'Limited'],
                ['department_admin', 'Yes', 'No', 'Yes', 'Yes'],
                ['admin / super_admin', 'Yes', 'Yes', 'Yes', 'Full'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="px-3 py-2 font-mono font-semibold text-navy-800">{row[0]}</td>
                  <td className="px-3 py-2">{row[1]}</td>
                  <td className="px-3 py-2">{row[2]}</td>
                  <td className="px-3 py-2">{row[3]}</td>
                  <td className="px-3 py-2">{row[4]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Manage Roles Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Manage Roles — ${editingUser?.name || ''}`}
        subtitle={editingUser?.email || ''}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-2">
            {ALL_ROLES.map((r) => {
              const checked = draftRoles.includes(r.id);
              const lockedSuper = r.id === 'super_admin' && !isSuperAdmin;
              return (
                <label
                  key={r.id}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer ${
                    checked ? 'border-teal-500 bg-teal-50/40' : 'border-slate-200 hover:bg-slate-50'
                  } ${lockedSuper ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <input
                    type="checkbox"
                    disabled={lockedSuper}
                    checked={checked}
                    onChange={() => toggleDraftRole(r.id)}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="font-bold text-navy-800">
                      {r.label}
                      {lockedSuper && ' (super_admin only)'}
                    </p>
                    <p className="text-slate-500">{r.desc}</p>
                  </div>
                </label>
              );
            })}
          </div>

          <div>
            <label className="block font-semibold text-navy-800 mb-1">
              Reason / Justification (logged in AuditLog)
            </label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Approved volunteer onboarding & coordination access"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button variant="secondary" size="sm" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" loading={savingRoles} onClick={saveRoles}>
              Save Assigned Roles
            </Button>
          </div>
        </div>
      </Modal>

      {/* Role History Modal */}
      <Modal
        open={Boolean(historyData)}
        onClose={() => setHistoryData(null)}
        title={`Role History — ${historyData?.user?.name || ''}`}
        subtitle={historyData?.user?.email || ''}
        maxWidth="max-w-lg"
      >
        {historyData && (
          <div className="space-y-3 text-xs">
            {(historyData.roleHistory || []).length === 0 ? (
              <p className="text-slate-500 text-center py-6">
                No role changes recorded yet for this account.
              </p>
            ) : (
              historyData.roleHistory.map((h, i) => (
                <div key={h._id || i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase text-navy-800">{h.action}</span>
                    <span className="text-[10px] text-slate-400">{formatDateTime(h.createdAt)}</span>
                  </div>
                  <p className="text-slate-700">
                    <b>From:</b> {(h.previousRoles || []).join(', ') || '—'} →{' '}
                    <b>To:</b> {(h.newRoles || []).join(', ') || '—'}
                  </p>
                  {h.reason && <p className="text-slate-600 italic">{h.reason}</p>}
                  <p className="text-[10px] text-slate-400">By: {h.changedByName}</p>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </Layout>
  );
};
