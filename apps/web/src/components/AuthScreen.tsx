'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  LogIn,
  MapPin,
  Palette,
  Sparkles,
  Star,
  UserPlus,
} from 'lucide-react';
import { API_URL } from '@/lib/api';
import { THEME_OPTIONS, useAppTheme } from '@/lib/theme';

const PARTNER_SHOWCASE = [
  {
    id: 'royal-thali',
    name: 'Spice Route Haveli',
    platformTag: 'Swiggy One Partner',
    cuisine: 'North Indian · Mughlai · Tandoor',
    city: 'Delhi NCR',
    rating: '4.9',
    eta: '22 mins',
    offer: '40% OFF up to ₹120',
    headline: 'Vibrant feasts, delivered piping hot.',
    image:
      'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1400&q=85',
  },
  {
    id: 'dosa-plaza',
    name: 'Dakshin Express',
    platformTag: 'Zomato Gold Kitchen',
    cuisine: 'South Indian · Filter Coffee',
    city: 'Bengaluru',
    rating: '4.8',
    eta: '18 mins',
    offer: 'Free Delivery',
    headline: 'Crisp dosas & coastal classics in minutes.',
    image:
      'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=1400&q=85',
  },
  {
    id: 'tandoor-grill',
    name: 'Charcoal & Saffron',
    platformTag: 'Chef’s Curated',
    cuisine: 'Kebabs · Curries · Artisanal Naan',
    city: 'Mumbai',
    rating: '4.8',
    eta: '25 mins',
    offer: '₹150 OFF above ₹499',
    headline: 'Smoky tandoor craft, tailored to your diet.',
    image:
      'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=1400&q=85',
  },
  {
    id: 'mithai-craft',
    name: 'Kesar & Cardamom',
    platformTag: 'Express Dessert',
    cuisine: 'Artisanal Mithai · Chai · Shakes',
    city: 'Hyderabad',
    rating: '4.9',
    eta: '16 mins',
    offer: '20% OFF Combos',
    headline: 'Sweet celebrations at your doorstep.',
    image:
      'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=1400&q=85',
  },
] as const;

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'] as const;

