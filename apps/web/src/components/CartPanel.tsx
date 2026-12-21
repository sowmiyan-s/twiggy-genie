'use client';

import React from 'react';
import { Clock, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import type { CartState } from '@/types/twiggy';

interface CartPanelProps {
  cart: CartState | null;
  onUpdateQty: (dishId: string, qty: number) => void;
  onClear: () => void;
  onPreviewViaGenie: () => void;
}

export function CartPanel({ cart, onUpdateQty, onClear, onPreviewViaGenie }: CartPanelProps) {
  return (
    <div className="rounded-2xl border border-[#2E2925] bg-[#181614] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2 text-sm">
          <ShoppingBag className="w-4 h-4 text-[#FF6B2C]" /> Live Cart
        </h3>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-stone-400 hover:text-red-400 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {!cart || cart.items.length === 0 ? (
        <p className="text-xs text-stone-500 py-2">
          Your cart is empty. Ask Genie or browse menus to add dishes.
        </p>
      ) : (
        <>
          <div className="text-xs text-stone-400 flex items-center justify-between">
            <span className="font-medium text-stone-200">{cart.restaurant?.name}</span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Clock className="w-3.5 h-3.5" /> {cart.eta_minutes} mins
            </span>
          </div>

          <div className="space-y-2.5 border-t border-[#2E2925] pt-2.5">
            {cart.items.map((item) => (
              <div key={item.dish_id} className="flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-stone-200 truncate">{item.name}</p>
                  <p className="text-stone-500">₹{item.unit_price} each</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                    className="p-1 rounded-lg bg-[#221F1C] hover:bg-[#2E2925] cursor-pointer"
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-5 text-center font-medium">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)}
                    className="p-1 rounded-lg bg-[#221F1C] hover:bg-[#2E2925] cursor-pointer"
                    aria-label={`Increase ${item.name}`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <span className="w-14 text-right font-semibold">₹{item.line_total}</span>
                </div>
              </div>
            ))}
          </div>

          {cart.requires_high_value_confirmation && (
            <div className="text-xs p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
              High-value order (&gt; ₹2,000): explicit re-confirmation required before checkout.
            </div>
          )}

          <div className="border-t border-[#2E2925] pt-2.5 flex justify-between text-sm font-bold">
            <span>Total</span>
            <span>₹{cart.total}</span>
          </div>

          <button
            type="button"
            onClick={onPreviewViaGenie}
            className="w-full py-2.5 rounded-xl bg-[#FF6B2C] hover:bg-[#ff7d45] text-black font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Preview &amp; Confirm with Genie
          </button>
        </>
      )}
    </div>
  );
}
