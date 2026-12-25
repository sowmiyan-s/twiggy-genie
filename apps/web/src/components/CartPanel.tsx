'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import type { CartState } from '@/types/twiggy';
import { FALLBACK_FOOD_IMAGE_URL, getDishImageUrl } from '@/lib/dishImages';
import { PaymentGatewayModal, type PaymentMethod } from './PaymentGatewayModal';

type Preview = CartState & { confirmation_id: string; expires_at?: string };

interface CartPanelProps {
  cart: CartState | null;
  address?: string;
  onUpdateQty: (dishId: string, qty: number) => void;
  onClear: () => void;
  onPreviewViaGenie: () => void;
  onReview: () => Promise<Preview>;
  onDirectCheckout: (
    confirmationId: string,
    highValueConfirmed: boolean,
    payment?: { paymentMethod: PaymentMethod; transactionId: string },
  ) => Promise<void>;
}

export function CartPanel({
  cart,
  address,
  onUpdateQty,
  onClear,
  onPreviewViaGenie,
  onReview,
  onDirectCheckout,
}: CartPanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ack, setAck] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const cartKey = JSON.stringify([cart?.restaurant?.id, cart?.items, cart?.total, address]);

  useEffect(() => {
    setPreview(null);
    setAck(false);
    setError('');
    dialog.current?.close();
  }, [cartKey]);

  useEffect(() => {
    if (preview && !dialog.current?.open) dialog.current?.showModal();
  }, [preview]);

  useEffect(() => {
    if (!preview?.expires_at) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [preview?.expires_at]);

  const remaining = preview?.expires_at
    ? Math.max(0, Math.ceil((Date.parse(preview.expires_at) - now) / 1000))
    : null;

  async function review() {
    setBusy(true);
    setError('');
    try {
      setPreview(await onReview());
      setNow(Date.now());
      setAck(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review order');
    } finally {
      setBusy(false);
    }
  }

  function openPayment() {
    if (!preview || busy || remaining === 0 || (preview.requires_high_value_confirmation && !ack)) return;
    dialog.current?.close();
    setPaymentOpen(true);
  }

  async function completePayment(paymentMethod: PaymentMethod, transactionId: string) {
    if (!preview) return;
    setBusy(true);
    setError('');
    try {
      await onDirectCheckout(preview.confirmation_id, ack, { paymentMethod, transactionId });
      setPreview(null);
      setPaymentOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order. Review again to retry.');
      setPreview(null);
      setPaymentOpen(false);
      throw err;
    } finally {
      setBusy(false);
    }
  }

  const totalItems = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#0F766E]" />
          <h3 className="font-semibold text-base text-zinc-900">Cart</h3>
          {totalItems > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-sm font-semibold leading-none tabular-nums">
              {totalItems}
            </span>
          )}
        </div>
        {!!cart?.items.length && (
          <button
            type="button"
            onClick={onClear}
            className="text-sm text-zinc-500 hover:text-red-700 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> Clear
          </button>
        )}
      </div>

      <div className="p-4 space-y-4">
        {!cart?.items.length ? (
          <div className="py-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-zinc-900">Your cart is empty</p>
            <p className="text-sm text-zinc-500">Add a dish from chat or Explore.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 text-sm pb-3 border-b border-zinc-100">
              <span className="font-semibold text-zinc-900 truncate">{cart.restaurant?.name}</span>
              <span className="inline-flex items-center gap-1 text-zinc-600 shrink-0 tabular-nums">
                <Clock className="w-4 h-4 text-[#0F766E]" /> {cart.eta_minutes}m
              </span>
            </div>

            <div className="divide-y divide-zinc-100">
              {cart.items.map((item) => (
                <div
                  key={item.dish_id}
                  className="flex items-center justify-between text-sm gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={item.image_url || getDishImageUrl(item.name, item.dish_id)}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
                      }}
                      className="h-11 w-11 rounded-lg object-cover shrink-0 bg-zinc-100"
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 truncate">{item.name}</p>
                      <p className="text-sm text-zinc-500 font-mono tabular-nums">₹{item.unit_price}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 rounded-lg border border-zinc-200 p-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                      aria-label={`Decrease ${item.name}`}
                      className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)}
                      aria-label={`Increase ${item.name}`}
                      className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-zinc-200 pt-3 space-y-2 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">₹{cart.subtotal}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Delivery</span>
                <span className="text-[#0F766E] font-medium">Free</span>
              </div>
              <div className="flex justify-between text-base font-bold text-zinc-900 pt-2 border-t border-zinc-100">
                <span>Total</span>
                <span className="font-mono tabular-nums">₹{cart.total}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={review}
                className="w-full py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5D57] text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading…
                  </>
                ) : (
                  'Review & Pay'
                )}
              </button>
              <button
                type="button"
                onClick={onPreviewViaGenie}
                className="w-full py-2.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-sm font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles size={15} className="text-[#0F766E]" /> Ask Genie to review
              </button>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="order-review-title"
        onClose={() => {
          setPreview(null);
          setAck(false);
        }}
        className="m-auto w-[min(92vw,440px)] rounded-2xl bg-white p-6 shadow-xl text-zinc-900"
      >
        {preview && (
          <div className="space-y-4">
            <h2 id="order-review-title" className="text-xl font-bold">
              Review your order
            </h2>
            <p className="font-semibold text-base">{preview.restaurant?.name}</p>
            <div className="space-y-2 border-y border-zinc-200 py-3">
              {preview.items.map((item) => (
                <div key={item.dish_id} className="flex justify-between gap-3 text-sm">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-mono tabular-nums">₹{item.line_total}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span className="font-mono tabular-nums">₹{preview.total}</span>
              </div>
            </div>
            <div className="text-sm space-y-1">
              <p className="font-semibold">Deliver to</p>
              <p className="text-zinc-600">{address || 'No address provided'}</p>
            </div>
            <p className="text-sm text-zinc-600">
              Estimated delivery · {preview.eta_minutes} minutes
            </p>
            {remaining !== null && (
              <p role="status" className="text-sm text-zinc-600">
                {remaining
                  ? `Review expires in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
                  : 'This review has expired.'}
              </p>
            )}
            {(remaining === 0 || error) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void review()}
                className="rounded-lg bg-zinc-100 px-3 py-2 text-sm font-semibold cursor-pointer"
              >
                Refresh review
              </button>
            )}
            {preview.requires_high_value_confirmation && (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                  className="mt-1"
                />
                I confirm this order above ₹2,000.
              </label>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => dialog.current?.close()}
                className="flex-1 py-2.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-sm font-medium cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  remaining === 0 ||
                  (preview.requires_high_value_confirmation && !ack)
                }
                onClick={openPayment}
                className="flex-1 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5D57] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                Proceed to Pay
              </button>
            </div>
          </div>
        )}
      </dialog>
      <PaymentGatewayModal
        open={paymentOpen}
        restaurantName={preview?.restaurant?.name ?? cart?.restaurant?.name ?? 'Twiggy Kitchen'}
        totalAmount={preview?.total ?? cart?.total ?? 0}
        itemCount={preview?.items.length ?? cart?.items.length ?? 0}
        onClose={() => setPaymentOpen(false)}
        onConfirmPayment={completePayment}
      />
    </div>
  );
}
