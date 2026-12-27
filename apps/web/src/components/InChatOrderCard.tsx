'use client';

import React, { useEffect, useState } from 'react';
import { Check, Clock, ShieldCheck, XCircle } from 'lucide-react';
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
  order, onAskGenieStatus, onAskAdmin, onCancelOrder,
}: {
  order: OrderState;
  onAskGenieStatus: (orderId: string, restaurantName: string) => void;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpText, setHelpText] = useState('');
  const canCancel = !['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(order.status);
  async function cancel() {
    setBusy(true);
    setError('');
    try { await onCancelOrder(order.id); setConfirmCancel(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not cancel order'); }
    finally { setBusy(false); }
  }
  async function sendHelp() {
    if (!helpText.trim()) return;
    setBusy(true);
    setError('');
    try { await onAskAdmin(order.id, helpText.trim()); setHelpOpen(false); setHelpText(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not send request'); }
    finally { setBusy(false); }
  }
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

  return (
    <div className="mt-2.5 w-full max-w-2xl rounded-xl sm:rounded-2xl border border-emerald-200/80 bg-white p-3 sm:p-4 shadow-xs space-y-2.5 sm:space-y-3">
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


      <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3 text-sm">
        <button type="button" onClick={() => onAskGenieStatus(order.id, order.restaurant.name)} className="rounded-xl bg-zinc-100 px-3 py-2 font-medium">Ask about status</button>
        {canCancel && <button type="button" disabled={busy} onClick={() => setConfirmCancel(!confirmCancel)} className="rounded-xl bg-red-50 px-3 py-2 font-medium text-red-700">Cancel order</button>}
        <button type="button" onClick={() => setHelpOpen(!helpOpen)} className="rounded-xl bg-zinc-100 px-3 py-2 font-medium">Get help</button>
      </div>
      {confirmCancel && canCancel && <div className="space-y-2 rounded-xl bg-red-50 p-3 text-sm">
        <p>Cancel this order?</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => void cancel()} className="rounded-lg bg-red-700 px-3 py-2 text-white disabled:opacity-50">Confirm cancellation</button>
          <button type="button" disabled={busy} onClick={() => setConfirmCancel(false)} className="rounded-lg bg-white px-3 py-2">Keep order</button>
        </div>
      </div>}
      {helpOpen && <div className="space-y-2 text-sm">
        <label className="block" htmlFor={`help-${order.id}`}>What do you need help with?</label>
        <input id={`help-${order.id}`} value={helpText} onChange={(e) => setHelpText(e.target.value)} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
        <button type="button" disabled={busy || !helpText.trim()} onClick={() => void sendHelp()} className="rounded-lg bg-zinc-900 px-3 py-2 text-white disabled:opacity-50">Send request</button>
      </div>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