export function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, options?: { isNewAccount?: boolean }) => void;
}) {
  const { theme, setTheme } = useAppTheme();
  const [activeKitchenIdx, setActiveKitchenIdx] = useState(0);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const activeKitchen = PARTNER_SHOWCASE[activeKitchenIdx];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';

      const body =
        authMode === 'signup'
          ? {
              email,
              password,
              name: name.trim(),
              city: 'Bengaluru',
              diet: 'veg',
              allergens: [],
            }
          : { email, password };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      onAuthenticated(data.token, { isNewAccount: authMode === 'signup' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh w-full grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-app,#FAF8F5)] text-[var(--text-primary,#18181B)]">
      {/* Left Grand Culinary Showcase Panel */}
      <section className="relative hidden lg:flex lg:col-span-7 xl:col-span-7 flex-col justify-between p-8 xl:p-12 text-white bg-zinc-950 overflow-hidden">
        <img
          key={activeKitchen.id}
          src={activeKitchen.image}
          alt={activeKitchen.name}
          fetchPriority="high"
          width={1400}
          height={1200}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 scale-[1.02]"
        />
        {/* Rich Layered Vignette for Depth & Readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/55 to-zinc-950/40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-zinc-950/75 via-transparent to-transparent"
        />

        {/* Top Bar: Brand + Live Theme Switcher */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-1.5 flex items-center justify-center shadow-lg">
              <img
                src="/logo.png"
                alt="Twiggy Genie"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-xl tracking-tight text-white">Twiggy Genie</h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--accent-primary,#EA580C)] text-white shadow-sm">
                  Live
                </span>
              </div>
              <p className="text-xs text-zinc-200">Swiggy &amp; Zomato-grade discovery · 120+ Kitchens</p>
            </div>
          </div>

          {/* Theme Selector Pills */}
          <div className="flex items-center gap-1.5 bg-zinc-950/60 backdrop-blur-md border border-white/15 rounded-full p-1">
            <Palette className="w-3.5 h-3.5 text-zinc-300 ml-2 mr-0.5" />
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                title={t.tagline}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  theme === t.id
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: t.swatch }}
                />
                {t.label.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Center-Bottom Grand Editorial + Restaurant Cards */}
        <div className="relative z-10 space-y-6 mt-auto pt-10">
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-xs font-semibold text-orange-200">
              <Flame className="w-3.5 h-3.5 text-[var(--accent-primary,#EA580C)]" />
              {activeKitchen.platformTag} · {activeKitchen.city}
            </div>
            <h2 className="text-4xl xl:text-5xl font-extrabold leading-[1.08] tracking-tight text-white text-balance">
              {activeKitchen.headline}
            </h2>
            <p className="text-sm text-zinc-200 leading-relaxed max-w-lg">
              Explore 3,000+ curated dishes across 6 Indian cities with smart AI ordering,
              personalized dietary guardrails, and live kitchen-to-door tracking.
            </p>
          </div>

          {/* Interactive Swiggy / Zomato-Style Partner Kitchen Strip */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span className="font-semibold uppercase tracking-wider text-[11px]">
                Featured Partner Kitchens
              </span>
              <span className="inline-flex items-center gap-1 text-zinc-300">
                <MapPin className="w-3 h-3 text-[var(--accent-primary,#EA580C)]" />
                {CITIES.join(' · ')}
              </span>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {PARTNER_SHOWCASE.map((kitchen, idx) => {
                const selected = idx === activeKitchenIdx;
                return (
                  <button
                    key={kitchen.id}
                    type="button"
                    onClick={() => setActiveKitchenIdx(idx)}
                    className={`group text-left rounded-2xl p-2.5 transition cursor-pointer backdrop-blur-md border ${
                      selected
                        ? 'bg-white text-zinc-900 border-white shadow-xl -translate-y-0.5'
                        : 'bg-zinc-950/55 text-white border-white/15 hover:bg-zinc-900/75 hover:border-white/30'
                    }`}
                  >
                    <div className="relative h-20 w-full rounded-xl overflow-hidden mb-2 bg-zinc-800">
                      <img
                        src={kitchen.image}
                        alt={kitchen.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-zinc-950/80 text-white text-[10px] font-bold">
                        {kitchen.offer}
                      </span>
                    </div>
                    <p className="font-bold text-xs truncate">{kitchen.name}</p>
                    <p
                      className={`text-[10px] truncate mt-0.5 ${
                        selected ? 'text-zinc-500' : 'text-zinc-300'
                      }`}
                    >
                      {kitchen.cuisine}
                    </p>
                    <div className="flex items-center justify-between mt-1.5 text-[10px] font-semibold">
                      <span className="inline-flex items-center gap-0.5 text-emerald-500">
                        <Star className="w-3 h-3 fill-current" /> {kitchen.rating}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          selected ? 'text-zinc-600' : 'text-zinc-300'
                        }`}
                      >
                        <Clock className="w-3 h-3" /> {kitchen.eta}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Right Auth Panel */}
      <section className="lg:col-span-5 xl:col-span-5 flex items-center justify-center p-6 sm:p-10 xl:p-14 bg-[var(--bg-surface,#FFFFFF)]">
        <div className="w-full max-w-md">
          {/* Mobile Header & Theme Picker */}
          <div className="flex items-center justify-between gap-2 mb-4 lg:hidden">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Twiggy Genie"
                className="h-9 w-9 object-contain"
              />
              <span className="font-extrabold text-lg text-zinc-900">Twiggy Genie</span>
            </div>
            <div className="flex items-center gap-1 bg-zinc-100 rounded-full p-1">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  aria-label={t.label}
                  className={`h-5 w-5 rounded-full transition cursor-pointer ${
                    theme === t.id ? 'ring-2 ring-offset-1 ring-zinc-900' : 'opacity-70'
                  }`}
                  style={{ backgroundColor: t.swatch }}
                />
              ))}
            </div>
          </div>

          <div className="lg:hidden relative overflow-hidden rounded-2xl mb-6 aspect-[16/9] bg-zinc-900 shadow-md">
            <img
              src={activeKitchen.image}
              alt={activeKitchen.name}
              fetchPriority="high"
              width={1200}
              height={675}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/25 to-transparent flex items-end p-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                  {activeKitchen.platformTag}
                </p>
                <p className="text-sm font-bold text-white">
                  120+ kitchens · 3,000+ dishes across 6 cities
                </p>
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft,#FFF7ED)] text-[var(--accent-primary,#EA580C)] text-[11px] font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> AI-Powered Food Concierge
          </div>

          <h2 id="auth-heading" className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
            Craving something great?
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 mb-6">
            Sign in or create an account to order from top kitchens with Genie &amp; MCP agents.
          </p>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 border border-zinc-200 mb-5 text-xs"
          >
            {(['login', 'signup'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={authMode === mode}
                onClick={() => {
                  setAuthMode(mode);
                  setError('');
                }}
                className={`py-2.5 rounded-lg font-medium transition cursor-pointer ${
                  authMode === mode
                    ? 'bg-white text-zinc-900 font-bold shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} aria-labelledby="auth-heading" className="space-y-4 text-sm">
            {authMode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="text-xs font-semibold text-zinc-700">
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
              <label htmlFor="auth-email" className="text-xs font-semibold text-zinc-700">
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
              <label htmlFor="auth-password" className="text-xs font-semibold text-zinc-700">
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
              className="btn-sheen w-full py-3 rounded-xl bg-[var(--accent-primary,#EA580C)] hover:bg-[var(--accent-hover,#DC4C07)] disabled:opacity-60 text-white font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{authMode === 'signup' ? 'Creating account…' : 'Signing in…'}</span>
                </>
              ) : authMode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
