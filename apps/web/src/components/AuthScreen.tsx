'use client';

import React, { useState } from 'react';
import { Flame, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { API_URL } from '@/lib/api';
import type { DietType } from '@/types/twiggy';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS: DietType[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (token: string) => void }) {
  const [authMode, setAuthMode] = useState<'quick' | 'login' | 'signup'>('quick');
  const [city, setCity] = useState('Bengaluru');
  const [diet, setDiet] = useState<DietType>('veg');
  const [allergensText, setAllergensText] = useState('peanut');
  const [budget, setBudget] = useState(500);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const allergens = allergensText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    try {
      const endpoint =
        authMode === 'quick'
          ? '/api/eval/token'
          : authMode === 'signup'
            ? '/api/auth/signup'
            : '/api/auth/login';

      const body =
        authMode === 'quick'
          ? { city, diet, allergens, budget: Number(budget) }
          : authMode === 'signup'
            ? {
                email,
                password,
                name: name || 'Twiggy User',
                city,
                diet,
                allergens,
                defaultBudget: Number(budget),
              }
            : { email, password };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      onAuthenticated(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#0F0E0D] text-[#F5F2ED]">
      {/* Left Brand / Value Showcase */}
      <section className="hidden lg:flex flex-col justify-between p-12 border-r border-[#2E2925] bg-gradient-to-br from-[#181411] via-[#0F0E0D] to-[#1A120C]">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#FF6B2C] flex items-center justify-center text-black shadow-lg shadow-[#FF6B2C]/20">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-xl tracking-tight">Twiggy Genie</h1>
            <p className="text-xs text-stone-400">MCP-Native Food Commerce · 6 Indian Cities</p>
          </div>
        </div>

        <div className="space-y-6 max-w-lg">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#FF6B2C]/15 text-[#FF8A54] border border-[#FF6B2C]/30">
            <Sparkles className="w-3.5 h-3.5" /> Powered by Streamable HTTP MCP
          </span>
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Order from any AI assistant, <span className="text-[#FF6B2C]">safely</span>, every time.
          </h2>
          <p className="text-stone-400 text-sm leading-relaxed">
            Browse 120 restaurants and 3,000 dishes across Bengaluru, Mumbai, Delhi, Hyderabad,
            Chennai, and Pune with hard code-level allergen & dietary guardrails.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl border border-[#2E2925] bg-[#181614]/80 p-4 space-y-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <p className="text-xs font-semibold">Code-Level Guardrails</p>
              <p className="text-[11px] text-stone-400">
                Allergens, diet, closed kitchens, &gt;₹2k gates &amp; prompt injections blocked in
                code.
              </p>
            </div>
            <div className="rounded-2xl border border-[#2E2925] bg-[#181614]/80 p-4 space-y-1.5">
              <Terminal className="w-4 h-4 text-[#FF6B2C]" />
              <p className="text-xs font-semibold">8 Typed MCP Tools</p>
              <p className="text-[11px] text-stone-400">
                Connect Claude, Cursor, or MCP Inspector directly to <code>/mcp</code>.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-stone-500">
          Mandatory preview confirmation · Live SSE order simulator · Multi-turn Genie agent
        </p>
      </section>

      {/* Right Auth Card */}
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-[#2E2925] bg-[#181614] p-7 shadow-2xl">
          <div className="flex items-center gap-2.5 mb-2 lg:hidden">
            <div className="h-8 w-8 rounded-lg bg-[#FF6B2C] flex items-center justify-center text-black">
              <Flame className="w-4 h-4" />
            </div>
            <span className="font-bold text-lg">Twiggy Genie</span>
          </div>
          <h2 className="text-xl font-bold">Get started</h2>
          <p className="text-xs text-stone-400 mt-1 mb-5">
            Spin up an instant test profile or sign in to your Twiggy account.
          </p>

          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0F0E0D] border border-[#2E2925] mb-5 text-xs">
            {(['quick', 'login', 'signup'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAuthMode(mode)}
                className={`py-2 rounded-lg font-medium capitalize transition ${
                  authMode === mode
                    ? 'bg-[#FF6B2C] text-black font-semibold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {mode === 'quick' ? 'Quick Profile' : mode}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
            {authMode !== 'quick' && (
              <>
                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="text-xs text-stone-400">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      autoComplete="name"
                      className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                      placeholder="Aarav Sharma"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="text-xs text-stone-400">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="text-xs text-stone-400">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {authMode !== 'login' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-city" className="text-xs text-stone-400">
                      City
                    </label>
                    <select
                      id="auth-city"
                      className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-diet" className="text-xs text-stone-400">
                      Diet
                    </label>
                    <select
                      id="auth-diet"
                      className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                      value={diet}
                      onChange={(e) => setDiet(e.target.value as DietType)}
                    >
                      {DIETS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-allergens" className="text-xs text-stone-400">
                      Allergens
                    </label>
                    <input
                      id="auth-allergens"
                      className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                      value={allergensText}
                      onChange={(e) => setAllergensText(e.target.value)}
                      placeholder="peanut, shellfish"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-budget" className="text-xs text-stone-400">
                      Default Budget (₹)
                    </label>
                    <input
                      id="auth-budget"
                      type="number"
                      min={50}
                      className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                    />
                  </div>
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="text-red-400 text-xs bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#FF6B2C] hover:bg-[#ff7d45] disabled:opacity-60 text-black font-semibold transition cursor-pointer"
            >
              {loading
                ? 'Starting session…'
                : authMode === 'quick'
                  ? 'Launch Genie Studio'
                  : authMode === 'login'
                    ? 'Log In'
                    : 'Create Account'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
