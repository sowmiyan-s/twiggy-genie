'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, LogOut, ShieldAlert, Truck } from 'lucide-react';
import { API_URL, twiggyApi } from '@/lib/api';
import type { UserProfile } from '@/types/twiggy';
import { AdminDispatchPanel } from '@/components/AdminDispatchPanel';

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_admin_token');
    if (saved) setToken(saved);
    setAuthReady(true);
  }, []);

  useEffect(() => {
    if (!token) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    twiggyApi
      .getProfile(token)
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('twiggy_admin_token');
        setToken('');
        setProfile(null);
      })
      .finally(() => setProfileLoading(false));
  }, [token]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSigningIn(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      localStorage.setItem('twiggy_admin_token', data.token);
      setToken(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSigningIn(false);
    }
  }

  if (!authReady || (token && profileLoading && !profile)) {
    return (
      <div className="h-dvh flex flex-col bg-[var(--bg-app)]">
        <div className="h-16 border-b border-zinc-200 bg-white shrink-0" />
        <main className="flex-1 p-6 space-y-4 max-w-6xl w-full mx-auto">
          <div className="h-8 w-56 rounded-xl skeleton-shimmer" />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-20 rounded-2xl skeleton-shimmer" />
            ))}
          </div>
          <div className="h-44 rounded-2xl skeleton-shimmer" />
        </main>
      </div>
    );
  }

  if (!token || !profile || profile.role !== 'ADMIN') {
    return (
      <main className="relative min-h-dvh w-full overflow-hidden bg-[#8B111C] flex items-center justify-center p-5 sm:p-8 lg:p-14">
        {/* Full-bleed vibrant chili background matching main login */}
        <div className="absolute inset-0">
          <img
            src="/login-bg.jpg"
            alt="Fresh red chilies background"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-rose-950/55 via-rose-950/20 to-transparent"
          />
        </div>

        {/* Top-left brand mark */}
        <div className="absolute top-4 left-4 sm:top-8 sm:left-10 z-20 flex items-center gap-2.5 sm:gap-3 pr-4">
          <div className="h-11 w-11 rounded-xl bg-white p-1.5 shadow-xs flex items-center justify-center">
            <img src="/logo.png" alt="Twiggy Genie" className="h-full w-full object-contain" />
          </div>
          <span className="font-display font-extrabold text-lg sm:text-2xl tracking-tight text-white">
            Twiggy Genie
          </span>
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center pt-12 lg:pt-0">
          <section className="hidden lg:block lg:col-span-7 pr-8 space-y-5 text-white">
            <h1 className="font-display text-5xl xl:text-6xl font-extrabold leading-[1.06] tracking-tight text-balance drop-shadow-xs">
              Command dispatch, <span className="text-amber-300 italic">live</span> in real time.
            </h1>
            <p className="text-lg text-white max-w-md leading-relaxed drop-shadow-xs">
              Monitor active orders, coordinate kitchen prep, and assist customers across every city.
            </p>
          </section>

          <section className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[400px] rounded-3xl bg-white/95 backdrop-blur-sm border border-white/60 p-7 sm:p-9 shadow-md text-zinc-900 space-y-4">
              <div className="flex justify-center">
                <div className="h-16 w-16 rounded-2xl bg-[#FFF1F2] flex items-center justify-center">
                  <img src="/logo.png" alt="Twiggy Genie" className="h-12 w-12 object-contain" />
                </div>
              </div>
              <div className="text-center">
                <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF1F2] text-[#FF2E43] border border-[#FECDD3] mb-2">
                  Admin Dispatch
                </span>
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-zinc-900">
                  Twiggy Admin Portal
                </h2>
                <p className="text-sm text-zinc-500 mt-1">Sign in with your administrator account</p>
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
                  className="w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 focus:outline-none focus:border-[#FF2E43]"
                  required
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 focus:outline-none focus:border-[#FF2E43]"
                  required
                />
                {error && <p className="text-xs text-red-700">{error}</p>}
                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full py-3 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] disabled:opacity-70 text-white font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Signing in…
                    </>
                  ) : (
                    'Sign in as Admin'
                  )}
                </button>
              </form>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div className="h-dvh flex flex-col bg-[var(--bg-app)]">
      <header className="min-h-16 shrink-0 border-b border-zinc-200 bg-white px-3 sm:px-6 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <img src="/logo.png" alt="Twiggy Genie" className="h-8 w-8 sm:h-10 sm:w-10 object-contain shrink-0" />
          <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-zinc-900 whitespace-nowrap">
            Twiggy<span className="hidden sm:inline"> Genie</span>
          </span>
          <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-full bg-[#FFF1F2] text-[#FF2E43] border border-[#FECDD3] whitespace-nowrap">
            <Truck className="w-3.5 h-3.5" /> Admin Dispatch
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-zinc-500 max-w-full truncate sm:max-w-xs">
            {profile.email}
          </span>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('twiggy_admin_token');
              setToken('');
              setProfile(null);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </header>
      <main className="flex-1 min-h-0 overflow-hidden">
        <AdminDispatchPanel token={token} currentAdminId={profile.id} />
      </main>
    </div>
  );
}
