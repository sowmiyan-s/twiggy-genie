'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import type { CartState } from '@/types/twiggy';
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
  cart, address, onUpdateQty, onClear, onPreviewViaGenie, onReview, onDirectCheckout,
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

  const remaining = preview?.expires_at ? Math.max(0, Math.ceil((Date.parse(preview.expires_at) - now) / 1000)) : null;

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

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2 text-sm text-zinc-900">
          <ShoppingBag className="w-4 h-4 text-orange-600" /> Live Cart
        </h3>
        {!!cart?.items.length && (
          <button type="button" onClick={onClear} className="text-xs text-zinc-600 flex items-center gap-1 p-2">
            <Trash2 className="w-4 h-4" /> Clear
          </button>
        )}
      </div>
      {!cart?.items.length ? (
        <p className="text-sm text-zinc-600 py-2">Your cart is empty. Ask Genie or browse menus to add dishes.</p>
      ) : (
        <>
          <div className="text-sm text-zinc-600 flex items-center justify-between gap-2">
            <span className="font-semibold text-zinc-900">{cart.restaurant?.name}</span>
            <span className="inline-flex items-center gap-1"><Clock className="w-4 h-4" /> {cart.eta_minutes} mins</span>
          </div>
          <div className="space-y-3 border-t border-zinc-200 pt-3">
            {cart.items.map((item) => (
              <div key={item.dish_id} className="flex items-center justify-between text-sm gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-zinc-900">{item.name}</p>
                  <p className="text-xs text-zinc-600">₹{item.unit_price} each</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)} aria-label={`Decrease ${item.name}`} className="p-2 rounded-lg bg-zinc-100"><Minus size={14} /></button>
                  <span className="w-5 text-center">{item.quantity}</span>
                  <button type="button" onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)} aria-label={`Increase ${item.name}`} className="p-2 rounded-lg bg-zinc-100"><Plus size={14} /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-zinc-200 pt-3 flex justify-between text-sm font-bold">
            <span>Total</span><span>₹{cart.total}</span>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onPreviewViaGenie} className="flex-1 py-3 rounded-xl bg-zinc-100 text-sm font-semibold flex items-center justify-center gap-1"><Sparkles size={15} /> Ask Genie</button>
            <button type="button" disabled={busy} onClick={review} className="flex-1 py-3 rounded-xl bg-orange-700 text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5">
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Loading…</> : 'Review Order'}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <dialog ref={dialog} aria-labelledby="order-review-title" onClose={() => { setPreview(null); setAck(false); }} className="m-auto w-[min(92vw,440px)] rounded-2xl bg-white p-6 shadow-xl text-zinc-900 backdrop:bg-black/40">
        {preview && (
          <div className="space-y-4">
            <h2 id="order-review-title" className="text-xl font-bold">Review your order</h2>
            <p className="font-semibold">{preview.restaurant?.name}</p>
            <div className="space-y-2 border-y border-zinc-200 py-3">
              {preview.items.map((item) => <div key={item.dish_id} className="flex justify-between gap-3 text-sm"><span>{item.quantity} × {item.name}</span><span>₹{item.line_total}</span></div>)}
              <div className="flex justify-between font-bold"><span>Total</span><span>₹{preview.total}</span></div>
            </div>
            <div className="text-sm space-y-1"><p className="font-semibold">Deliver to</p><p>{address || 'No address provided'}</p></div>
            <p className="text-sm">Estimated delivery · {preview.eta_minutes} minutes</p>
            {remaining !== null && <p role="status" className="text-xs text-zinc-600">
              {remaining ? 'Review expires in ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0') : 'This review has expired.'}
            </p>}
            {(remaining === 0 || error) && <button type="button" disabled={busy} onClick={() => void review()}
              className="rounded-lg bg-zinc-100 px-3 py-2 text-sm font-semibold">Refresh review</button>}
            {preview.requires_high_value_confirmation && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I confirm this order above ₹2,000.</label>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className="flex-1 py-3 rounded-xl bg-zinc-100">Back</button>
              <button type="button" disabled={busy || remaining === 0 || (preview.requires_high_value_confirmation && !ack)} onClick={openPayment} className="flex-1 py-3 rounded-xl bg-orange-700 text-white font-semibold disabled:opacity-50 cursor-pointer">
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
