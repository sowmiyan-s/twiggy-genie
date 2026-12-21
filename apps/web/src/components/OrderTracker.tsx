'use client';

import React, { useState } from 'react';
import { Check, Clock, RotateCcw, Truck, XCircle } from 'lucide-react';
import type { CartItem, OrderState } from '@/types/twiggy';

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
  onReorder,
}: {
  orders: OrderState[];
  onCancel: (orderId: string) => Promise<void> | void;
  onReorder: (restaurantId: string, restaurantName: string, items: CartItem[]) => Promise<void>;
}) {
  const [showAll, setShowAll] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const visibleOrders = showAll ? orders : orders.slice(0, 3);

  return (
    <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2 text-sm text-zinc-900">
          <Truck className="w-4 h-4 text-emerald-700" /> Live Order Tracker
        </h3>
        <span className="text-[11px] text-emerald-700 font-medium">Live Updates</span>
      </div>

      {orders.length === 0 ? (
        <p className="text-xs text-zinc-500">No active orders yet.</p>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => {
            const isCancelled = order.status === 'CANCELLED';
            const stageIdx = STAGES.findIndex((s) => s.key === order.status);
            const cancellable = !['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(
              order.status,
            );

            return (
              <div
                key={order.id}
                className="rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-3.5 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-zinc-900">{order.restaurant.name}</p>
                    <p className="text-[11px] text-zinc-600 flex items-center gap-1 mt-0.5">
                      <span>₹{order.total_amount}</span>
                      <span>·</span>
                      <Clock className="w-3 h-3" />
                      <span>ETA {order.eta_minutes} mins</span>
                      {order.created_at && (
                        <>
                          <span>·</span>
                          <span>
                            {new Date(order.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                      isCancelled
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : order.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-orange-50 text-[#C2410C] border border-orange-200'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                {order.items && order.items.length > 0 && (
                  <p className="text-[11px] text-zinc-600">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                )}

                {isCancelled ? (
                  <div className="flex items-center gap-1.5 text-red-700 text-[11px]">
                    <XCircle className="w-3.5 h-3.5" /> Order cancelled
                  </div>
                ) : (
                  <div className="space-y-1.5 pl-1">
                    {STAGES.map((stage, idx) => {
                      const done = idx < stageIdx || order.status === 'DELIVERED';
                      const active = idx === stageIdx && order.status !== 'DELIVERED';
                      return (
                        <div key={stage.key} className="flex items-center gap-2.5">
                          <span
                            className={`h-4 w-4 rounded-full flex items-center justify-center shrink-0 border ${
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : active
                                  ? 'border-[#EA580C] bg-orange-100 animate-pulse'
                                  : 'border-zinc-300 bg-white'
                            }`}
                          >
                            {done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            {active && <span className="h-1.5 w-1.5 rounded-full bg-[#EA580C]" />}
                          </span>
                          <span
                            className={`text-[11px] ${
                              done || active ? 'text-zinc-900 font-medium' : 'text-zinc-500'
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  {cancellable &&
                    (confirmCancelId === order.id ? (
                      <div className="flex-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onCancel(order.id);
                            setConfirmCancelId(null);
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 text-[11px] font-semibold transition cursor-pointer"
                        >
                          Yes, Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 text-[11px] font-medium cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(order.id)}
                        className="flex-1 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 text-[11px] font-semibold transition cursor-pointer"
                      >
                        Cancel
                      </button>
                    ))}
                  {order.items && order.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onReorder(order.restaurant.id, order.restaurant.name, order.items!)
                      }
                      className="flex-1 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reorder
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {orders.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="w-full text-center text-xs font-medium text-[#EA580C] hover:underline cursor-pointer"
            >
              {showAll ? 'Show recent 3' : `Show all ${orders.length} orders`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
