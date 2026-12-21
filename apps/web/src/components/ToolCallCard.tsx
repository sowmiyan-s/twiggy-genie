'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ShieldAlert, Sparkles } from 'lucide-react';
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
      return `Added to cart · Total ₹${res?.total ?? 0}`;
    case 'view_cart':
      return `Reviewed cart · Total ₹${res?.total ?? 0}`;
    case 'preview_order':
      return `Prepared order summary · ₹${res?.total ?? 0}`;
    case 'place_order':
      return `Order confirmed (${res?.status ?? 'PLACED'})`;
    case 'track_order':
      return `Checked order status: ${res?.status ?? 'OK'}`;
    case 'cancel_order':
      return 'Cancelled order';
    default:
      return tc.name;
  }
}

export function ToolCallCard({ trace }: { trace: ToolCallTrace }) {
  const [open, setOpen] = useState(false);
  const summary = summarizeForCustomer(trace);

  return (
    <div
      className={`rounded-xl border text-xs overflow-hidden transition ${
        trace.isError
          ? 'bg-red-50 border-red-200 text-red-900'
          : 'bg-white/90 border-zinc-200 text-zinc-700'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full px-3 py-1.5 flex items-center gap-2 text-left hover:bg-zinc-50 transition cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
        <span className="text-zinc-700 font-medium truncate flex-1">{summary}</span>
        {trace.isError ? (
          <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-zinc-200 bg-zinc-50 p-3 space-y-2 font-mono text-[11px] text-zinc-700 overflow-x-auto">
          <div className="flex items-center justify-between text-[10px] text-zinc-500">
            <span>Tool: {trace.name}</span>
            <span>{trace.durationMs}ms</span>
          </div>
          <div>
            <span className="text-zinc-500 uppercase text-[10px] font-semibold">Input</span>
            <pre className="mt-0.5">{JSON.stringify(trace.args, null, 2)}</pre>
          </div>
          <div>
            <span className="text-zinc-500 uppercase text-[10px] font-semibold">Output</span>
            <pre className="mt-0.5">{JSON.stringify(trace.result, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
