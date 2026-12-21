'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Flame, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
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
  const [showPassword, setShowPassword] = useState(false);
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
                name: name.trim(),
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
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-dot-grid text-zinc-900">
      {/* Left Brand Showcase */}
      <section className="hidden lg:flex flex-col justify-between p-12 border-r border-zinc-200 bg-white/85 backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#EA580C] flex items-center justify-center text-white shadow-sm">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-xl tracking-tight">Twiggy Genie</h1>
            <p className="text-xs text-zinc-500">MCP-Native Food Commerce · 6 Indian Cities</p>
          </div>
        </div>

        <div className="space-y-6 max-w-lg">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#C2410C] border border-orange-200">
            <Sparkles className="w-3.5 h-3.5" /> Streamable HTTP MCP Server
          </span>
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-zinc-900">
            Order from any AI assistant, <span className="text-[#EA580C]">safely</span>, every time.
          </h2>
          <p className="text-zinc-600 text-sm leading-relaxed">
            120 restaurants and 3,000 dishes across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai,
            and Pune with deterministic dietary, allergen, and budget guardrails.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 space-y-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <p className="text-xs font-semibold text-zinc-900">Code-Level Guardrails</p>
              <p className="text-[11px] text-zinc-600">
                Allergens, diet rules, closed kitchens, &gt;₹2,000 gates, and prompt-injection
                filtering enforced in code.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 space-y-1.5">
              <Terminal className="w-4 h-4 text-[#EA580C]" />
              <p className="text-xs font-semibold text-zinc-900">8 Typed MCP Tools</p>
              <p className="text-[11px] text-zinc-600">
                Connect Claude Desktop, Cursor, or MCP Inspector directly to <code>/mcp</code>.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-zinc-500">
          Preview confirmation gate · Live SSE order simulator · Multi-turn Genie agent
        </p>
      </section>

      {/* Right Auth Card (21st.dev Split Sign In / Login Minimal style) */}
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-7 shadow-lg shadow-zinc-200/60">
          <div className="flex items-center gap-2.5 mb-3 lg:hidden">
            <div className="h-8 w-8 rounded-lg bg-[#EA580C] flex items-center justify-center text-white">
              <Flame className="w-4 h-4" />
            </div>
            <span className="font-bold text-lg">Twiggy Genie</span>
          </div>
          <h2 className="text-xl font-bold text-zinc-900">Welcome to Twiggy Genie</h2>
          <p className="text-xs text-zinc-500 mt-1 mb-5">
            Create an instant session profile or sign in to your account.
          </p>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 border border-zinc-200 mb-5 text-xs"
          >
            {(['quick', 'login', 'signup'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={authMode === mode}
                onClick={() => setAuthMode(mode)}
                className={`py-2 rounded-lg font-medium capitalize transition cursor-pointer ${
                  authMode === mode
                    ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {mode === 'quick' ? 'Instant Profile' : mode}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
            {authMode !== 'quick' && (
              <>
                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="text-xs font-medium text-zinc-700">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      autoComplete="name"
                      className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 focus:bg-white"
                      placeholder="Enter your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="text-xs font-medium text-zinc-700">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 focus:bg-white"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="text-xs font-medium text-zinc-700">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-3.5 pr-10 py-2.5 text-sm text-zinc-900 focus:bg-white"
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {authMode !== 'login' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-city" className="text-xs font-medium text-zinc-700">
                      City
                    </label>
                    <select
                      id="auth-city"
                      className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 focus:bg-white"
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
                    <label htmlFor="auth-diet" className="text-xs font-medium text-zinc-700">
                      Diet
                    </label>
                    <select
                      id="auth-diet"
                      className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 focus:bg-white"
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
                    <label htmlFor="auth-allergens" className="text-xs font-medium text-zinc-700">
                      Allergens
                    </label>
                    <input
                      id="auth-allergens"
                      className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 focus:bg-white"
                      value={allergensText}
                      onChange={(e) => setAllergensText(e.target.value)}
                      placeholder="peanut, shellfish"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-budget" className="text-xs font-medium text-zinc-700">
                      Default Budget (₹)
                    </label>
                    <input
                      id="auth-budget"
                      type="number"
                      min={50}
                      className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 focus:bg-white"
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                    />
                  </div>
                </div>
              </>
            )}

            {error && (
              <p
                role="alert"
                className="text-red-700 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-sheen w-full py-3 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-60 text-white font-semibold cursor-pointer"
            >
              {loading
                ? 'Starting session…'
                : authMode === 'quick'
                  ? 'Continue to Twiggy Genie'
                  : authMode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
