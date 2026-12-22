import React, { useEffect, useState, useCallback } from 'react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DemoTag } from '../../components/ui/Badge';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../lib/formatters';

export const AdminUsersPage = () => {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');

  const load = useCallback(async () => {
    const { data } = await api.get(`/admin/users${roleFilter ? `?role=${roleFilter}` : ''}`);
    setUsers(data.users || []);
  }, [roleFilter]);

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

  return (
    <Layout
      title="User Management"
      subtitle="View citizens, volunteers, and administrators."
      actions={
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
        >
          <option value="">All Roles</option>
          <option value="citizen">Citizens</option>
          <option value="volunteer">Volunteers</option>
          <option value="admin">Admins</option>
        </select>
      }
    >
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-navy-800">{u.name}</span>
                      {u.isDemo && <DemoTag />}
                    </div>
                    <p className="text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 capitalize font-medium text-slate-700">{u.role}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        u.isActive ? 'bg-teal-50 text-teal-700' : 'bg-emergency-50 text-emergency-700'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {formatDateTime(u.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="secondary" onClick={() => toggleActive(u)}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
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
                <th className="px-3 py-2">Report & Track</th>
                <th className="px-3 py-2">Accept Tasks</th>
                <th className="px-3 py-2">Verify Reports</th>
                <th className="px-3 py-2">Assign & Admin</th>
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
    </Layout>
  );
};
