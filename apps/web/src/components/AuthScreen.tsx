'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { API_URL } from '@/lib/api';

const SLIDES = [
  {
    id: 'royal-thali',
    city: 'Delhi NCR',
    cuisine: 'North Indian & Tandoor',
    headline: 'Freshly prepared meals, delivered hot.',
    subline: 'Curated kitchens across six cities with dietary preferences built in.',
    image:
      'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1400&q=85',
    alt: 'North Indian thali spread with curries and naan',
  },
  {
    id: 'dosa-plaza',
    city: 'Bengaluru',
    cuisine: 'South Indian & Filter Coffee',
    headline: 'Crisp dosas and regional classics.',
    subline: 'Reliable delivery times from neighbourhood favourites.',
    image:
      'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=1400&q=85',
    alt: 'Golden crispy masala dosa served with chutneys',
  },
  {
    id: 'tandoor-grill',
    city: 'Mumbai',
    cuisine: 'Kebabs & Artisanal Breads',
    headline: 'Every dish checked for your diet.',
    subline: 'Automatic allergen and preference filtering before you order.',
    image:
      'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=1400&q=85',
    alt: 'Charcoal grilled tandoori platter',
  },
  {
    id: 'mithai-craft',
    city: 'Hyderabad',
    cuisine: 'Desserts & Chai',
    headline: 'From quick lunches to late-night sweets.',
    subline: 'Simple ordering, transparent pricing, and live tracking.',
    image:
      'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=1400&q=85',
    alt: 'Assorted fresh desserts and pastries',
  },
] as const;

export function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, options?: { isNewAccount?: boolean }) => void;
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const currentSlide = SLIDES[activeSlide];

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
    <main className="min-h-dvh w-full grid grid-cols-1 lg:grid-cols-12 bg-white text-zinc-900">
      {/* Left Auto-Sliding Editorial Showcase */}
      <section
        aria-label="Featured cuisine"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className="relative hidden lg:flex lg:col-span-7 flex-col justify-between p-10 xl:p-14 text-white bg-zinc-950 overflow-hidden"
      >
        {/* Sliding Image Track */}
        <div
          className="absolute inset-0 flex transition-transform duration-700 ease-out will-change-transform"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
        >
          {SLIDES.map((slide, idx) => (
            <div key={slide.id} className="relative h-full w-full shrink-0">
              <img
                src={slide.image}
                alt={slide.alt}
                fetchPriority={idx === 0 ? 'high' : 'auto'}
                width={1400}
                height={1200}
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>

        {/* Clean Scrim for Legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/35 to-zinc-950/45 pointer-events-none"
        />

        {/* Top Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Twiggy Genie"
            className="h-9 w-9 object-contain"
          />
          <span className="font-bold text-xl tracking-tight text-white">Twiggy Genie</span>
        </div>

        {/* Bottom Editorial Caption + Minimalist Slide Controls */}
        <div className="relative z-10 max-w-lg space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-300">
              {currentSlide.city} · {currentSlide.cuisine}
            </p>
            <h2 className="text-3xl xl:text-4xl font-bold leading-tight tracking-tight text-white text-balance">
              {currentSlide.headline}
            </h2>
            <p className="text-sm text-zinc-200 leading-relaxed">
              {currentSlide.subline}
            </p>
          </div>

          <div className="flex items-center gap-2" role="tablist" aria-label="Showcase slides">
            {SLIDES.map((slide, idx) => {
              const active = idx === activeSlide;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show ${slide.city} slide`}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    active ? 'w-8 bg-white' : 'w-2.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Clean Auth Form (No Card Wrapper) */}
      <section className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 xl:p-16 bg-white">
        <div className="w-full max-w-sm">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-2.5 mb-6 lg:hidden">
            <img
              src="/logo.png"
              alt="Twiggy Genie"
              className="h-8 w-8 object-contain"
            />
            <span className="font-bold text-lg tracking-tight text-zinc-900">Twiggy Genie</span>
          </div>

          {/* Mobile Auto-Sliding Banner */}
          <div className="lg:hidden relative overflow-hidden rounded-xl mb-7 aspect-[16/9] bg-zinc-900">
            <div
              className="absolute inset-0 flex transition-transform duration-700 ease-out"
              style={{ transform: `translateX(-${activeSlide * 100}%)` }}
            >
              {SLIDES.map((slide) => (
                <img
                  key={slide.id}
                  src={slide.image}
                  alt={slide.alt}
                  width={1200}
                  height={675}
                  className="h-full w-full shrink-0 object-cover"
                />
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/20 to-transparent flex items-end justify-between p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                  {currentSlide.city}
                </p>
                <p className="text-sm font-semibold text-white">{currentSlide.headline}</p>
              </div>
              <div className="flex items-center gap-1.5 pb-1">
                {SLIDES.map((slide, idx) => (
                  <span
                    key={slide.id}
                    className={`h-1 rounded-full transition-all ${
                      idx === activeSlide ? 'w-4 bg-white' : 'w-1.5 bg-white/45'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <h1 id="auth-heading" className="text-2xl font-bold text-zinc-900 tracking-tight">
            {authMode === 'login' ? 'Sign in to your account' : 'Create your account'}
          </h1>
          <p className="text-sm text-zinc-500 mt-1.5 mb-7">
            Order from top kitchens across 6 Indian cities with dietary care.
          </p>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 mb-6 text-xs"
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
                className={`py-2 rounded-md font-medium transition cursor-pointer ${
                  authMode === mode
                    ? 'bg-white text-zinc-900 font-semibold shadow-2xs'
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
                <label htmlFor="auth-name" className="block text-xs font-medium text-zinc-700 mb-1">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  autoComplete="name"
                  className="w-full rounded-lg bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#EA580C] focus:outline-none"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-zinc-700 mb-1">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-lg bg-white border border-zinc-300 px-3.5 py-2.5 text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#EA580C] focus:outline-none"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-zinc-700 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full rounded-lg bg-white border border-zinc-300 pl-3.5 pr-10 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#EA580C] focus:outline-none"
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
                className="text-red-700 text-xs bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-60 text-white font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2 mt-2"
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
