'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, ShieldAlert, Truck, XCircle } from 'lucide-react';
import { API_URL, twiggyApi } from '@/lib/api';
import type { AdminOrder } from '@/types/twiggy';

const STATUS_FILTERS = ['ALL', 'PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

export function AdminDispatchPanel({ token }: { token: string }) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function loadOrders() {
    setLoading(true);
    setError('');
    twiggyApi
      .getAdminOrders(token)
      .then((d) => setOrders(d.orders))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dispatch queue'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadOrders();
    const es = new EventSource(
      `${API_URL}/api/admin/orders/stream?token=${encodeURIComponent(token)}`,
    );
    es.onmessage = () => {
      twiggyApi
        .getAdminOrders(token)
        .then((d) => setOrders(d.orders))
        .catch(() => {});
    };
    return () => es.close();
  }, [token]);

  async function handleAdvance(orderId: string, status?: string) {
    setError('');
    try {
      const updated = await twiggyApi.updateAdminOrderStatus(token, orderId, status);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: updated.status } : o)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update status');
    }
  }

  const visible = filter === 'ALL' ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="flex flex-col h-full bg-dot-grid p-4 sm:p-6 space-y-4 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#EA580C]" /> Live Order Dispatch &amp; Admin
          </h2>
          <p className="text-xs text-zinc-600">
            Advance or cancel orders in real time — updates push instantly to customer chat &amp;
            notifications.
          </p>
        </div>

        <button
          type="button"
          onClick={loadOrders}
          className="px-3 py-1.5 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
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
            {s}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="text-xs p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
          No orders in this status. Place an order from Genie Chat or Explore Menu to manage it live.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((o) => {
            const doneOrCancelled = o.status === 'DELIVERED' || o.status === 'CANCELLED';
            return (
              <div
                key={o.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2.5 text-xs shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-zinc-900">{o.restaurant.name}</p>
                    <p className="text-zinc-500">
                      Customer: {o.customer?.name ?? 'User'} ({o.customer?.city ?? o.restaurant.city} ·{' '}
                      {o.customer?.diet})
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                      o.status === 'CANCELLED'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : o.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-orange-50 text-[#C2410C] border border-orange-200'
                    }`}
                  >
                    {o.status}
                  </span>
                </div>

                {o.items && o.items.length > 0 && (
                  <p className="text-zinc-700">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                  <span className="font-bold text-zinc-900">
                    ₹{o.total_amount} · ETA {o.eta_minutes}m
                  </span>
                  {!doneOrCancelled && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdvance(o.id, 'CANCELLED')}
                        className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvance(o.id)}
                        className="px-3 py-1 rounded-lg bg-[#EA580C] hover:bg-[#DC4C07] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        Advance Stage <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
