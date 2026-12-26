'use client';

import React, { useEffect, useState } from 'react';
import {
  ConciergeBell,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { API_URL } from '@/lib/api';

const SLIDES = [
  {
    id: 'south-indian',
    headlineStart: 'Crisp dosas and',
    highlight: 'regional',
    headlineEnd: 'classics.',
    subline: 'Reliable delivery times from neighbourhood favourites.',
    image:
      'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=1600&q=85',
    alt: 'Crispy masala dosa served with chutneys and sambar',
  },
  {
    id: 'royal-thali',
    headlineStart: 'Freshly cooked',
    highlight: 'comfort',
    headlineEnd: 'meals.',
    subline: 'Curated kitchens across six cities with dietary care built in.',
    image:
      'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1600&q=85',
    alt: 'North Indian curry spread with naan',
  },
  {
    id: 'biryani-craft',
    headlineStart: 'Aromatic biryani,',
    highlight: 'delivered',
    headlineEnd: 'hot.',
    subline: 'Every dish checked against your diet and allergies before you order.',
    image:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1600&q=85',
    alt: 'Fragrant Hyderabadi biryani served fresh',
  },
] as const;

export function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, options?: { isNewAccount?: boolean }) => void;
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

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
    <main className="relative min-h-dvh w-full overflow-hidden bg-zinc-950 flex items-center justify-center p-5 sm:p-8 lg:p-14">
      {/* Full-bleed atmospheric food background */}
      <div className="absolute inset-0">
        {SLIDES.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.image}
            alt={slide.alt}
            fetchPriority={idx === 0 ? 'high' : 'auto'}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              idx === activeSlide ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-zinc-950/90 via-zinc-950/55 to-zinc-950/35"
        />
      </div>

      {/* Top-left brand mark */}
      <div className="absolute top-6 left-6 sm:top-8 sm:left-10 z-20 flex items-center gap-2.5">
        <div className="h-9 w-9 rounded-xl bg-white p-1 shadow-sm flex items-center justify-center">
          <img src="/logo.png" alt="Twiggy Genie" className="h-full w-full object-contain" />
        </div>
        <span className="font-bold text-lg tracking-tight text-white">Twiggy Genie</span>
      </div>

      {/* Content layout: left editorial copy + right floating card */}
      <div className="relative z-10 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center pt-12 lg:pt-0">
        {/* Left editorial hero headline */}
        <section className="hidden lg:block lg:col-span-7 pr-8 space-y-5 text-white">
          <h1 className="text-5xl xl:text-6xl font-bold leading-[1.08] tracking-tight text-balance">
            {currentSlide.headlineStart}{' '}
            <span className="text-[#E23744]">{currentSlide.highlight}</span>{' '}
            {currentSlide.headlineEnd}
          </h1>
          <p className="text-lg text-zinc-200 max-w-md leading-relaxed">
            {currentSlide.subline}
          </p>

          <div className="flex items-center gap-2 pt-2" role="tablist" aria-label="Featured dishes">
            {SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === activeSlide}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveSlide(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === activeSlide ? 'w-8 bg-[#E23744]' : 'w-2.5 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </section>

        {/* Right floating auth card */}
        <section className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="w-full max-w-[400px] rounded-3xl bg-white p-7 sm:p-9 shadow-2xl text-zinc-900">
            {/* Centered logo badge */}
            <div className="flex justify-center mb-4">
              <div className="h-14 w-14 rounded-2xl bg-[#FEF2F2] flex items-center justify-center">
                <img src="/logo.png" alt="Twiggy Genie" className="h-9 w-9 object-contain" />
              </div>
            </div>

            <div className="text-center mb-6">
              <h2 id="auth-heading" className="text-2xl font-bold tracking-tight text-zinc-900">
                {authMode === 'login' ? 'Welcome Back!' : 'Create Account'}
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                {authMode === 'login'
                  ? 'Sign in to continue your food journey'
                  : 'Order safely with your dietary preferences'}
              </p>
            </div>

            <form onSubmit={handleSubmit} aria-labelledby="auth-heading" className="space-y-4 text-sm">
              {authMode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-medium text-zinc-700 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                    <input
                      id="auth-name"
                      autoComplete="name"
                      className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#E23744] focus:outline-none transition"
                      placeholder="Enter your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-zinc-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#E23744] focus:outline-none transition"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-zinc-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-10 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#E23744] focus:outline-none transition"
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
                    className="absolute right-3.5 top-3 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  aria-live="polite"
                  className="text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-3.5 py-2"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#E23744] hover:bg-[#C92A37] disabled:opacity-60 text-white font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2 mt-1"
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
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-sm text-zinc-500 mt-5">
              {authMode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'signup' : 'login');
                  setError('');
                }}
                className="font-semibold text-[#E23744] hover:underline cursor-pointer"
              >
                {authMode === 'login' ? 'Create Account' : 'Sign In'}
              </button>
            </p>

            {/* Footer tagline */}
            <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-col items-center gap-1 text-zinc-400">
              <ConciergeBell className="w-5 h-5" />
              <span className="text-xs font-medium text-zinc-500">Good Food. Good Mood.</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
