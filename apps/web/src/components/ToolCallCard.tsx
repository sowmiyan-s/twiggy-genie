'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Clock, ShieldAlert, Wrench } from 'lucide-react';
import type { ToolCallTrace } from '@/types/twiggy';

function summarizeForCustomer(tc: ToolCallTrace): string {
  const res = tc.result as Record<string, unknown> | null;
  if (tc.isError || res?.error) {
    return String(res?.error || 'Could not complete action');
  }
  switch (tc.name) {
    case 'search_restaurants': {
      const count = Array.isArray(res?.restaurants) ? res.restaurants.length : 0;
      return `Checked ${count} kitchen${count === 1 ? '' : 's'} matching your preferences`;
    }
    case 'get_menu': {
      const rest = (res?.restaurant as { name?: string })?.name;
      return rest ? `Browsed menu for ${rest}` : 'Loaded restaurant menu';
    }
    case 'add_to_cart':
    case 'update_cart_item':
      return `Updated cart · Total ₹${res?.total ?? 0}`;
    case 'view_cart':
      return `Reviewed cart · Total ₹${res?.total ?? 0}`;
    case 'preview_order':
      return `Prepared order summary · ₹${res?.total ?? 0}`;
    case 'place_order':
      return `Order confirmed (${res?.status ?? 'PLACED'})`;
    case 'list_orders': {
      const count = Array.isArray(res?.orders) ? res.orders.length : 0;
      return `Checked your ${count} recent order${count === 1 ? '' : 's'}`;
    }
    case 'track_order':
      return `Checked live order status: ${String(res?.status ?? 'OK').replace(/_/g, ' ')}`;
    case 'cancel_order':
      return 'Cancelled order';
    case 'update_account':
      return 'Updated your delivery & food preferences';
    case 'get_account':
      return 'Checked your preferences';
    case 'clear_cart':
      return 'Cleared your cart';
    case 'order_insights':
      return 'Checked your order history';
    default:
      return 'Completed request';
  }
}

function safeJson(val: unknown): string {
  try {
    return JSON.stringify(val ?? {}, null, 2);
  } catch {
    return String(val);
  }
}

export function ToolCallCard({ trace }: { trace: ToolCallTrace }) {
  const [expanded, setExpanded] = useState(false);
  const summary = summarizeForCustomer(trace);

  return (
    <div
      className={`rounded-xl border text-xs overflow-hidden transition ${
        trace.isError
          ? 'bg-red-50/90 border-red-200 text-red-900'
          : 'bg-white border-zinc-200 text-zinc-700'
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-3 py-2 flex items-center gap-2 text-left hover:bg-zinc-50/80 cursor-pointer transition"
      >
        <Wrench className="w-3.5 h-3.5 text-[#FF2E43] shrink-0" />
        <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 shrink-0">
          {trace.name}
        </span>
        <span className="font-medium truncate flex-1">{summary}</span>
        {typeof trace.durationMs === 'number' && (
          <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-mono text-zinc-400 shrink-0">
            <Clock className="w-2.5 h-2.5" />
            {trace.durationMs}ms
          </span>
        )}
        {trace.isError ? (
          <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <div className="border-t border-zinc-200/80 bg-zinc-950 text-zinc-100 p-3 space-y-2.5">
          <div>
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-400 font-semibold mb-1">
              <span>Input (args)</span>
              {typeof trace.durationMs === 'number' && (
                <span className="font-mono">{trace.durationMs} ms</span>
              )}
            </div>
            <pre className="max-h-36 overflow-auto rounded-lg bg-zinc-900/90 p-2 font-mono text-[11px] text-emerald-300 leading-relaxed">
              {safeJson(trace.args)}
            </pre>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold mb-1">
              Output (result)
            </div>
            <pre className="max-h-48 overflow-auto rounded-lg bg-zinc-900/90 p-2 font-mono text-[11px] text-zinc-200 leading-relaxed">
              {safeJson(trace.result)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
