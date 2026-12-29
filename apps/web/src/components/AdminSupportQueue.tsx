'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { twiggyApi } from '@/lib/api';
import type { SupportTicket } from '@/types/twiggy';

export function AdminSupportQueue({
  token,
  refreshKey,
  currentAdminId,
}: {
  token: string;
  refreshKey: number;
  currentAdminId?: string;
}) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [adminId, setAdminId] = useState(currentAdminId ?? '');
  const [filter, setFilter] = useState<'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('OPEN');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (currentAdminId) {
      setAdminId(currentAdminId);
      return;
    }
    twiggyApi
      .getProfile(token)
      .then((profile) => setAdminId(profile.id))
      .catch(() => {});
  }, [token, currentAdminId]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await twiggyApi.getSupportTickets(token);
        setTickets(data.tickets);
        setError('');
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : 'Could not load support queue');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void load(refreshKey > 0);
  }, [load, refreshKey]);

  async function update(id: string, action: 'claim' | 'resolve' | 'reopen') {
    setBusy(true);
    try { await twiggyApi.updateSupportTicket(token, id, action); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update ticket'); }
    finally { setBusy(false); }
  }
  const visible = tickets.filter((t) => t.status === filter);
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3">
      <h2 className="font-bold text-zinc-900">Customer support queue</h2>
      <div className="flex flex-wrap gap-2">
        {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
            className={`rounded-xl px-3 py-2 text-xs font-semibold ${filter === s ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700'}`}>
            {s.replace('_', ' ')} ({tickets.filter((t) => t.status === s).length})
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {loading && !tickets.length ? <p role="status" className="text-sm">Loading tickets...</p>
        : !visible.length ? <p className="text-sm text-zinc-600">No tickets in this view.</p>
        : visible.map((t) => (
          <article key={t.id} className="rounded-xl border border-zinc-200 p-3 space-y-2 text-sm">
            <p className="font-semibold">{t.customer} · {t.restaurant}</p>
            <p>{t.message}</p>
            <p className="text-xs text-zinc-600">Order {t.orderId} · {new Date(t.createdAt).toLocaleString()}</p>
            {t.assignedTo && <p className="text-xs text-zinc-600">{t.assignedTo === adminId ? 'Assigned to you' : 'Assigned to another admin'}</p>}
            <div className="flex flex-wrap gap-2">
              {t.status === 'OPEN' && <button disabled={busy} onClick={() => void update(t.id, 'claim')} className="rounded-lg bg-[#FF2E43] px-3 py-2 text-white">Claim</button>}
              {t.status !== 'RESOLVED' && (!t.assignedTo || t.assignedTo === adminId) && <button disabled={busy} onClick={() => void update(t.id, 'resolve')} className="rounded-lg bg-zinc-900 px-3 py-2 text-white">Resolve</button>}
              {t.status === 'RESOLVED' && <button disabled={busy} onClick={() => void update(t.id, 'reopen')} className="rounded-lg bg-zinc-100 px-3 py-2">Reopen</button>}
            </div>
          </article>
        ))}
    </section>
  );
}
