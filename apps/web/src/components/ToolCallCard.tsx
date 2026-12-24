'use client';

import React from 'react';
import { CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react';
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

export function ToolCallCard({ trace }: { trace: ToolCallTrace }) {
  const summary = summarizeForCustomer(trace);

  return (
    <div
      className={`rounded-xl border text-xs px-3 py-1.5 flex items-center gap-2 ${
        trace.isError
          ? 'bg-red-50 border-red-200 text-red-900'
          : 'bg-white/90 border-zinc-200 text-zinc-700'
      }`}
    >
      <Sparkles className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
      <span className="font-medium truncate flex-1">{summary}</span>
      {trace.isError ? (
        <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
      )}
    </div>
  );
}
