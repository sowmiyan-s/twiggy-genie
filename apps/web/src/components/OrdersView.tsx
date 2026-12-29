'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Headphones,
  MessageSquare,
  Package,
  Plug,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import { FALLBACK_FOOD_IMAGE_URL, getDishImageUrl } from '@/lib/dishImages';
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

function OrderSourceBadge({ source }: { source?: string }) {
  if (source === 'MCP') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-violet-50 text-violet-700 border border-violet-200">
        <Plug className="w-3 h-3" /> Ordered via MCP
      </span>
    );
  }
  if (source === 'GENIE_AI') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FFF1F2] text-[#B91C28] border border-red-200">
        <Bot className="w-3 h-3" /> Ordered via Genie
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
      <User className="w-3 h-3" /> Ordered Manually
    </span>
  );
}

function downloadOrderSummary(order: OrderState) {
  const lines = [
    'Twiggy Genie — Order Receipt',
    `Order ID: ${order.id}`,
    `Restaurant: ${order.restaurant.name}`,
    ...(order.created_at ? [`Placed: ${new Date(order.created_at).toLocaleString()}`] : []),
    `Ordered: ${order.source === 'MCP' ? 'Via MCP' : order.source === 'GENIE_AI' ? 'Via Genie' : 'Manually'}`,
    `Status: ${order.status.replace(/_/g, ' ')}`,
    ...(order.payment_method
      ? [
          `Payment: ${order.payment_method}${order.payment_status ? ` (${order.payment_status})` : ''}`,
        ]
      : []),
    ...(order.transaction_id ? [`Transaction ID: ${order.transaction_id}`] : []),
    '',
    'Items:',
    ...(order.items ?? []).map((item) => `  ${item.quantity} × ${item.name} — ₹${item.line_total}`),
    '',
    `Total Paid: ₹${order.total_amount}`,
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
  loading = false,
  error = '',
  onRetry,
  onCancel,
  onReorder,
  onAskGenie,
  onAskAdmin,
}: {
  token: string;
  orders: OrderState[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onCancel: (orderId: string) => Promise<void>;
  onReorder: (restaurantId: string, restaurantName: string, items: CartItem[]) => Promise<void>;
  onAskGenie: (orderId: string, restaurantName: string) => void;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
}) {
  const [sortBy, setSortBy] = useState<SortOrder>('newest');
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const hasAutoExpandedRef = useRef(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [receiptDownloadedId, setReceiptDownloadedId] = useState<string | null>(null);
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

  useEffect(() => {
    if (hasAutoExpandedRef.current || orders.length === 0) return;
    hasAutoExpandedRef.current = true;
    const newestActive = [...orders]
      .filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status))
      .sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return timeB - timeA;
      })[0];
    if (newestActive) setExpandedId(newestActive.id);
  }, [orders]);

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
                summary: `Open, but ${blocked.map((b) => b.name).join(', ')} does not match your dietary preferences.`,
              }
            : {
                ok: true,
                summary: `Available now · Est. ${menu.restaurant.eta_minutes} min · Ready to reorder.`,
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

  const counts = orders.reduce(
    (acc, o) => {
      if (o.status === 'DELIVERED') acc.DELIVERED += 1;
      else if (o.status === 'CANCELLED') acc.CANCELLED += 1;
      else acc.ACTIVE += 1;
      return acc;
    },
    { ALL: orders.length, ACTIVE: 0, DELIVERED: 0, CANCELLED: 0 },
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = orders.filter((o) => {
    if (filter === 'ACTIVE' && ['DELIVERED', 'CANCELLED'].includes(o.status)) return false;
    if (filter === 'DELIVERED' && o.status !== 'DELIVERED') return false;
    if (filter === 'CANCELLED' && o.status !== 'CANCELLED') return false;
    if (!normalizedQuery) return true;
    const matchesRestaurant = o.restaurant.name.toLowerCase().includes(normalizedQuery);
    const matchesDish = (o.items ?? []).some((item) =>
      item.name.toLowerCase().includes(normalizedQuery),
    );
    return matchesRestaurant || matchesDish;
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
    <div className="flex flex-col h-full bg-[var(--bg-app,#F8F7F4)] p-3 pb-24 sm:p-8 lg:pb-8 overflow-y-auto">
      <div className="max-w-4xl w-full mx-auto space-y-4 sm:space-y-6">
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary,#18181B)] flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-2xl bg-red-100 text-[var(--accent-primary,#FF2E43)] flex items-center justify-center">
                <Package className="w-5 h-5" />
              </span>
              Your Orders
            </h2>
            <p className="text-sm text-[var(--text-secondary,#52525B)] mt-1">
              Tap any order card to expand live delivery status, items, and quick actions.
            </p>
          </div>
          {orders.length === 0 && (
            <select
              aria-label="Sort orders"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOrder)}
              className="pl-4 pr-8 py-2 rounded-full text-xs font-medium border border-zinc-200 bg-white text-zinc-700 cursor-pointer shadow-2xs"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="active">Active first</option>
            </select>
          )}
        </div>

        {/* Filter Pills, Search & Sort */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'] as const).map((tab) => {
              const label =
                tab === 'ALL'
                  ? 'All'
                  : tab === 'ACTIVE'
                    ? 'Active'
                    : tab === 'DELIVERED'
                      ? 'Delivered'
                      : 'Cancelled';
              const count = counts[tab];
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-4 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                    filter === tab
                      ? 'bg-zinc-900 text-white border-zinc-900 font-semibold shadow-2xs'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900 hover:border-zinc-300'
                  }`}
                >
                  {label}
                  {tab === 'ALL' || count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {orders.length > 0 && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Search orders"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search restaurant or dish..."
                  className="w-full pl-9 pr-8 py-1.5 rounded-full text-xs border border-zinc-200 bg-white text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 shadow-2xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <select
                aria-label="Sort orders"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOrder)}
                className="pl-3.5 pr-7 py-1.5 rounded-full text-xs font-medium border border-zinc-200 bg-white text-zinc-700 cursor-pointer shadow-2xs shrink-0"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="active">Active first</option>
              </select>
            </div>
          )}
        </div>

        {loading && orders.length === 0 ? (
          <div className="space-y-3 sm:space-y-4" aria-label="Loading orders">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl sm:rounded-3xl border border-zinc-200/80 bg-white p-3.5 sm:p-6 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                  <div className="h-12 w-12 sm:h-20 sm:w-20 rounded-xl sm:rounded-2xl shrink-0 skeleton-shimmer" />
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="h-4 w-40 max-w-full rounded skeleton-shimmer" />
                    <div className="h-3 w-56 max-w-full rounded skeleton-shimmer" />
                    <div className="h-3 w-28 rounded skeleton-shimmer" />
                  </div>
                </div>
                <div className="h-7 w-20 rounded-full shrink-0 skeleton-shimmer" />
              </div>
            ))}
          </div>
        ) : error && orders.length === 0 ? (
          <div className="rounded-3xl border border-red-200 bg-white p-8 sm:p-12 text-center space-y-4 shadow-2xs">
            <div className="mx-auto h-11 w-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-900">Unable to load your orders</p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">{error}</p>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            )}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl border border-zinc-200 bg-white p-10 sm:p-14 text-center space-y-4 shadow-2xs">
            <p className="text-sm font-medium text-zinc-600">
              {filter === 'ACTIVE'
                ? 'No active orders right now.'
                : filter === 'DELIVERED'
                  ? 'No delivered orders yet.'
                  : filter === 'CANCELLED'
                    ? 'No cancelled orders.'
                    : 'No orders here yet.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {filter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setFilter('ALL')}
                  className="px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition cursor-pointer"
                >
                  Show all orders
                </button>
              )}
              <Link
                href="/?view=explore"
                className="px-4 py-2 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] text-white text-xs font-semibold transition"
              >
                Explore Menu
              </Link>
              <Link
                href="/"
                className="px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition"
              >
                Ask Genie
              </Link>
            </div>
          </div>
        ) : sorted.length === 0 ? (
          <div className="rounded-3xl border border-zinc-200 bg-white p-10 sm:p-12 text-center space-y-3 shadow-2xs">
            <p className="text-sm font-medium text-zinc-700">
              {normalizedQuery
                ? `No orders matching "${searchQuery.trim()}".`
                : filter === 'ACTIVE'
                  ? 'No active orders right now.'
                  : filter === 'DELIVERED'
                    ? 'No delivered orders yet.'
                    : 'No cancelled orders.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('ALL');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition cursor-pointer"
            >
              Show all orders
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {sorted.map((order) => {
              const isCancelled = order.status === 'CANCELLED';
              const isDelivered = order.status === 'DELIVERED';
              const isPastOrder = isCancelled || isDelivered;
              const cancellable = !['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(order.status);
              const stageIdx = Math.max(0, STAGES.findIndex((s) => s.key === order.status));
              const progressPct = isDelivered
                ? 100
                : Math.round(((stageIdx + 1) / STAGES.length) * 100);
              const isExpanded = expandedId === order.id;
              const avail = availabilityMap[order.id];
              const items = order.items ?? [];
              const leadItem = items[0];
              const itemSummary =
                items.length === 0
                  ? 'Order details'
                  : items.length === 1
                    ? `${leadItem.quantity} × ${leadItem.name}`
                    : `${leadItem.name} + ${items.length - 1} more item${items.length > 2 ? 's' : ''}`;

              return (
                <article
                  key={order.id}
                  className={`rounded-2xl sm:rounded-3xl border bg-white transition-all duration-200 overflow-hidden ${
                    isExpanded
                      ? 'border-[var(--accent-primary,#FF2E43)]/40 shadow-lg'
                      : 'border-zinc-200/90 shadow-xs hover:border-zinc-300 hover:shadow-md'
                  }`}
                >
                  {/* Big Clean Summary Header (Click to Expand Status) */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : order.id)}
                    className="w-full text-left p-3.5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0 w-full">
                      <div className="relative h-12 w-12 sm:h-20 sm:w-20 rounded-xl sm:rounded-2xl overflow-hidden bg-zinc-100 shrink-0 border border-zinc-200/70">
                        <img
                          src={
                            leadItem?.image_url ||
                            (leadItem ? getDishImageUrl(leadItem.name, leadItem.dish_id) : FALLBACK_FOOD_IMAGE_URL)
                          }
                          alt={leadItem?.name ?? order.restaurant.name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
                          }}
                          className="h-full w-full object-cover"
                        />
                        {items.length > 1 && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-zinc-950/80 text-white text-[10px] font-bold">
                            +{items.length - 1}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-base sm:text-lg text-zinc-900 truncate">
                            {order.restaurant.name}
                          </h3>
                          <OrderSourceBadge source={order.source} />
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-600 truncate">{itemSummary}</p>
                        <p className="text-[11px] text-zinc-400">
                          {order.created_at
                            ? new Date(order.created_at).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                          {order.payment_method ? ` · Paid via ${order.payment_method}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 shrink-0 w-full sm:w-auto pl-[3.75rem] sm:pl-0">
                      <div className="text-right space-y-1.5">
                        <p className="font-extrabold text-base sm:text-xl text-zinc-900 tabular-nums">
                          ₹{order.total_amount}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            isCancelled
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : isDelivered
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-[#FFF1F2] text-[var(--accent-primary,#FF2E43)] border border-red-200'
                          }`}
                        >
                          {!isCancelled && !isDelivered && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary,#FF2E43)] animate-pulse" />
                          )}
                          {order.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div
                        className={`h-9 w-9 rounded-full border flex items-center justify-center transition ${
                          isExpanded
                            ? 'bg-zinc-900 border-zinc-900 text-white'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                        }`}
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </div>
                  </button>

                  {!isExpanded && !isPastOrder && (
                    <div className="px-3.5 sm:px-6 pb-3 -mt-1 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-zinc-600">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Clock className="w-3.5 h-3.5 text-[var(--accent-primary,#FF2E43)]" />
                          {formatOrderEtaCountdown(order, nowMs)}
                        </span>
                        <span className="text-zinc-400">
                          Stage {stageIdx + 1}/{STAGES.length}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary,#FF2E43)] transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {!isExpanded && isDelivered && items.length > 0 && (
                    <div className="px-3.5 sm:px-6 pb-3 -mt-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-400">
                        {items.length} item{items.length > 1 ? 's' : ''} delivered
                      </span>
                      <button
                        type="button"
                        disabled={reorderingId === order.id}
                        onClick={async () => {
                          setReorderingId(order.id);
                          try {
                            await onReorder(order.restaurant.id, order.restaurant.name, items);
                          } finally {
                            setReorderingId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FFF1F2] hover:bg-red-100 disabled:opacity-60 text-[var(--accent-primary,#FF2E43)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <RotateCcw
                          className={`w-3 h-3 ${reorderingId === order.id ? 'animate-spin' : ''}`}
                        />
                        {reorderingId === order.id ? 'Adding…' : 'Reorder'}
                      </button>
                    </div>
                  )}

                  {/* Expanded Status, Items & Actions */}
                  {isExpanded && (
                    <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-zinc-100 bg-[#FCFBF9] space-y-5">
                      {(order.payment_method || order.payment_status || order.transaction_id) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
                          {order.payment_method && (
                            <span>
                              Method: <strong className="text-zinc-700">{order.payment_method}</strong>
                            </span>
                          )}
                          {order.payment_status && (
                            <span>
                              Payment: <strong className="text-zinc-700">{order.payment_status}</strong>
                            </span>
                          )}
                          {order.transaction_id && (
                            <span className="font-mono text-[10px] text-zinc-400">
                              Txn: {order.transaction_id}
                            </span>
                          )}
                        </div>
                      )}
                      {/* Live Status & 5-Stage Stepper */}
                      {isCancelled ? (
                        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-center gap-2 font-medium">
                          <XCircle className="w-4 h-4 shrink-0" />
                          This order was cancelled.
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white border border-zinc-200/80 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800">
                              <Clock
                                className={`w-4 h-4 ${
                                  isDelivered ? 'text-emerald-600' : 'text-[var(--accent-primary,#FF2E43)]'
                                }`}
                              />
                              {formatOrderEtaCountdown(order, nowMs)}
                            </span>
                            <span className="text-[11px] font-medium text-zinc-500">
                              Stage {stageIdx + 1} of {STAGES.length}
                            </span>
                          </div>

                          <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isDelivered ? 'bg-emerald-600' : 'bg-[var(--accent-primary,#FF2E43)]'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-5 gap-1 pt-1">
                            {STAGES.map((stage, idx) => {
                              const reached = idx <= stageIdx;
                              return (
                                <div key={stage.key} className="text-center">
                                  <div
                                    className={`mx-auto h-2 w-2 rounded-full mb-1 ${
                                      reached
                                        ? isDelivered
                                          ? 'bg-emerald-600'
                                          : 'bg-[var(--accent-primary,#FF2E43)]'
                                        : 'bg-zinc-200'
                                    }`}
                                  />
                                  <span
                                    className={`block text-[10px] sm:text-[11px] truncate ${
                                      reached ? 'font-semibold text-zinc-900' : 'text-zinc-400'
                                    }`}
                                  >
                                    {stage.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Items Breakdown */}
                      {items.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {items.map((item) => (
                            <div
                              key={`${order.id}-${item.dish_id}`}
                              className="flex items-center gap-3 rounded-2xl border border-zinc-200/70 bg-white p-2.5"
                            >
                              <img
                                src={item.image_url || getDishImageUrl(item.name, item.dish_id)}
                                alt={item.name}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
                                }}
                                className="h-12 w-12 rounded-xl object-cover shrink-0 bg-zinc-200"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-zinc-900 truncate">{item.name}</p>
                                <p className="text-[11px] text-zinc-500 tabular-nums">
                                  {item.quantity} × ₹{item.unit_price}
                                </p>
                              </div>
                              <span className="text-xs font-bold text-zinc-900 tabular-nums shrink-0 pr-1">
                                ₹{item.line_total}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Order Events Timeline */}
                      {order.events && order.events.length > 0 && (
                        <div className="rounded-2xl bg-white border border-zinc-200/80 p-3.5 sm:p-4 space-y-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Order Updates
                          </p>
                          <ul className="space-y-2">
                            {order.events.map((ev, idx) => (
                              <li
                                key={`${order.id}-ev-${idx}`}
                                className="flex items-start justify-between gap-3 text-xs"
                              >
                                <span className="text-zinc-700 leading-relaxed">{ev.message}</span>
                                <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">
                                  {new Date(ev.created_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {items.length > 0 && (
                          <button
                            type="button"
                            disabled={reorderingId === order.id}
                            onClick={async () => {
                              setReorderingId(order.id);
                              try {
                                await onReorder(order.restaurant.id, order.restaurant.name, items);
                              } finally {
                                setReorderingId(null);
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-[var(--accent-primary,#FF2E43)] hover:bg-[var(--accent-hover,#E11D33)] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition shadow-xs"
                          >
                            <RotateCcw
                              className={`w-3.5 h-3.5 ${
                                reorderingId === order.id ? 'animate-spin' : ''
                              }`}
                            />
                            {reorderingId === order.id ? 'Adding…' : 'Reorder'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onAskGenie(order.id, order.restaurant.name)}
                          className="px-3.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-primary,#FF2E43)]" /> Ask Genie
                        </button>
                        {!isPastOrder && (
                          <button
                            type="button"
                            onClick={() => setHelpOrderId((prev) => (prev === order.id ? null : order.id))}
                            className="px-3.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Headphones className="w-3.5 h-3.5" /> Help
                          </button>
                        )}
                        {items.length > 0 && (
                          <button
                            type="button"
                            disabled={checkingId === order.id}
                            onClick={() => handleCheckAvailability(order)}
                            className="px-3.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 cursor-pointer"
                          >
                            {checkingId === order.id ? 'Checking…' : 'Check Availability'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            downloadOrderSummary(order);
                            setReceiptDownloadedId(order.id);
                            setTimeout(() => {
                              setReceiptDownloadedId((prev) => (prev === order.id ? null : prev));
                            }, 3000);
                          }}
                          className="px-3.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {receiptDownloadedId === order.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" /> Downloaded
                            </>
                          ) : (
                            'Receipt'
                          )}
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
                                className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-600 cursor-pointer"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(order.id)}
                              className="ml-auto px-3.5 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              Cancel Order
                            </button>
                          ))}
                      </div>

                      {avail && (
                        <div
                          className={`px-4 py-2.5 rounded-2xl border text-xs flex items-center gap-2 ${
                            avail.ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {avail.ok ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                          <span>{avail.summary}</span>
                        </div>
                      )}

                      {helpSentId === order.id && (
                        <p className="text-xs text-emerald-700 font-medium">Help request sent to support.</p>
                      )}

                      {!isPastOrder && helpOrderId === order.id && (
                        <form onSubmit={(e) => handleSendHelp(e, order.id)} className="flex gap-2">
                          <input
                            type="text"
                            value={helpText}
                            onChange={(e) => setHelpText(e.target.value)}
                            placeholder="Describe your issue..."
                            className="flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs focus:outline-none focus:border-[var(--accent-primary,#FF2E43)]"
                            required
                          />
                          <button
                            type="submit"
                            disabled={sendingHelp || !helpText.trim()}
                            className="px-4 py-2 rounded-xl bg-[var(--accent-primary,#FF2E43)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" /> Send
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
