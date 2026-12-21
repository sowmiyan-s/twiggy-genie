'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Headphones,
  MessageSquare,
  Package,
  RotateCcw,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { CartItem, OrderState } from '@/types/twiggy';
import { formatOrderEtaCountdown } from './InChatOrderCard';

const STAGES = [
  { key: 'PLACED', label: 'Order Placed' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
] as const;

type SortOrder = 'newest' | 'oldest' | 'active';
type StatusFilter = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED';

interface AvailabilityResult {
  ok: boolean;
  summary: string;
}

function downloadOrderSummary(order: OrderState) {
  const lines = [
    'Twiggy Genie — Order summary',
    `Order: ${order.id}`,
    `Restaurant: ${order.restaurant.name}`,
    `Status: ${order.status.replace(/_/g, ' ')}`,
    ...(order.items ?? []).map((item) => `${item.quantity} × ${item.name} — ₹${item.line_total}`),
    `Total: ₹${order.total_amount}`,
  ];
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `order-${order.id.slice(-6)}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function OrdersView({
  token,
  orders,
  onCancel,
  onReorder,
  onAskGenie,
  onAskAdmin,
}: {
  token: string;
  orders: OrderState[];
  onCancel: (orderId: string) => Promise<void>;
  onReorder: (restaurantId: string, restaurantName: string, items: CartItem[]) => Promise<void>;
  onAskGenie: (orderId: string, restaurantName: string) => void;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
}) {
  const [sortBy, setSortBy] = useState<SortOrder>('newest');
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, AvailabilityResult>>({});
  const [helpOrderId, setHelpOrderId] = useState<string | null>(null);
  const [helpText, setHelpText] = useState('');
  const [sendingHelp, setSendingHelp] = useState(false);
  const [helpSentId, setHelpSentId] = useState<string | null>(null);

  const hasActive = orders.some((o) => !['DELIVERED', 'CANCELLED'].includes(o.status));
  useEffect(() => {
    if (!hasActive) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasActive]);

  async function handleCheckAvailability(order: OrderState) {
    setCheckingId(order.id);
    try {
      const menu = await twiggyApi.getMenu(token, order.restaurant.id);
      if (!menu.restaurant.is_open) {
        setAvailabilityMap((prev) => ({
          ...prev,
          [order.id]: {
            ok: false,
            summary: `${order.restaurant.name} is currently closed.`,
          },
        }));
        return;
      }
      const dishMap = new Map(menu.dishes.map((d) => [d.id, d]));
      const items = order.items ?? [];
      const blocked = items.filter((it) => {
        const d = dishMap.get(it.dish_id);
        return !d || d.compatible_with_profile === false;
      });
      if (blocked.length > 0) {
        setAvailabilityMap((prev) => ({
          ...prev,
          [order.id]: {
            ok: false,
            summary: `Open, but ${blocked.map((b) => b.name).join(', ')} is incompatible with your profile.`,
          },
        }));
        return;
      }
      setAvailabilityMap((prev) => ({
        ...prev,
        [order.id]: {
          ok: true,
          summary: `Available now · ETA ${menu.restaurant.eta_minutes} mins · All ${items.length} item(s) ready to reorder.`,
        },
      }));
    } catch (err) {
      setAvailabilityMap((prev) => ({
        ...prev,
        [order.id]: {
          ok: false,
          summary: err instanceof Error ? err.message : 'Unable to check availability',
        },
      }));
    } finally {
      setCheckingId(null);
    }
  }

  async function handleSendHelp(e: React.FormEvent, orderId: string) {
    e.preventDefault();
    if (!helpText.trim()) return;
    setSendingHelp(true);
    try {
      await onAskAdmin(orderId, helpText.trim());
      setHelpText('');
      setHelpOrderId(null);
      setHelpSentId(orderId);
      setTimeout(() => setHelpSentId(null), 4000);
    } finally {
      setSendingHelp(false);
    }
  }

  const filtered = orders.filter((o) => {
    if (filter === 'ACTIVE') return !['DELIVERED', 'CANCELLED'].includes(o.status);
    if (filter === 'DELIVERED') return o.status === 'DELIVERED';
    if (filter === 'CANCELLED') return o.status === 'CANCELLED';
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (sortBy === 'oldest') return timeA - timeB;
    if (sortBy === 'active') {
      const activeA = !['DELIVERED', 'CANCELLED'].includes(a.status) ? 1 : 0;
      const activeB = !['DELIVERED', 'CANCELLED'].includes(b.status) ? 1 : 0;
      if (activeA !== activeB) return activeB - activeA;
    }
    return timeB - timeA;
  });

  return (
    <div className="flex flex-col h-full bg-dot-grid p-4 sm:p-6 space-y-4 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-[#EA580C]" /> Your Orders &amp; Live Tracking
          </h2>
          <p className="text-xs text-amber-800">Delivery updates are simulated in this demo.</p>
          <p className="text-xs text-zinc-600">
            Track live delivery progress, check item availability, reorder in one click, or contact Admin support.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="orders-sort" className="sr-only">
            Sort orders by time
          </label>
          <select
            id="orders-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOrder)}
            className="px-3 py-1.5 rounded-full text-xs border border-zinc-200 bg-white text-zinc-800 font-medium cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="active">Active First</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
              filter === tab
                ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            {tab === 'ALL'
              ? `All (${orders.length})`
              : tab === 'ACTIVE'
                ? 'In Progress'
                : tab === 'DELIVERED'
                  ? 'Delivered'
                  : 'Cancelled'}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
          No orders found in this view. Ask Genie or browse Explore Menu to place an order!
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((order) => {
            const isCancelled = order.status === 'CANCELLED';
            const isDelivered = order.status === 'DELIVERED';
            const cancellable = !['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(order.status);
            const stageIdx = STAGES.findIndex((s) => s.key === order.status);
            const avail = availabilityMap[order.id];

            const eventTimeByStatus = new Map<string, string>();
            for (const ev of order.events ?? []) {
              if (!eventTimeByStatus.has(ev.status)) {
                eventTimeByStatus.set(
                  ev.status,
                  new Date(ev.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                );
              }
            }

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-zinc-900">{order.restaurant.name}</h3>
                      <span className="text-[11px] font-mono text-zinc-400">
                        #{order.id.slice(-6)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {order.created_at
                        ? new Date(order.created_at).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Recent'}{' '}
                      · <span className="font-semibold text-zinc-900">₹{order.total_amount}</span>
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                      isCancelled
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {!isCancelled && !isDelivered && (
                      <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                    )}
                    {order.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {order.items && order.items.length > 0 && (
                  <p className="text-xs text-zinc-700">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                )}

                <div
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                    isCancelled
                      ? 'bg-red-50/70 text-red-800'
                      : 'bg-emerald-50/70 text-emerald-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    {formatOrderEtaCountdown(order, nowMs)}
                  </span>
                </div>

                {isCancelled ? (
                  <div className="flex items-center gap-1.5 text-red-700 text-xs">
                    <XCircle className="w-4 h-4" /> Order cancelled
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-1 pt-1">
                    {STAGES.map((stage, idx) => {
                      const done = idx < stageIdx || isDelivered;
                      const active = idx === stageIdx && !isDelivered;
                      const timeStr = eventTimeByStatus.get(stage.key);
                      return (
                        <div key={stage.key} className="flex flex-col items-center text-center">
                          <span
                            className={`h-5 w-5 rounded-full flex items-center justify-center border mb-1 ${
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : active
                                  ? 'bg-emerald-50 border-emerald-600 text-emerald-700 ring-4 ring-emerald-100'
                                  : 'bg-zinc-50 border-zinc-300 text-zinc-400'
                            }`}
                          >
                            {done ? (
                              <Check className="w-3 h-3 stroke-[3]" />
                            ) : active ? (
                              <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-zinc-300" />
                            )}
                          </span>
                          <span
                            className={`text-[10px] leading-tight ${
                              done || active ? 'text-zinc-900 font-semibold' : 'text-zinc-400'
                            }`}
                          >
                            {stage.label}
                          </span>
                          <span className="text-[9px] text-zinc-500 mt-0.5 h-3">
                            {timeStr ?? (active ? 'Now' : '')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {avail && (
                  <div
                    className={`text-xs px-3 py-2 rounded-xl border flex items-center gap-2 ${
                      avail.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    {avail.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{avail.summary}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100">
                  <button type="button" onClick={() => downloadOrderSummary(order)} className="px-3 py-1.5 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700">
                    Download Summary
                  </button>
                  {order.items && order.items.length > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={checkingId === order.id}
                        onClick={() => handleCheckAvailability(order)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
                      >
                        {checkingId === order.id ? 'Checking…' : 'Check Availability'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onReorder(order.restaurant.id, order.restaurant.name, order.items!)
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#DC4C07] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reorder
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onAskGenie(order.id, order.restaurant.name)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3 text-[#EA580C]" /> Ask Genie
                  </button>
                  <button
                    type="button"
                    onClick={() => setHelpOrderId((prev) => (prev === order.id ? null : order.id))}
                    className="px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-[#C2410C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Headphones className="w-3 h-3" /> Contact Support
                  </button>

                  {cancellable &&
                    (confirmCancelId === order.id ? (
                      <div className="flex items-center gap-1 ml-auto">
                        <button
                          type="button"
                          onClick={async () => {
                            await onCancel(order.id);
                            setConfirmCancelId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Yes, Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-700 cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(order.id)}
                        className="ml-auto px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    ))}
                </div>

                {(order.events ?? []).filter((event) => event.message.startsWith('Customer Help Request:')).map((event, index) => (
                  <p key={`${event.created_at}-${index}`} className="text-xs text-zinc-600">
                    Support request submitted · {new Date(event.created_at).toLocaleString()}
                  </p>
                ))}
                {!cancellable && !isCancelled && !isDelivered && (
                  <p className="text-xs text-zinc-600">Cancellation is unavailable once delivery begins.</p>
                )}
                {helpSentId === order.id && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    ✓ Help request sent to Admin support.
                  </p>
                )}

                {helpOrderId === order.id && (
                  <form onSubmit={(e) => handleSendHelp(e, order.id)} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={helpText}
                      onChange={(e) => setHelpText(e.target.value)}
                      placeholder="Describe your issue for Admin..."
                      className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={sendingHelp || !helpText.trim()}
                      className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" /> {sendingHelp ? 'Sending…' : 'Send'}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
