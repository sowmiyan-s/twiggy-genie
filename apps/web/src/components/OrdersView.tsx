'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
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
  { key: 'PLACED', label: 'Placed' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'OUT_FOR_DELIVERY', label: 'On the way' },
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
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
          [order.id]: { ok: false, summary: `${order.restaurant.name} is currently closed.` },
        }));
        return;
      }
      const dishMap = new Map(menu.dishes.map((d) => [d.id, d]));
      const items = order.items ?? [];
      const blocked = items.filter((it) => {
        const d = dishMap.get(it.dish_id);
        return !d || d.compatible_with_profile === false;
      });
      setAvailabilityMap((prev) => ({
        ...prev,
        [order.id]:
          blocked.length > 0
            ? {
                ok: false,
                summary: `Open, but ${blocked.map((b) => b.name).join(', ')} is incompatible with your profile.`,
              }
            : {
                ok: true,
                summary: `Available now · ETA ${menu.restaurant.eta_minutes} min · Ready to reorder.`,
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
    <div className="flex flex-col h-full bg-[#FAF9F7] p-4 sm:p-6 overflow-y-auto">
      <div className="max-w-3xl w-full mx-auto space-y-4">
        {/* Clean minimal header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-[#EA580C]" /> Orders
          </h2>
          <select
            aria-label="Sort orders"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOrder)}
            className="px-3 py-1.5 rounded-full text-xs border border-zinc-200 bg-white text-zinc-700 cursor-pointer"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="active">Active first</option>
          </select>
        </div>

        {/* Simple filter pills */}
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
                filter === tab
                  ? 'bg-zinc-900 text-white border-zinc-900 font-medium'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
              }`}
            >
              {tab === 'ALL'
                ? `All (${orders.length})`
                : tab === 'ACTIVE'
                  ? 'Active'
                  : tab === 'DELIVERED'
                    ? 'Delivered'
                    : 'Cancelled'}
            </button>
          ))}
        </div>

        {sorted.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
            No orders here yet.
          </div>
        ) : (
          <div className="space-y-3">
            {sorted.map((order) => {
              const isCancelled = order.status === 'CANCELLED';
              const isDelivered = order.status === 'DELIVERED';
              const cancellable = !['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(order.status);
              const stageIdx = Math.max(0, STAGES.findIndex((s) => s.key === order.status));
              const progressPct = isDelivered
                ? 100
                : Math.round(((stageIdx + 1) / STAGES.length) * 100);
              const isExpanded = expandedId === order.id;
              const avail = availabilityMap[order.id];

              return (
                <article
                  key={order.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3"
                >
                  {/* Row 1: Restaurant + Status + Total */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-zinc-900 truncate flex items-center gap-2">
                        <span className="truncate">{order.restaurant.name}</span>
                        <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
                          {order.source === 'GENIE_AI'
                            ? 'Genie AI'
                            : order.source === 'MCP'
                              ? 'MCP Agent'
                              : 'Manual'}
                        </span>
                      </h3>
                      <p className="text-xs text-zinc-500 mt-0.5 truncate">
                        {order.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ') || 'Order items'}
                        {order.transaction_id ? ` · ${order.transaction_id}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm text-zinc-900 tabular-nums">
                        ₹{order.total_amount}
                      </p>
                      <span
                        className={`inline-block mt-0.5 text-[11px] font-medium ${
                          isCancelled
                            ? 'text-red-600'
                            : isDelivered
                              ? 'text-emerald-700'
                              : 'text-[#EA580C]'
                        }`}
                      >
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Row 2: Simple single-line progress bar */}
                  {isCancelled ? (
                    <p className="text-xs text-red-600 inline-flex items-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5" /> Cancelled
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-zinc-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className={`w-3.5 h-3.5 ${isDelivered ? 'text-emerald-600' : 'text-[#EA580C]'}`} />
                          {formatOrderEtaCountdown(order, nowMs)}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {order.created_at
                            ? new Date(order.created_at).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isDelivered ? 'bg-emerald-600' : 'bg-[#EA580C]'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Row 3: Simple actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {order.items && order.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onReorder(order.restaurant.id, order.restaurant.name, order.items!)
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#DC4C07] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reorder
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : order.id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-600 hover:bg-zinc-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      Details
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>

                    {cancellable &&
                      (confirmCancelId === order.id ? (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={async () => {
                              await onCancel(order.id);
                              setConfirmCancelId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                          >
                            Confirm cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-600 cursor-pointer"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="ml-auto px-2.5 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      ))}
                  </div>

                  {/* Collapsible secondary details */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-zinc-100 space-y-2.5 text-xs">
                      <p className="text-zinc-500 font-mono">Order ID: {order.id}</p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onAskGenie(order.id, order.restaurant.name)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3 text-[#EA580C]" /> Ask Genie
                        </button>
                        <button
                          type="button"
                          onClick={() => setHelpOrderId((prev) => (prev === order.id ? null : order.id))}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Headphones className="w-3 h-3" /> Support
                        </button>
                        {order.items && order.items.length > 0 && (
                          <button
                            type="button"
                            disabled={checkingId === order.id}
                            onClick={() => handleCheckAvailability(order)}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                          >
                            {checkingId === order.id ? 'Checking…' : 'Check Availability'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => downloadOrderSummary(order)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                        >
                          Download Summary
                        </button>
                      </div>

                      {avail && (
                        <div
                          className={`px-3 py-2 rounded-lg border flex items-center gap-2 ${
                            avail.ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {avail.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                          <span>{avail.summary}</span>
                        </div>
                      )}

                      {helpSentId === order.id && (
                        <p className="text-emerald-700 font-medium">Help request sent to support.</p>
                      )}

                      {helpOrderId === order.id && (
                        <form onSubmit={(e) => handleSendHelp(e, order.id)} className="flex gap-2">
                          <input
                            type="text"
                            value={helpText}
                            onChange={(e) => setHelpText(e.target.value)}
                            placeholder="Describe your issue..."
                            className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:border-[#EA580C]"
                            required
                          />
                          <button
                            type="submit"
                            disabled={sendingHelp || !helpText.trim()}
                            className="px-3 py-1.5 rounded-lg bg-[#EA580C] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Send
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
