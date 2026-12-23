'use client';

import React, { useState } from 'react';
import { Clock, Eye, EyeOff, Flame, ShieldCheck, Utensils } from 'lucide-react';
import { API_URL } from '@/lib/api';
import type { DietType } from '@/types/twiggy';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS: DietType[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

const HERO_DISH_IMAGE =
  'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1200&q=85';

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
    <main className="min-h-dvh flex items-center justify-center bg-[#F4F3EF] p-4 sm:p-6 lg:p-10 text-zinc-900">
      <div className="w-full max-w-5xl rounded-3xl overflow-hidden border border-zinc-200/90 bg-white shadow-xl shadow-zinc-900/5 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Full-Bleed Photography Panel (21st.dev Split Sign-In style) */}
        <section className="relative hidden lg:flex lg:col-span-6 flex-col justify-between p-10 text-white min-h-[600px] bg-zinc-900">
          <img
            src={HERO_DISH_IMAGE}
            alt="Freshly prepared Hyderabadi Biryani and Indian dishes"
            fetchPriority="high"
            width={1200}
            height={1400}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/45 to-zinc-950/35"
          />

          {/* Top Brand */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#EA580C] flex items-center justify-center text-white shadow-md">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-tight text-white">Twiggy Genie</h1>
                <p className="text-xs text-zinc-200">6 Indian Cities · 120+ Kitchens</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-zinc-950/60 text-emerald-300 border border-white/15">
              <ShieldCheck className="w-3.5 h-3.5" /> Diet &amp; Allergy Safe
            </span>
          </div>

          {/* Bottom Editorial Copy */}
          <div className="relative z-10 space-y-5">
            <div className="space-y-2.5">
              <h2 className="text-3xl font-bold leading-[1.15] tracking-tight text-white">
                Great food, ordered safely in seconds.
              </h2>
              <p className="text-sm text-zinc-200 leading-relaxed max-w-md">
                Discover 3,000+ dishes across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and
                Pune with built-in dietary guardrails and live delivery tracking.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-xl bg-zinc-950/65 border border-white/15 p-3">
                <Utensils className="w-4 h-4 text-orange-400 mb-1" />
                <p className="text-xs font-semibold text-white">Veg &amp; Jain</p>
                <p className="text-[11px] text-zinc-300">Strict filtering</p>
              </div>
              <div className="rounded-xl bg-zinc-950/65 border border-white/15 p-3">
                <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1" />
                <p className="text-xs font-semibold text-white">Allergy Safe</p>
                <p className="text-[11px] text-zinc-300">Auto-blocked</p>
              </div>
              <div className="rounded-xl bg-zinc-950/65 border border-white/15 p-3">
                <Clock className="w-4 h-4 text-orange-400 mb-1" />
                <p className="text-xs font-semibold text-white">Live ETA</p>
                <p className="text-[11px] text-zinc-300">Real-time track</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Auth Form Panel */}
        <section className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">
            <div className="flex items-center gap-2.5 mb-4 lg:hidden">
              <div className="h-8 w-8 rounded-lg bg-[#EA580C] flex items-center justify-center text-white">
                <Flame className="w-4 h-4" />
              </div>
              <span className="font-bold text-lg text-zinc-900">Twiggy Genie</span>
            </div>

            <div className="lg:hidden relative overflow-hidden rounded-2xl border border-zinc-200 mb-5 aspect-[16/9] bg-zinc-900">
              <img
                src={HERO_DISH_IMAGE}
                alt="Freshly prepared Hyderabadi Biryani"
                fetchPriority="high"
                width={1200}
                height={675}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/25 to-transparent flex items-end p-3.5">
                <p className="text-xs font-semibold text-white">
                  120+ kitchens · 3,000+ dishes across 6 cities
                </p>
              </div>
            </div>

            <h2 id="auth-heading" className="text-2xl font-bold text-zinc-900 tracking-tight">
              Welcome to Twiggy Genie
            </h2>
            <p className="text-xs text-zinc-600 mt-1 mb-6">
              Start with an instant guest profile or sign in to your account.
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
                {mode === 'quick' ? 'Quick Start' : mode}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} aria-labelledby="auth-heading" className="space-y-3.5 text-sm">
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
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full mt-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm text-zinc-900 focus:bg-white"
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
                      aria-pressed={showPassword}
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
                aria-live="polite"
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
      </div>
    </main>
  );
}
