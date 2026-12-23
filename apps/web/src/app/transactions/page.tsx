'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  CreditCard,
  Loader2,
  Plug,
  Receipt,
  RotateCcw,
  User,
} from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { AppNotification, OrderState, UserProfile } from '@/types/twiggy';
import { AuthScreen } from '@/components/AuthScreen';
import { Header } from '@/components/Header';
import { ProfileModal } from '@/components/ProfileModal';
import { McpConnectModal } from '@/components/McpConnectModal';

type SourceFilter = 'ALL' | 'MANUAL' | 'GENIE_AI' | 'MCP';

function SourceBadge({ source }: { source?: string }) {
  if (source === 'GENIE_AI') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-orange-50 text-[#C2410C] border border-orange-200">
        <Bot className="w-3 h-3" /> Genie AI
      </span>
    );
  }
  if (source === 'MCP') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-violet-50 text-violet-700 border border-violet-200">
        <Plug className="w-3 h-3" /> MCP Agent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
      <User className="w-3 h-3" /> Manual
    </span>
  );
}

export default function TransactionsPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderState[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<SourceFilter>('ALL');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [bannerError, setBannerError] = useState('');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_token');
    if (saved) setToken(saved);
    else setLoading(false);
  }, []);

  useEffect(() => {
    if (!token) return;
    localStorage.setItem('twiggy_token', token);
    setLoading(true);

    twiggyApi
      .getProfile(token)
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('twiggy_token');
        setToken('');
      });

    twiggyApi
      .getOrders(token)
      .then((d) => setOrders(d.orders))
      .catch((err) => setBannerError(err instanceof Error ? err.message : 'Unable to load transactions'))
      .finally(() => setLoading(false));
  }, [token]);

  if (!token) {
    return <AuthScreen onAuthenticated={setToken} />;
  }

  const filtered = orders.filter((o) => {
    if (filter === 'ALL') return true;
    return (o.source ?? 'MANUAL') === filter;
  });

  const totalPaid = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + o.total_amount, 0);
  const totalRefunded = orders
    .filter((o) => o.status === 'CANCELLED')
    .reduce((sum, o) => sum + o.total_amount, 0);

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#FAF9F7] text-[#18181B]">
      <Header
        profile={profile}
        activeView="transactions"
        activeOrdersCount={orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length}
        onChangeView={(view) => {
          if (view === 'chat') router.push('/');
          else if (view === 'explore') router.push('/?view=explore');
          else if (view === 'orders') router.push('/orders');
          else if (view === 'dispatch') router.push('/admin');
        }}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenMcp={() => setShowMcpModal(true)}
        onSignOut={() => {
          localStorage.removeItem('twiggy_token');
          setToken('');
          setProfile(null);
          router.push('/');
        }}
        notifications={notifications}
        onMarkAllRead={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
        onClearNotifications={() => setNotifications([])}
      />

      {bannerError && (
        <div role="alert" className="shrink-0 bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {bannerError}
          </span>
          <button type="button" onClick={() => setBannerError('')} className="font-semibold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-zinc-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#EA580C]" /> Transactions &amp; Order Ledger
              </h1>
              <p className="text-xs text-zinc-500 mt-0.5">
                Track every payment, refund, and whether each order was placed manually, via Genie AI, or through MCP.
              </p>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <p className="text-xs text-zinc-500">Net Spent</p>
              <p className="text-2xl font-bold text-zinc-900 mt-1 tabular-nums">₹{totalPaid}</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <p className="text-xs text-zinc-500">Total Transactions</p>
              <p className="text-2xl font-bold text-zinc-900 mt-1 tabular-nums">{orders.length}</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <p className="text-xs text-zinc-500">Refunded (Cancelled)</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">₹{totalRefunded}</p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All Sources' },
                { id: 'MANUAL', label: 'Manual Checkout' },
                { id: 'GENIE_AI', label: 'Genie AI' },
                { id: 'MCP', label: 'MCP Agent' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                  filter === f.id
                    ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                    : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Ledger */}
          {loading ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 flex items-center justify-center gap-2 text-sm text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#EA580C]" /> Loading transactions…
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              No transactions found for this filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((o) => {
                const refunded = o.status === 'CANCELLED' || o.payment_status === 'REFUNDED';
                return (
                  <div
                    key={o.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-900">
                          {o.transaction_id || `TXN-${o.id.slice(-8).toUpperCase()}`}
                        </span>
                        <SourceBadge source={o.source} />
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                          <CreditCard className="w-3 h-3" /> {o.payment_method || 'UPI'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-zinc-900">{o.restaurant.name}</p>
                      <p className="text-xs text-zinc-500">
                        Order <span className="font-mono">#{o.id.slice(-6)}</span> ·{' '}
                        {o.created_at ? new Date(o.created_at).toLocaleString() : 'Recent'}
                      </p>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-base font-bold text-zinc-900 tabular-nums">₹{o.total_amount}</p>
                      {refunded ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                          <RotateCcw className="w-3 h-3" /> Refunded
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" /> Paid
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <ProfileModal
        open={showProfileModal}
        token={token}
        profile={profile}
        onClose={() => setShowProfileModal(false)}
        onUpdated={setProfile}
      />
      <McpConnectModal open={showMcpModal} token={token} onClose={() => setShowMcpModal(false)} />
    </div>
  );
}
