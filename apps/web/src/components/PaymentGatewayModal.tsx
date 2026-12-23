'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';

export type PaymentMethod = 'UPI' | 'CARD' | 'NETBANKING' | 'COD';

const METHODS: Array<{
  id: PaymentMethod;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'UPI', label: 'UPI (GPay / PhonePe)', subtitle: 'genie@okaxis · Instant', icon: Smartphone },
  { id: 'CARD', label: 'Credit / Debit Card', subtitle: 'Visa •••• 4242', icon: CreditCard },
  { id: 'NETBANKING', label: 'NetBanking', subtitle: 'HDFC / ICICI / SBI', icon: Landmark },
  { id: 'COD', label: 'Cash on Delivery', subtitle: 'Pay at doorstep', icon: Banknote },
];

interface PaymentGatewayModalProps {
  open: boolean;
  restaurantName: string;
  totalAmount: number;
  itemCount: number;
  onClose: () => void;
  onConfirmPayment: (paymentMethod: PaymentMethod, transactionId: string) => Promise<void>;
}

export function PaymentGatewayModal({
  open,
  restaurantName,
  totalAmount,
  itemCount,
  onClose,
  onConfirmPayment,
}: PaymentGatewayModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [stage, setStage] = useState<'select' | 'processing' | 'success'>('select');
  const [txnId, setTxnId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStage('select');
      setError('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handlePay() {
    if (stage !== 'select') return;
    setError('');
    setStage('processing');
    const generatedTxn = `TXN-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now().toString(36).slice(-4).toUpperCase()}`;
    setTxnId(generatedTxn);

    try {
      await new Promise((r) => setTimeout(r, 650));
      await onConfirmPayment(method, generatedTxn);
      setStage('success');
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err) {
      setStage('select');
      setError(err instanceof Error ? err.message : 'Payment authorization failed');
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pg-title"
      onClose={() => {
        if (stage !== 'processing') onClose();
      }}
      className="m-auto w-[min(92vw,440px)] rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl text-zinc-900"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h2 id="pg-title" className="text-base font-bold text-zinc-900">
              Twiggy Pay Gateway
            </h2>
            <p className="text-[11px] text-zinc-500">256-bit simulated checkout</p>
          </div>
        </div>
        {stage === 'select' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment gateway"
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Order Summary Strip */}
      <div className="rounded-2xl bg-[#FAF9F6] border border-zinc-200 p-3.5 mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-zinc-900 truncate">{restaurantName}</p>
          <p className="text-[11px] text-zinc-500">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] text-zinc-500">Amount Payable</p>
          <p className="text-lg font-bold text-zinc-900 tabular-nums">₹{totalAmount}</p>
        </div>
      </div>

      {stage === 'select' && (
        <div className="space-y-4">
          <div className="space-y-2" role="radiogroup" aria-label="Payment method">
            {METHODS.map((m) => {
              const Icon = m.icon;
              const selected = method === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMethod(m.id)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition cursor-pointer ${
                    selected
                      ? 'border-[#EA580C] bg-orange-50/70'
                      : 'border-zinc-200 bg-white hover:bg-zinc-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                        selected ? 'bg-[#EA580C] text-white' : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-zinc-900">{m.label}</p>
                      <p className="text-[11px] text-zinc-500">{m.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                      selected ? 'border-[#EA580C]' : 'border-zinc-300'
                    }`}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-[#EA580C]" />}
                  </span>
                </button>
              );
            })}
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handlePay}
            className="btn-sheen w-full py-3 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] text-white text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{method === 'COD' ? `Confirm COD · ₹${totalAmount}` : `Pay ₹${totalAmount}`}</span>
          </button>
        </div>
      )}

      {stage === 'processing' && (
        <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#EA580C] animate-spin" />
          <div>
            <p className="text-sm font-semibold text-zinc-900">Authorizing {method} Payment…</p>
            <p className="text-xs text-zinc-500 mt-0.5">Reference {txnId}</p>
          </div>
        </div>
      )}

      {stage === 'success' && (
        <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-600" />
          <div>
            <p className="text-sm font-bold text-zinc-900">Payment Successful</p>
            <p className="text-xs text-zinc-500 mt-0.5 font-mono">{txnId}</p>
          </div>
        </div>
      )}
    </dialog>
  );
}
