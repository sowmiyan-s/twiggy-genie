'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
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
  const [confirmClear, setConfirmClear] = useState(false);
  const [ack, setAck] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const cartKey = JSON.stringify([cart?.restaurant?.id, cart?.items, cart?.total, address]);

  useEffect(() => {
    setPreview(null);
    setConfirmClear(false);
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
    <div className="rounded-2xl border border-zinc-200/90 bg-white shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-7 w-7 rounded-lg bg-[#FFF1F2] text-[#FF2E43] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-3.5 h-3.5" />
          </span>
          <h3 className="font-bold text-sm text-zinc-900 tracking-tight">Your Cart</h3>
          {totalItems > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-white text-[11px] font-semibold leading-none tabular-nums">
              {totalItems}
            </span>
          )}
        </div>
        {!!cart?.items.length &&
          (confirmClear ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  onClear();
                }}
                className="text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 px-2 py-1 rounded-md cursor-pointer"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-[11px] font-medium text-zinc-600 hover:text-zinc-900 px-1.5 py-1 rounded-md cursor-pointer"
              >
                Keep
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-xs font-medium text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          ))}
      </div>

      <div className="p-4 space-y-4">
        {!cart?.items.length ? (
          <div className="py-8 text-center space-y-2.5">
            <div className="mx-auto h-11 w-11 rounded-2xl bg-[#FFF1F2] text-[#FF2E43] flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-zinc-900">Your cart is empty</p>
              <p className="text-xs text-zinc-500">Add a dish from chat or Explore to get started.</p>
            </div>
          </div>
        ) : (
          <>
            {/* Restaurant & ETA Summary */}
            <div className="rounded-xl bg-zinc-50/90 border border-zinc-200/70 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Store className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span className="font-bold text-sm text-zinc-900 truncate">
                    {cart.restaurant?.name}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-zinc-200 text-[11px] font-semibold text-zinc-700 shrink-0 tabular-nums">
                  <Clock className="w-3 h-3 text-[#FF2E43]" /> {cart.eta_minutes}m
                </span>
              </div>
              {address && (
                <p className="text-[11px] text-zinc-500 flex items-center gap-1.5 truncate">
                  <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                  <span className="truncate">{address}</span>
                </p>
              )}
            </div>

            {/* Cart Items */}
            <div className="divide-y divide-zinc-100">
              {cart.items.map((item) => {
                const isNonVeg = item.veg_type === 'nonveg';
                const isEgg = item.veg_type === 'egg';
                return (
                  <div
                    key={item.dish_id}
                    className="flex items-center justify-between text-sm gap-2.5 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={item.image_url || getDishImageUrl(item.name, item.dish_id)}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
                        }}
                        className="h-12 w-12 rounded-xl object-cover shrink-0 bg-zinc-100 border border-zinc-200/70"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {item.veg_type && (
                            <span
                              title={item.veg_type}
                              className={`h-3 w-3 rounded-[3px] border flex items-center justify-center shrink-0 ${
                                isNonVeg
                                  ? 'border-red-600'
                                  : isEgg
                                    ? 'border-amber-600'
                                    : 'border-emerald-600'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isNonVeg
                                    ? 'bg-red-600'
                                    : isEgg
                                      ? 'bg-amber-600'
                                      : 'bg-emerald-600'
                                }`}
                              />
                            </span>
                          )}
                          <p className="font-semibold text-xs sm:text-sm text-zinc-900 truncate">
                            {item.name}
                          </p>
                        </div>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          ₹{item.unit_price}
                          {item.quantity > 1 && (
                            <span className="text-zinc-700 font-semibold">
                              {' '}
                              · ₹{item.line_total}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center shrink-0 rounded-xl border border-zinc-200 bg-zinc-50/70 p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                        aria-label={`Decrease ${item.name}`}
                        className="p-1.5 rounded-lg hover:bg-white text-zinc-700 cursor-pointer"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="w-6 text-center text-xs font-bold text-zinc-900 tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)}
                        aria-label={`Increase ${item.name}`}
                        className="p-1.5 rounded-lg hover:bg-white text-[#FF2E43] cursor-pointer"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bill Breakdown */}
            <div className="rounded-xl bg-zinc-50/90 border border-zinc-200/70 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Item Total</span>
                <span className="font-medium text-zinc-800 tabular-nums">₹{cart.subtotal}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Delivery Fee</span>
                <span className="text-emerald-600 font-semibold">Free</span>
              </div>
              <div className="flex justify-between items-center text-sm font-extrabold text-zinc-900 pt-2 border-t border-dashed border-zinc-200">
                <span>To Pay</span>
                <span className="text-base tabular-nums">₹{cart.total}</span>
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col gap-2 pt-0.5">
              <button
                type="button"
                disabled={busy}
                onClick={review}
                className="w-full py-2.5 px-4 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm shadow-[#FF2E43]/20 transition cursor-pointer"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Preparing review…
                  </>
                ) : (
                  <>
                    <span>Review &amp; Pay · ₹{cart.total}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onPreviewViaGenie}
                className="w-full py-2 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles size={14} className="text-[#FF2E43]" /> Ask Genie to review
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
                className="flex-1 py-2.5 rounded-lg bg-[#FF2E43] hover:bg-[#E11D33] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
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
