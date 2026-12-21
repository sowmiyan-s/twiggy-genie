'use client';

import React, { useEffect, useState } from 'react';
import { Check, Clock, Headphones, MessageSquare, Send, ShieldCheck, XCircle } from 'lucide-react';
import type { OrderState } from '@/types/twiggy';

const STAGES = [
  { key: 'PLACED', label: 'Order Placed' },
  { key: 'ACCEPTED', label: 'Restaurant Accepted' },
  { key: 'PREPARING', label: 'Preparing Food' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
] as const;

export function formatOrderEtaCountdown(order: OrderState, nowMs: number): string {
  if (order.status === 'DELIVERED') return 'Delivered';
  if (order.status === 'CANCELLED') return 'Order cancelled';
  if (!order.created_at) return `Est. ${order.eta_minutes} mins`;

  const targetMs = new Date(order.created_at).getTime() + order.eta_minutes * 60 * 1000;
  const remainingSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const expectedTime = new Date(targetMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (remainingSec === 0) return `Arriving any moment · Est. ${expectedTime}`;
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `Arriving in ${mins}m ${String(secs).padStart(2, '0')}s · By ${expectedTime}`;
}

export function InChatOrderCard({
  order,
  onAskGenieStatus,
  onAskAdmin,
}: {
  order: OrderState;
  onAskGenieStatus: (orderId: string, restaurantName: string) => void;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpText, setHelpText] = useState('');
  const [sendingHelp, setSendingHelp] = useState(false);
  const [helpSent, setHelpSent] = useState(false);

  const isTerminal = order.status === 'DELIVERED' || order.status === 'CANCELLED';

  useEffect(() => {
    if (isTerminal) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isTerminal]);

  const stageIdx = STAGES.findIndex((s) => s.key === order.status);
  const eventTimeByStatus = new Map<string, string>();
  for (const ev of order.events ?? []) {
    if (!eventTimeByStatus.has(ev.status)) {
      eventTimeByStatus.set(
        ev.status,
        new Date(ev.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      );
    }
  }

  async function submitHelp(e: React.FormEvent) {
    e.preventDefault();
    if (!helpText.trim()) return;
    setSendingHelp(true);
    try {
      await onAskAdmin(order.id, helpText.trim());
      setHelpText('');
      setHelpOpen(false);
      setHelpSent(true);
      setTimeout(() => setHelpSent(false), 4000);
    } finally {
      setSendingHelp(false);
    }
  }

  return (
    <div className="mt-2.5 w-full max-w-2xl rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-zinc-900">{order.restaurant.name}</span>
            <span className="text-[11px] text-zinc-400 font-mono">#{order.id.slice(-6)}</span>
          </div>
          <p className="text-xs text-zinc-600 mt-0.5">
            {order.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')} ·{' '}
            <span className="font-semibold text-zinc-900">₹{order.total_amount}</span>
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            order.status === 'CANCELLED'
              ? 'bg-red-50 text-red-700 border-red-200'
              : order.status === 'DELIVERED'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          {order.status === 'CANCELLED' ? (
            <XCircle className="w-3.5 h-3.5" />
          ) : order.status === 'DELIVERED' ? (
            <ShieldCheck className="w-3.5 h-3.5" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
          )}
          {order.status === 'DELIVERED'
            ? 'Delivered'
            : order.status === 'CANCELLED'
              ? 'Cancelled'
              : 'Live Updates'}
        </span>
      </div>

      {/* Live ETA Bar */}
      <div
        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
          order.status === 'CANCELLED'
            ? 'bg-red-50/70 text-red-800'
            : 'bg-emerald-50/70 text-emerald-900'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {formatOrderEtaCountdown(order, nowMs)}
        </span>
        <span className="text-[11px] font-mono uppercase">{order.status.replace(/_/g, ' ')}</span>
      </div>

      {/* Green Ticking Vertical Timeline */}
      {order.status !== 'CANCELLED' && (
        <div className="space-y-2 pl-1">
          {STAGES.map((stage, idx) => {
            const done = idx < stageIdx || order.status === 'DELIVERED';
            const active = idx === stageIdx && order.status !== 'DELIVERED';
            const timeStr = eventTimeByStatus.get(stage.key);
            return (
              <div key={stage.key} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 border transition ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : active
                          ? 'bg-emerald-50 border-emerald-600 ring-4 ring-emerald-100'
                          : 'bg-zinc-50 border-zinc-300'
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
                    className={
                      done || active ? 'text-zinc-900 font-semibold' : 'text-zinc-400'
                    }
                  >
                    {stage.label}
                  </span>
                </div>
                <span className="text-[11px] text-zinc-500 font-mono">
                  {timeStr ?? (active ? 'In progress' : '')}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Support / Status Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAskGenieStatus(order.id, order.restaurant.name)}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
          >
            <MessageSquare className="w-3 h-3 text-[#EA580C]" /> Ask Genie Status
          </button>
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-[#C2410C] text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
          >
            <Headphones className="w-3 h-3" /> Get Help / Ask Admin
          </button>
        </div>
        {helpSent && (
          <span className="text-[11px] text-emerald-700 font-semibold">
            ✓ Help request sent to Admin
          </span>
        )}
      </div>

      {helpOpen && (
        <form onSubmit={submitHelp} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={helpText}
            onChange={(e) => setHelpText(e.target.value)}
            placeholder="Describe your issue for Admin (e.g. delay, missing item)..."
            className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#EA580C]"
            required
          />
          <button
            type="submit"
            disabled={sendingHelp || !helpText.trim()}
            className="px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-3 h-3" /> {sendingHelp ? 'Sending…' : 'Send'}
          </button>
        </form>
      )}
    </div>
  );
}
