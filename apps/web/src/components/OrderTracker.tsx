'use client';

import React from 'react';
import { Check, Clock, Truck, XCircle } from 'lucide-react';
import type { OrderState } from '@/types/twiggy';

const STAGES = [
  { key: 'PLACED', label: 'Order Placed' },
  { key: 'ACCEPTED', label: 'Restaurant Accepted' },
  { key: 'PREPARING', label: 'Preparing Food' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
] as const;

export function OrderTracker({
  orders,
  onCancel,
}: {
  orders: OrderState[];
  onCancel: (orderId: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#2E2925] bg-[#181614] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2 text-sm">
          <Truck className="w-4 h-4 text-emerald-400" /> Live Order Tracker
        </h3>
        <span className="text-[11px] text-stone-500">SSE Live</span>
      </div>

      {orders.length === 0 ? (
        <p className="text-xs text-stone-500">No active orders yet. Ask Genie to order!</p>
      ) : (
        <div className="space-y-4">
          {orders.slice(0, 3).map((order) => {
            const isCancelled = order.status === 'CANCELLED';
            const stageIdx = STAGES.findIndex((s) => s.key === order.status);
            const cancellable = !['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(
              order.status,
            );

            return (
              <div
                key={order.id}
                className="rounded-xl border border-[#2E2925] bg-[#0F0E0D]/80 p-3.5 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-stone-100">{order.restaurant.name}</p>
                    <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                      <span>₹{order.total_amount}</span>
                      <span>·</span>
                      <Clock className="w-3 h-3" />
                      <span>ETA {order.eta_minutes} mins</span>
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                      isCancelled
                        ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                        : order.status === 'DELIVERED'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-[#FF6B2C]/15 text-[#FF8A54] border border-[#FF6B2C]/30'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                {isCancelled ? (
                  <div className="flex items-center gap-1.5 text-red-300 text-[11px]">
                    <XCircle className="w-3.5 h-3.5" /> Order was cancelled
                  </div>
                ) : (
                  <div className="space-y-2 pl-1">
                    {STAGES.map((stage, idx) => {
                      const done = idx < stageIdx || order.status === 'DELIVERED';
                      const active = idx === stageIdx && order.status !== 'DELIVERED';
                      return (
                        <div key={stage.key} className="flex items-center gap-2.5">
                          <span
                            className={`h-4 w-4 rounded-full flex items-center justify-center shrink-0 border ${
                              done
                                ? 'bg-emerald-500 border-emerald-500 text-black'
                                : active
                                  ? 'border-[#FF6B2C] bg-[#FF6B2C]/20 animate-pulse'
                                  : 'border-stone-700 bg-transparent'
                            }`}
                          >
                            {done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            {active && <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B2C]" />}
                          </span>
                          <span
                            className={`text-[11px] ${
                              done || active ? 'text-stone-200 font-medium' : 'text-stone-500'
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {cancellable && (
                  <button
                    type="button"
                    onClick={() => onCancel(order.id)}
                    className="w-full py-1.5 rounded-lg border border-red-500/30 text-red-300 hover:bg-red-500/10 text-[11px] font-medium transition cursor-pointer"
                  >
                    Cancel Order
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
