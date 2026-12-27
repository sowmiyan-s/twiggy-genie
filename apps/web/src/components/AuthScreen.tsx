'use client';

import React, { useState } from 'react';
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
      if (authMode === 'login' && data.user?.role === 'ADMIN') {
        throw new Error('Admin accounts must sign in at the Admin Portal (/admin).');
      }
      onAuthenticated(data.token, { isNewAccount: authMode === 'signup' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-[#8B111C] flex items-center justify-center p-4 sm:p-8 lg:p-14">
      {/* Full-bleed vibrant chili background */}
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
      <div className="absolute top-4 left-4 sm:top-8 sm:left-10 z-20 flex items-center gap-2.5 sm:gap-3">
        <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl bg-white p-1.5 shadow-xs flex items-center justify-center">
          <img src="/logo.png" alt="Twiggy Genie" className="h-full w-full object-contain" />
        </div>
        <span className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-white drop-shadow-xs">Twiggy Genie</span>
      </div>

      {/* Content layout: left editorial copy + right floating card */}
      <div className="relative z-10 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center pt-12 lg:pt-0">
        {/* Left editorial hero headline */}
        <section className="hidden lg:block lg:col-span-7 pr-8 space-y-5 text-white">
          <h1 className="font-display text-5xl xl:text-6xl font-extrabold leading-[1.06] tracking-tight text-balance drop-shadow-xs">
            Bold flavours, <span className="text-amber-300 italic">delivered</span> fresh.
          </h1>
          <p className="text-lg text-white max-w-md leading-relaxed drop-shadow-xs">
            Curated kitchens across six cities with dietary care and live tracking built in.
          </p>
        </section>

        {/* Right floating auth card */}
        <section className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="w-full max-w-[400px] rounded-2xl sm:rounded-3xl bg-white/95 backdrop-blur-sm border border-white/60 p-5 sm:p-7 shadow-md text-zinc-900">
            {/* Centered logo badge */}
            <div className="flex justify-center mb-3">
              <div className="h-14 w-14 rounded-2xl bg-[#FFF1F2] flex items-center justify-center">
                <img src="/logo.png" alt="Twiggy Genie" className="h-10 w-10 object-contain" />
              </div>
            </div>

            <div className="text-center mb-5">
              <h2 id="auth-heading" className="text-2xl font-bold tracking-tight text-zinc-900">
                {authMode === 'login' ? 'Welcome Back!' : 'Create Account'}
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                {authMode === 'login'
                  ? 'Sign in to continue your food journey'
                  : 'Create your account to set city and dietary care'}
              </p>
            </div>

            <form onSubmit={handleSubmit} aria-labelledby="auth-heading" className="space-y-3.5 text-sm">
              {authMode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-medium text-zinc-700 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                    <input
                      id="auth-name"
                      name="name"
                      autoComplete="name"
                      className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#FF2E43] focus:outline-none transition"
                      placeholder="Enter your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-zinc-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#FF2E43] focus:outline-none transition"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="block text-sm font-medium text-zinc-700">
                    Password
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setError('Tip: Create a new account anytime via "Create Account" below.')}
                      className="text-xs font-medium text-[#FF2E43] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-10 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#FF2E43] focus:outline-none transition"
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
                className="w-full py-3 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] disabled:opacity-60 text-white font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2 mt-1"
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
                className="font-semibold text-[#FF2E43] hover:underline cursor-pointer"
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
