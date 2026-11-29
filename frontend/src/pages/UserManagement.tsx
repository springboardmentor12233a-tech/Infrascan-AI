import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Users, Shield, Check, X, AlertCircle, RefreshCw, UserCheck, UserX } from 'lucide-react';
import { User, Role } from '../types';

export const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.get<User[]>('/users/'),
        api.get<Role[]>('/auth/roles'),
      ]);
      setUsers(usersRes.data);
      setRoles(rolesRes.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRoleChange = async (userId: number, newRoleId: number) => {
    setUpdatingId(userId);
    try {
      const res = await api.put<User>(`/users/${userId}`, { role_id: newRoleId });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update user role');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleActive = async (userId: number, currentActive: boolean, roleId: number) => {
    setUpdatingId(userId);
    try {
      const res = await api.put<User>(`/users/${userId}`, {
        role_id: roleId,
        is_active: !currentActive,
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to change active status');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header Card */}
      <div className="card-flat p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.2 rounded flex items-center gap-1.5">
              <Shield className="w-3 h-3" />
              <span>Access Control</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400">Role-Based Access Control (RBAC)</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            User Personnel & Access Console
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Administrator console: manage staff access, assign engineering roles, and govern active accounts.
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="btn-secondary flex items-center gap-1.5 self-start md:self-auto text-xs py-1.5 px-3"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
          <span>Refresh Directory</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Users Table */}
      <div className="card-flat overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-3">Staff ID</th>
                <th className="py-2.5 px-3">Full Name</th>
                <th className="py-2.5 px-3">Email Address</th>
                <th className="py-2.5 px-3">Assigned Role</th>
                <th className="py-2.5 px-3">Account Status</th>
                <th className="py-2.5 px-3 text-right">Access Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2 text-blue-600" />
                    <p className="text-xs font-mono text-slate-500">Loading personnel directory...</p>
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-400">#{u.id}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{u.full_name}</td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-xs">{u.email}</td>
                    <td className="py-3 px-3">
                      <select
                        value={u.role_id}
                        disabled={updatingId === u.id}
                        onChange={(e) => handleRoleChange(u.id, Number(e.target.value))}
                        className="text-xs font-medium bg-white border border-slate-200 rounded py-1 px-2 text-slate-800 focus:outline-hidden focus:border-blue-500 max-w-xs"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {u.is_active ? <UserCheck className="w-2.5 h-2.5 text-emerald-600" /> : <UserX className="w-2.5 h-2.5 text-rose-600" />}
                        <span>{u.is_active ? 'Active' : 'Disabled'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => handleToggleActive(u.id, u.is_active, u.role_id)}
                        disabled={updatingId === u.id}
                        className={`btn-secondary text-[11px] py-0.5 px-2.5 ${
                          u.is_active ? 'hover:text-rose-600 hover:border-rose-300' : 'hover:text-emerald-600 hover:border-emerald-300'
                        }`}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
