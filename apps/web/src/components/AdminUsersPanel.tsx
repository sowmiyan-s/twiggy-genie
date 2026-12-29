'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { AdminUser } from '@/types/twiggy';

const DIET_OPTIONS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;
const CITY_OPTIONS = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

export function AdminUsersPanel({ token, currentAdminId }: { token: string; currentAdminId?: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCity, setEditCity] = useState('');
  const [editDiet, setEditDiet] = useState('veg');
  const [editRole, setEditRole] = useState<'USER' | 'ADMIN'>('USER');
  const [editBudget, setEditBudget] = useState(500);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadUsers = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const data = await twiggyApi.getAdminUsers(token);
      setUsers(data.users);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function startEdit(u: AdminUser) {
    setEditingId(u.id);
    setEditCity(u.city);
    setEditDiet(u.diet);
    setEditRole(u.role === 'ADMIN' ? 'ADMIN' : 'USER');
    setEditBudget(u.default_budget);
    setConfirmDeleteId(null);
  }

  async function saveEdit(userId: string) {
    setBusyId(userId);
    setError('');
    setNotice('');
    try {
      await twiggyApi.updateAdminUser(token, userId, {
        city: editCity,
        diet: editDiet,
        role: editRole,
        default_budget: Number(editBudget) || 500,
      });
      setEditingId(null);
      setNotice('User updated.');
      await loadUsers(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeSessions(u: AdminUser) {
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      const res = await twiggyApi.revokeAdminUserSessions(token, u.id);
      setNotice(`Signed out ${u.name} (${res.revoked_count} active session${res.revoked_count === 1 ? '' : 's'} revoked).`);
      await loadUsers(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke sessions');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(u: AdminUser) {
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      await twiggyApi.deleteAdminUser(token, u.id);
      setConfirmDeleteId(null);
      setNotice(`Deleted user ${u.email}.`);
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setBusyId(null);
    }
  }

  const activeUsersCount = users.filter((u) => u.is_active).length;
  const totalSessions = users.reduce((sum, u) => sum + u.active_sessions, 0);
  const query = search.trim().toLowerCase();
  const visible = users.filter((u) => {
    if (filter === 'ACTIVE' && !u.is_active) return false;
    if (!query) return true;
    return [u.name, u.email, u.city, u.role, u.diet].join(' ').toLowerCase().includes(query);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF2E43]" /> Active Users Management
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Monitor signed-in users, edit city/diet/role, force sign out active sessions, or remove accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadUsers()}
          className="px-3 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] text-zinc-500 font-medium inline-flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" /> Active Users
          </p>
          <p className="font-bold text-xl text-zinc-900 mt-0.5 tabular-nums">{activeUsersCount}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] text-zinc-500 font-medium">Live Sessions</p>
          <p className="font-bold text-xl text-zinc-900 mt-0.5 tabular-nums">{totalSessions}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] text-zinc-500 font-medium">Total Accounts</p>
          <p className="font-bold text-xl text-zinc-900 mt-0.5 tabular-nums">{users.length}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter('ACTIVE')}
            className={`px-3.5 py-1.5 rounded-full text-xs border transition cursor-pointer ${
              filter === 'ACTIVE'
                ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
            }`}
          >
            Active Now ({activeUsersCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs border transition cursor-pointer ${
              filter === 'ALL'
                ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
            }`}
          >
            All Users ({users.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, city..."
            className="w-full pl-8 pr-7 py-1.5 rounded-full text-xs border border-zinc-200 bg-white focus:outline-none focus:border-zinc-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear user search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* User Cards */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
          {loading ? 'Loading users...' : 'No matching users found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {visible.map((u) => {
            const isSelf = currentAdminId === u.id;
            const isEditing = editingId === u.id;
            const isBusy = busyId === u.id;

            return (
              <div
                key={u.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 text-xs shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-zinc-900 truncate">{u.name}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          u.role === 'ADMIN'
                            ? 'bg-violet-50 text-violet-700 border-violet-200'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {u.role}
                      </span>
                      {u.is_active && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-500 truncate mt-0.5">{u.email}</p>
                  </div>

                  <span className="text-[11px] text-zinc-400 shrink-0">
                    {new Date(u.last_active_at).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                {isEditing ? (
                  <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[10px] font-semibold text-zinc-500">City</span>
                        <select
                          value={editCity}
                          onChange={(e) => setEditCity(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs"
                        >
                          {CITY_OPTIONS.includes(editCity)
                            ? CITY_OPTIONS.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))
                            : [editCity, ...CITY_OPTIONS].filter(Boolean).map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-semibold text-zinc-500">Diet</span>
                        <select
                          value={editDiet}
                          onChange={(e) => setEditDiet(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs"
                        >
                          {DIET_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-semibold text-zinc-500">Role</span>
                        <select
                          value={editRole}
                          disabled={isSelf}
                          onChange={(e) => setEditRole(e.target.value as 'USER' | 'ADMIN')}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs disabled:opacity-60"
                        >
                          <option value="USER">USER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-semibold text-zinc-500">Budget (₹)</span>
                        <input
                          type="number"
                          min={100}
                          max={10000}
                          value={editBudget}
                          onChange={(e) => setEditBudget(Number(e.target.value))}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void saveEdit(u.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#FF2E43] disabled:opacity-70 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {isBusy ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" /> Saving…
                          </>
                        ) : (
                          <>
                            <Check className="w-3 h-3" /> Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-zinc-50 border border-zinc-100 px-3 py-2 text-[11px]">
                    <div>
                      <span className="text-zinc-400 block">City / Diet</span>
                      <span className="font-semibold text-zinc-800">
                        {u.city} · <span className="uppercase">{u.diet}</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">Sessions</span>
                      <span className="font-semibold text-zinc-800 tabular-nums">
                        {u.active_sessions} live
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">Orders</span>
                      <span className="font-semibold text-zinc-800 tabular-nums">
                        {u.active_orders} active / {u.total_orders} total
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">Spent</span>
                      <span className="font-semibold text-zinc-800 tabular-nums">₹{u.total_spent}</span>
                    </div>
                  </div>
                )}

                {!isEditing && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>

                      {!isSelf && u.active_sessions > 0 && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRevokeSessions(u)}
                          className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" /> Force Sign Out
                        </button>
                      )}
                    </div>

                    {isSelf ? (
                      <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1">
                        <Shield className="w-3 h-3" /> Current admin
                      </span>
                    ) : confirmDeleteId === u.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(u)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(u.id)}
                        className="px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
