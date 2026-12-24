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
  { id: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)', subtitle: 'Instant · Zero fee', icon: Smartphone },
  { id: 'CARD', label: 'Credit / Debit Card', subtitle: 'Visa · Mastercard · RuPay', icon: CreditCard },
  { id: 'NETBANKING', label: 'NetBanking', subtitle: 'HDFC · ICICI · SBI · Axis', icon: Landmark },
  { id: 'COD', label: 'Cash on Delivery', subtitle: 'Pay at your doorstep', icon: Banknote },
];

const UPI_APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM'];
const BANKS = ['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank'];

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
  const [upiApp, setUpiApp] = useState('GPay');
  const [upiId, setUpiId] = useState('sowmiyan@okaxis');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [stage, setStage] = useState<'select' | 'processing' | 'success'>('select');
  const [txnId, setTxnId] = useState('');
  const [error, setError] = useState('');
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStage('select');
      setError('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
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
      await new Promise((r) => setTimeout(r, 700));
      await onConfirmPayment(method, generatedTxn);
      setStage('success');
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        onClose();
      }, 750);
    } catch (err) {
      setStage('select');
      setError(err instanceof Error ? err.message : 'Payment could not be completed');
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pg-title"
      onClose={() => {
        if (stage !== 'processing') onClose();
      }}
      className="m-auto w-[min(92vw,440px)] rounded-3xl border border-emerald-200 bg-white p-0 overflow-hidden shadow-2xl text-zinc-900 backdrop:bg-black/45"
    >
      {/* Realistic Green Gateway Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 px-6 py-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="pg-title" className="text-base font-bold tracking-tight">
                  Twiggy Pay
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/30 border border-emerald-300/30 text-[10px] font-semibold text-emerald-50">
                  Verified
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90 truncate max-w-[230px]">
                {restaurantName} · {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-emerald-100/80">Total</p>
              <p className="text-lg font-bold tabular-nums">₹{totalAmount}</p>
            </div>
            {stage === 'select' && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment gateway"
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {stage === 'select' && (
          <div className="space-y-4">
            <div className="space-y-2" role="radiogroup" aria-label="Payment method">
              {METHODS.map((m) => {
                const Icon = m.icon;
                const selected = method === m.id;
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl border transition ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50/60 shadow-2xs'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setMethod(m.id)}
                      className="w-full flex items-center justify-between p-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                            selected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-zinc-100 text-zinc-600'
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
                          selected ? 'border-emerald-600' : 'border-zinc-300'
                        }`}
                      >
                        {selected && <span className="h-2 w-2 rounded-full bg-emerald-600" />}
                      </span>
                    </button>

                    {selected && m.id === 'UPI' && (
                      <div className="px-3 pb-3 pt-1 space-y-2 border-t border-emerald-100">
                        <div className="flex flex-wrap gap-1.5">
                          {UPI_APPS.map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                                upiApp === app
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-emerald-300'
                              }`}
                            >
                              {app}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="Enter UPI ID (e.g. name@okaxis)"
                          className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                    )}

                    {selected && m.id === 'CARD' && (
                      <div className="px-3 pb-3 pt-2 border-t border-emerald-100 grid grid-cols-3 gap-2 text-xs">
                        <div className="col-span-3 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-zinc-800 font-medium flex items-center justify-between">
                          <span>•••• •••• •••• 4242</span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">VISA</span>
                        </div>
                        <div className="col-span-2 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-zinc-600">
                          Exp: 09/29
                        </div>
                        <div className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-zinc-600">
                          CVV: •••
                        </div>
                      </div>
                    )}

                    {selected && m.id === 'NETBANKING' && (
                      <div className="px-3 pb-3 pt-2 border-t border-emerald-100 flex flex-wrap gap-1.5">
                        {BANKS.map((bank) => (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => setSelectedBank(bank)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                              selectedBank === bank
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:border-emerald-300'
                            }`}
                          >
                            {bank}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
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
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm transition"
            >
              <Lock className="w-4 h-4" />
              <span>{method === 'COD' ? `Confirm Cash on Delivery · ₹${totalAmount}` : `Pay ₹${totalAmount} Securely`}</span>
            </button>

            <p className="text-[11px] text-center text-zinc-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Protected &amp; Verified Payment · Instant Confirmation
            </p>
          </div>
        )}

        {stage === 'processing' && (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900">
                Confirming {method === 'COD' ? 'Cash on Delivery' : `${method} Payment`}…
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">Please wait a moment</p>
            </div>
          </div>
        )}

        {stage === 'success' && (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-900">Payment Confirmed</p>
              <p className="text-xs text-zinc-500 mt-0.5">Reference {txnId}</p>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
