'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert, Truck } from 'lucide-react';
import { API_URL, twiggyApi } from '@/lib/api';
import type { UserProfile } from '@/types/twiggy';
import { AdminDispatchPanel } from '@/components/AdminDispatchPanel';

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_token');
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) return;
    twiggyApi
      .getProfile(token)
      .then(setProfile)
      .catch(() => {
        setProfile(null);
      });
  }, [token]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      localStorage.setItem('twiggy_token', data.token);
      setToken(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  }

  if (!token || !profile || profile.role !== 'ADMIN') {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F6F7F8] p-6">
        <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-zinc-900 font-bold text-lg">
            <Truck className="w-5 h-5 text-[#0F766E]" />
            <span>Twiggy Admin Dispatch</span>
          </div>
          {profile && profile.role !== 'ADMIN' && (
            <div className="text-xs p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Signed in as {profile.email} (USER). Admin role required.</span>
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-3 text-sm">
            <input
              type="email"
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5"
              required
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F766E] text-white font-semibold cursor-pointer"
            >
              Sign in as Admin
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="h-dvh flex flex-col bg-[#F6F7F8]">
      <header className="h-14 border-b border-zinc-200 bg-white px-6 flex items-center justify-between">
        <span className="font-bold text-zinc-900 flex items-center gap-2">
          <Truck className="w-4 h-4 text-[#0F766E]" /> Twiggy Admin Dispatch
        </span>
        <span className="text-xs text-zinc-500">{profile.email}</span>
      </header>
      <main className="flex-1 min-h-0 overflow-hidden">
        <AdminDispatchPanel token={token} />
      </main>
    </div>
  );
}
