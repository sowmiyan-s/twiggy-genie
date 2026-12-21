'use client';

import React, { useState } from 'react';
import { Check, Clock, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import type { CartState } from '@/types/twiggy';

interface CartPanelProps {
  cart: CartState | null;
  onUpdateQty: (dishId: string, qty: number) => void;
  onClear: () => void;
  onPreviewViaGenie: () => void;
  onDirectCheckout: (highValueConfirmed: boolean) => Promise<void>;
}

export function CartPanel({
  cart,
  onUpdateQty,
  onClear,
  onPreviewViaGenie,
  onDirectCheckout,
}: CartPanelProps) {
  const [confirming, setConfirming] = useState(false);
  const [highValueAck, setHighValueAck] = useState(false);
  const [placing, setPlacing] = useState(false);

  async function handleCheckout() {
    if (!cart) return;
    if (!confirming) {
      setConfirming(true);
      setHighValueAck(false);
      return;
    }
    if (cart.requires_high_value_confirmation && !highValueAck) return;
    setPlacing(true);
    try {
      await onDirectCheckout(highValueAck);
      setConfirming(false);
      setHighValueAck(false);
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2 text-sm text-zinc-900">
          <ShoppingBag className="w-4 h-4 text-[#EA580C]" /> Live Cart
        </h3>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              onClear();
            }}
            className="text-xs text-zinc-500 hover:text-red-700 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {!cart || cart.items.length === 0 ? (
        <p className="text-xs text-zinc-500 py-2">
          Your cart is empty. Ask Genie or browse menus to add dishes.
        </p>
      ) : (
        <>
          <div className="text-xs text-zinc-600 flex items-center justify-between">
            <span className="font-semibold text-zinc-900">{cart.restaurant?.name}</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <Clock className="w-3.5 h-3.5" /> {cart.eta_minutes} mins
            </span>
          </div>

          <div className="space-y-2.5 border-t border-[#E5E2DC] pt-2.5">
            {cart.items.map((item) => (
              <div key={item.dish_id} className="flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-zinc-900 truncate">{item.name}</p>
                  <p className="text-zinc-500">₹{item.unit_price} each</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                    className="p-1 rounded-lg bg-[#F3F2EE] hover:bg-[#E5E2DC] text-zinc-800 cursor-pointer"
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-5 text-center font-semibold text-zinc-900">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)}
                    className="p-1 rounded-lg bg-[#F3F2EE] hover:bg-[#E5E2DC] text-zinc-800 cursor-pointer"
                    aria-label={`Increase ${item.name}`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <span className="w-14 text-right font-semibold text-zinc-900">
                    ₹{item.line_total}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {cart.requires_high_value_confirmation && (
            <div className="text-xs p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1.5">
              <p className="font-medium">
                High-value order (&gt; ₹2,000): explicit re-confirmation required.
              </p>
              {confirming && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={highValueAck}
                    onChange={(e) => setHighValueAck(e.target.checked)}
                  />
                  <span>I confirm placing this ₹{cart.total} order</span>
                </label>
              )}
            </div>
          )}

          <div className="border-t border-[#E5E2DC] pt-2.5 flex justify-between text-sm font-bold text-zinc-900">
            <span>Total</span>
            <span>₹{cart.total}</span>
          </div>

          <div className="flex gap-2">
            {confirming ? (
              <button
                type="button"
                disabled={placing}
                onClick={() => {
                  setConfirming(false);
                  setHighValueAck(false);
                }}
                className="px-3 py-2 rounded-xl bg-[#F3F2EE] hover:bg-[#E5E2DC] text-zinc-700 font-semibold text-xs transition cursor-pointer"
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={onPreviewViaGenie}
                className="flex-1 py-2 rounded-xl bg-[#F3F2EE] hover:bg-[#E5E2DC] text-zinc-800 font-semibold text-xs flex items-center justify-center gap-1 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" /> Ask Genie
              </button>
            )}
            <button
              type="button"
              disabled={placing || (confirming && cart.requires_high_value_confirmation && !highValueAck)}
              onClick={handleCheckout}
              className="flex-1 py-2 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-1 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {placing ? 'Placing…' : confirming ? 'Confirm Order' : 'Place Order'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
