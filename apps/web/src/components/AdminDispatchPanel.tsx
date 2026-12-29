'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Clock,
  IndianRupee,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { AdminOrder } from '@/types/twiggy';
import { AdminGenieChat } from './AdminGenieChat';
import { AdminSupportQueue } from './AdminSupportQueue';
import { AdminUsersPanel } from './AdminUsersPanel';

const STATUS_FILTERS = ['ALL', 'PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];
const FORWARD_STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
const NEXT_STAGE: Record<string, string> = {
  PLACED: 'Accept order',
  ACCEPTED: 'Mark preparing',
  PREPARING: 'Out for delivery',
  OUT_FOR_DELIVERY: 'Mark delivered',
};

const STATUS_BAR_COLORS: Record<string, string> = {
  PLACED: 'bg-sky-500',
  ACCEPTED: 'bg-indigo-500',
  PREPARING: 'bg-amber-500',
  OUT_FOR_DELIVERY: 'bg-[#FF2E43]',
  DELIVERED: 'bg-emerald-600',
  CANCELLED: 'bg-red-500',
};

export function AdminDispatchPanel({
  token,
  currentAdminId,
}: {
  token: string;
  currentAdminId?: string;
}) {
  const [activeTab, setActiveTab] = useState<'dispatch' | 'users'>('dispatch');
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [search, setSearch] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [supportRefresh, setSupportRefresh] = useState(0);
  const [autoSimulation, setAutoSimulation] = useState<boolean | null>(null);
  const [togglingSim, setTogglingSim] = useState(false);
  const requestVersion = useRef(0);

  const loadSettings = useCallback(() => {
    twiggyApi
      .getAdminSettings(token)
      .then((d) => setAutoSimulation(d.auto_simulation))
      .catch(() => {
        // Ignore silent settings poll errors
      });
  }, [token]);

  const loadOrders = useCallback((silent = false) => {
    const version = ++requestVersion.current;
    if (!silent) {
      setLoading(true);
      setError('');
    }
    twiggyApi
      .getAdminOrders(token)
      .then((d) => {
        if (version === requestVersion.current) {
          setOrders(d.orders);
          setConnection('live');
        }
      })
      .catch((e) => {
        if (version === requestVersion.current) {
          setConnection('reconnecting');
          if (!silent) {
            setError(e instanceof Error ? e.message : 'Failed to load dispatch queue');
          }
        }
      })
      .finally(() => {
        if (!silent && version === requestVersion.current) setLoading(false);
      });
  }, [token]);

  useEffect(() => {
    loadOrders();
    loadSettings();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      loadOrders(true);
      loadSettings();
      setSupportRefresh((n) => n + 1);
    }, 3000);
    return () => {
      clearInterval(interval);
      requestVersion.current++;
    };
  }, [token, loadOrders, loadSettings]);

  async function handleToggleSimulation() {
    if (autoSimulation === null || togglingSim) return;
    setError('');
    setTogglingSim(true);
    try {
      const updated = await twiggyApi.updateAdminSettings(token, !autoSimulation);
      setAutoSimulation(updated.auto_simulation);
      loadOrders(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update simulation setting');
    } finally {
      setTogglingSim(false);
    }
  }

  async function handleAdvance(orderId: string, status?: string) {
    setError('');
    setUpdating(orderId);
    try {
      const updated = await twiggyApi.updateAdminOrderStatus(token, orderId, status);
      requestVersion.current++;
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: updated.status } : o)),
      );
      setCancelId(null);
      loadOrders();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update status');
    } finally {
      setUpdating(null);
    }
  }

  const terminal = (o: AdminOrder) => ['DELIVERED', 'CANCELLED'].includes(o.status);
  const visible = orders
    .filter(
      (o) =>
        (filter === 'ALL' || o.status === filter) &&
        [o.id, o.restaurant.name, o.customer?.name ?? '', o.customer?.city ?? '']
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase().trim()),
    )
    .sort(
      (a, b) =>
        Number(terminal(a)) - Number(terminal(b)) ||
        (terminal(a) ? -1 : 1) * (Date.parse(a.created_at ?? '') - Date.parse(b.created_at ?? '')),
    );

  const activeCount = orders.filter((o) => !terminal(o)).length;
  const delivered = orders.filter((o) => o.status === 'DELIVERED');
  const cancelledCount = orders.filter((o) => o.status === 'CANCELLED').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + o.total_amount, 0);
  const deliveryMinutes = delivered.flatMap((o) => {
    const end = o.events?.find((e) => e.status === 'DELIVERED');
    const minutes =
      end && o.created_at ? (Date.parse(end.created_at) - Date.parse(o.created_at)) / 60000 : NaN;
    return Number.isFinite(minutes) && minutes >= 0 ? [minutes] : [];
  });
  const avgDeliveryMin = deliveryMinutes.length
    ? Math.round(deliveryMinutes.reduce((a, b) => a + b, 0) / deliveryMinutes.length)
    : null;

  const statusCounts: Record<string, number> = {};
  for (const o of orders) {
    statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
  }

  return (
    <div className="flex flex-col h-full bg-dot-grid p-4 sm:p-6 space-y-5 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#FF2E43]" /> Admin Dispatch &amp; Analytics
          </h2>
          <p className="text-xs text-zinc-600 mt-0.5">
            Monitor active orders, view live analytics, and switch between ETA-paced auto delivery or manual status control.
          </p>
          <p role="status" className="text-[11px] text-zinc-500 mt-0.5 inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                connection === 'live'
                  ? 'bg-emerald-500'
                  : connection === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-red-500'
              }`}
            />
            Sync (3s) · {connection}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={autoSimulation === null || togglingSim}
            onClick={handleToggleSimulation}
            role="switch"
            aria-checked={Boolean(autoSimulation)}
            className={`px-3 py-2 sm:px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer max-w-full ${
              autoSimulation
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <span
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                autoSimulation ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  autoSimulation ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span className="truncate">
              <span className="hidden sm:inline">Delivery Simulation: </span>
              <span className="sm:hidden">Simulation: </span>
              {autoSimulation === null ? '…' : autoSimulation ? 'ON (ETA-paced)' : 'OFF (Manual)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              loadOrders();
              loadSettings();
              setSupportRefresh((n) => n + 1);
            }}
            className="px-3 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('dispatch')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
            activeTab === 'dispatch'
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
          }`}
        >
          <Truck className="w-3.5 h-3.5" /> Dispatch &amp; Analytics
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
            activeTab === 'users'
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Active Users
        </button>
      </div>

      {activeTab === 'users' ? (
        <AdminUsersPanel token={token} currentAdminId={currentAdminId} />
      ) : (
        <>

      {/* Mode banner */}
      {autoSimulation === false && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
          <Activity className="w-4 h-4 shrink-0 text-amber-700" />
          <span>
            <strong>Manual Mode active:</strong> Automatic ETA timers are paused. Use the stage selector or <em>Advance</em> button on each order card to update statuses.
          </span>
        </div>
      )}

      {/* Analytics KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-zinc-500 font-medium inline-flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-[#FF2E43]" /> Active Orders
          </p>
          <p className="font-bold text-2xl text-zinc-900 mt-1 tabular-nums">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-zinc-500 font-medium inline-flex items-center gap-1">
            <Truck className="w-3.5 h-3.5 text-emerald-600" /> Delivered
          </p>
          <p className="font-bold text-2xl text-zinc-900 mt-1 tabular-nums">{delivered.length}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-zinc-500 font-medium inline-flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5 text-red-500" /> Cancelled
          </p>
          <p className="font-bold text-2xl text-zinc-900 mt-1 tabular-nums">{cancelledCount}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-zinc-500 font-medium inline-flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5 text-zinc-600" /> Order Value
          </p>
          <p className="font-bold text-2xl text-zinc-900 mt-1 tabular-nums">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-zinc-500 font-medium inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-600" /> Avg Delivery
          </p>
          <p className="font-bold text-2xl text-zinc-900 mt-1 tabular-nums">
            {avgDeliveryMin !== null ? `${avgDeliveryMin}m` : '—'}
          </p>
        </div>
      </div>

      {/* Status Breakdown Bar */}
      {orders.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-800 inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#FF2E43]" /> Order Status Breakdown
            </span>
            <span className="text-zinc-500">{orders.length} loaded orders</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden flex">
            {STATUS_FILTERS.slice(1).map((s) => {
              const count = statusCounts[s] ?? 0;
              if (!count) return null;
              return (
                <div
                  key={s}
                  className={`${STATUS_BAR_COLORS[s] ?? 'bg-zinc-400'} h-full transition-all`}
                  style={{ width: `${(count / orders.length) * 100}%` }}
                  title={`${s.replace(/_/g, ' ')}: ${count}`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-600">
            {STATUS_FILTERS.slice(1).map((s) => {
              const count = statusCounts[s] ?? 0;
              if (!count) return null;
              return (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${STATUS_BAR_COLORS[s] ?? 'bg-zinc-400'}`} />
                  {s.replace(/_/g, ' ')}: <strong className="text-zinc-900">{count}</strong>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <AdminGenieChat token={token} />
      <AdminSupportQueue token={token} refreshKey={supportRefresh} currentAdminId={currentAdminId} />

      <div className="flex flex-wrap items-center gap-3">
        <label className="text-xs text-zinc-600 flex-1 min-w-[220px]">
          <span className="sr-only">Search dispatch</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID, restaurant, customer, or city..."
            className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#FF2E43]"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
              filter === s
                ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            {s === 'ALL' ? `ALL (${orders.length})` : `${s.replace(/_/g, ' ')} (${statusCounts[s] ?? 0})`}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="text-xs p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {loading && orders.length === 0 ? (
        <p role="status" className="text-xs text-zinc-500">Loading dispatch queue…</p>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
          No orders in this status. Place an order from Genie Chat or Explore Menu to manage it live.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {visible.map((o) => {
            const doneOrCancelled = o.status === 'DELIVERED' || o.status === 'CANCELLED';
            const currentIdx = FORWARD_STAGES.indexOf(o.status as (typeof FORWARD_STAGES)[number]);
            const availableNextStages =
              currentIdx >= 0 ? FORWARD_STAGES.slice(currentIdx + 1) : [];

            return (
              <div
                key={o.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 text-xs shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-zinc-900 truncate">{o.restaurant.name}</p>
                    <p className="text-zinc-500 mt-0.5">
                      {o.customer?.name ?? 'Customer'} · {o.customer?.city ?? o.restaurant.city} ·{' '}
                      <span className="uppercase">{o.customer?.diet ?? 'veg'}</span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                      o.status === 'CANCELLED'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : o.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-[#FFF1F2] text-[#B91C28] border border-red-200'
                    }`}
                  >
                    {o.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {o.items && o.items.length > 0 && (
                  <p className="text-zinc-700 bg-zinc-50 border border-zinc-100 rounded-lg px-2.5 py-1.5">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                )}

                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="font-mono">Order #{o.id.slice(-8)}</span>
                  <span className="font-bold text-zinc-900 text-xs">
                    ₹{o.total_amount} · ETA {o.eta_minutes}m
                  </span>
                </div>

                {(o.events ?? [])
                  .filter((event) => event.message.startsWith('Customer Help Request:'))
                  .map((event, i) => (
                    <p key={i} className="rounded-lg bg-amber-50 border border-amber-100 p-2 text-amber-900">
                      {event.message}
                    </p>
                  ))}

                {!doneOrCancelled && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-zinc-100">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor={`stage-${o.id}`} className="sr-only">
                        Set status for order {o.id}
                      </label>
                      <select
                        id={`stage-${o.id}`}
                        disabled={updating !== null}
                        value={o.status}
                        onChange={(e) => {
                          const target = e.target.value;
                          if (target && target !== o.status) {
                            void handleAdvance(o.id, target);
                          }
                        }}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 cursor-pointer focus:outline-none focus:border-[#FF2E43]"
                      >
                        <option value={o.status}>{o.status.replace(/_/g, ' ')} (current)</option>
                        {availableNextStages.map((st) => (
                          <option key={st} value={st}>
                            Move to: {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {o.status !== 'OUT_FOR_DELIVERY' && (
                        <button
                          type="button"
                          disabled={updating !== null}
                          onClick={() =>
                            cancelId === o.id
                              ? handleAdvance(o.id, 'CANCELLED')
                              : setCancelId(o.id)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" />{' '}
                          {cancelId === o.id ? 'Confirm cancel' : 'Cancel'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updating !== null}
                        onClick={() => handleAdvance(o.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#FF2E43] hover:bg-[#E11D33] disabled:opacity-70 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {updating === o.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" /> Updating…
                          </>
                        ) : (
                          <>
                            {NEXT_STAGE[o.status] ?? 'Advance'} <ArrowRight className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
