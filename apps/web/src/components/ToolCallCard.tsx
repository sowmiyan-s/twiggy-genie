'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ShieldAlert, Wrench } from 'lucide-react';
import type { ToolCallTrace } from '@/types/twiggy';

function summarizeToolCall(tc: ToolCallTrace): string {
  const res = tc.result as Record<string, unknown> | null;
  if (tc.isError || res?.error) {
    return String(res?.error || `${tc.name} blocked`);
  }
  switch (tc.name) {
    case 'search_restaurants': {
      const count = Array.isArray(res?.restaurants) ? res.restaurants.length : 0;
      return `Found ${count} restaurant${count === 1 ? '' : 's'}`;
    }
    case 'get_menu': {
      const rest = (res?.restaurant as { name?: string })?.name;
      return rest ? `Loaded menu for ${rest}` : 'Loaded restaurant menu';
    }
    case 'add_to_cart':
      return `Updated cart (₹${res?.total ?? 0})`;
    case 'view_cart':
      return `Checked cart (₹${res?.total ?? 0})`;
    case 'preview_order':
      return `Preview ready · ₹${res?.total ?? 0}`;
    case 'place_order':
      return `Order placed (${res?.status ?? 'PLACED'})`;
    case 'track_order':
      return `Order status: ${res?.status ?? 'OK'}`;
    case 'cancel_order':
      return `Order cancelled`;
    default:
      return tc.name;
  }
}

export function ToolCallCard({ trace }: { trace: ToolCallTrace }) {
  const [open, setOpen] = useState(false);
  const summary = summarizeToolCall(trace);

  return (
    <div
      className={`rounded-xl border text-xs overflow-hidden transition ${
        trace.isError
          ? 'bg-red-950/25 border-red-500/40 text-red-200'
          : 'bg-[#181614] border-[#2E2925] text-stone-300'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2 flex items-center gap-2 text-left hover:bg-[#221F1C]/60 transition cursor-pointer"
      >
        <Wrench className="w-3.5 h-3.5 text-[#FF6B2C] shrink-0" />
        <span className="font-mono font-semibold text-stone-200">{trace.name}</span>
        <span className="text-stone-400 truncate flex-1">{summary}</span>
        <span className="text-[10px] text-stone-500 shrink-0">{trace.durationMs}ms</span>
        {trace.isError ? (
          <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-[#2E2925] bg-[#0F0E0D] p-3 space-y-2 font-mono text-[11px] text-stone-400 overflow-x-auto">
          <div>
            <span className="text-stone-500 uppercase text-[10px]">Input</span>
            <pre className="mt-0.5">{JSON.stringify(trace.args, null, 2)}</pre>
          </div>
          <div>
            <span className="text-stone-500 uppercase text-[10px]">Output</span>
            <pre className="mt-0.5">{JSON.stringify(trace.result, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
