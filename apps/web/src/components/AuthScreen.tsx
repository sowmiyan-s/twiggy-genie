'use client';

import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react';
import { API_URL } from '@/lib/api';

const HERO_DISH_IMAGE =
  'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1200&q=85';

export function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, options?: { isNewAccount?: boolean }) => void;
}) {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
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
      {/* Left Full-Bleed Photography Panel */}
      <section className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-10 xl:p-14 text-white bg-zinc-900 overflow-hidden">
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
          className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/35 to-zinc-950/25"
        />

        {/* Top Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Twiggy Genie"
            className="h-10 w-10 object-contain drop-shadow-md"
          />
          <div>
            <h1 className="font-bold text-lg tracking-tight text-white">Twiggy Genie</h1>
            <p className="text-xs text-zinc-200">6 Indian Cities · 120+ Kitchens</p>
          </div>
        </div>

        {/* Bottom Editorial Copy */}
        <div className="relative z-10 max-w-lg space-y-2.5">
          <h2 className="text-3xl xl:text-4xl font-bold leading-[1.15] tracking-tight text-white text-balance">
            Great food, ordered safely in seconds.
          </h2>
          <p className="text-sm text-zinc-200 leading-relaxed">
            3,000+ dishes across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune with
            personalized dietary care and live delivery tracking.
          </p>
        </div>
      </section>

      {/* Right Full-Height Auth Form Panel */}
      <section className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10 xl:p-14 bg-white">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-2.5 mb-4 lg:hidden">
            <img
              src="/logo.png"
              alt="Twiggy Genie"
              className="h-8 w-8 object-contain"
            />
            <span className="font-bold text-lg text-zinc-900">Twiggy Genie</span>
          </div>

          <div className="lg:hidden relative overflow-hidden rounded-2xl mb-6 aspect-[16/9] bg-zinc-900">
            <img
              src={HERO_DISH_IMAGE}
              alt="Freshly prepared Hyderabadi Biryani"
              fetchPriority="high"
              width={1200}
              height={675}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/20 to-transparent flex items-end p-3.5">
              <p className="text-xs font-semibold text-white">
                120+ kitchens · 3,000+ dishes across 6 cities
              </p>
            </div>
          </div>

          <h2 id="auth-heading" className="text-2xl font-bold text-zinc-900 tracking-tight">
            Welcome to Twiggy Genie
          </h2>
          <p className="text-xs text-zinc-600 mt-1 mb-6">
            Sign in to your account or create a new one to start ordering.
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
                className={`py-2 rounded-lg font-medium transition cursor-pointer ${
                  authMode === mode
                    ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} aria-labelledby="auth-heading" className="space-y-3.5 text-sm">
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
              className="btn-sheen w-full py-3 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-60 text-white font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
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
