'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Palette,
  Plug,
  SlidersHorizontal,
  Store,
  Truck,
  User,
} from 'lucide-react';
import type { AppNotification, UserProfile } from '@/types/twiggy';
import { NotificationCenter } from './NotificationCenter';
import { THEME_OPTIONS, useAppTheme } from '@/lib/theme';

interface HeaderProps {
  profile: UserProfile | null;
  activeView: 'chat' | 'explore' | 'orders' | 'dispatch';
  onChangeView: (view: 'chat' | 'explore' | 'orders' | 'dispatch') => void;
  activeOrdersCount?: number;
  onOpenProfile: () => void;
  onOpenMcp: () => void;
  onSignOut: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
}

export function Header({
  profile,
  activeView,
  onChangeView,
  activeOrdersCount = 0,
  onOpenProfile,
  onOpenMcp,
  onSignOut,
  notifications,
  onMarkAllRead,
  onClearNotifications,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, setTheme } = useAppTheme();

  return (
    <header className="h-14 shrink-0 border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between bg-white z-20">
      {/* Left: Brand + Compact Delivery Pill + Primary Navigation */}
      <div className="flex items-center gap-3 sm:gap-5 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo.png"
            alt="Twiggy Genie"
            className="h-8 w-8 object-contain"
          />
          <span className="font-bold text-base tracking-tight text-zinc-900">Twiggy Genie</span>
        </div>

        {profile && (
          <button
            type="button"
            onClick={onOpenProfile}
            title={`Delivering to ${profile.address}`}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-orange-50/80 border border-orange-200/80 hover:bg-orange-100/70 text-xs transition cursor-pointer max-w-[220px]"
          >
            <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
            <span className="font-semibold text-zinc-900 shrink-0">{profile.city}</span>
            <span className="text-zinc-500 truncate">· {profile.address}</span>
          </button>
        )}

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 bg-zinc-100 p-1 rounded-xl border border-zinc-200"
        >
          <button
            type="button"
            onClick={() => onChangeView('chat')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeView === 'chat'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#EA580C]" />
            Genie Chat
          </button>
          <button
            type="button"
            onClick={() => onChangeView('explore')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeView === 'explore'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-[#EA580C]" />
            Explore Menu
          </button>
          <Link
            href="/orders"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeView === 'orders'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Package className="w-3.5 h-3.5 text-[#EA580C]" />
            Orders
            {activeOrdersCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                {activeOrdersCount}
              </span>
            )}
          </Link>
          {profile?.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onChangeView('dispatch')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                activeView === 'dispatch'
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5 text-[#EA580C]" />
              Live Dispatch
            </button>
          )}
        </nav>
      </div>

      {/* Right: Notification Center + Account Menu */}
      <div className="flex items-center gap-2">
        <NotificationCenter
          notifications={notifications}
          onMarkAllRead={onMarkAllRead}
          onClear={onClearNotifications}
        />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-800 cursor-pointer"
          >
            <span className="h-6 w-6 rounded-full bg-orange-100 text-[#EA580C] flex items-center justify-center">
              <User className="w-3.5 h-3.5" />
            </span>
            <span className="hidden sm:inline max-w-[100px] truncate">
              {profile?.name || 'Account'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl border border-zinc-200 bg-white shadow-lg p-1.5 z-40 text-xs"
              >
                {profile && (
                  <div className="px-3 py-2 border-b border-zinc-100 mb-1">
                    <p className="font-semibold text-zinc-900 truncate">{profile.name}</p>
                    <p className="text-[11px] text-zinc-500 truncate">{profile.email}</p>
                  </div>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-zinc-700 hover:bg-zinc-100 flex items-center gap-2 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500" />
                  Preferences &amp; Address
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenMcp();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-zinc-700 hover:bg-zinc-100 flex items-center gap-2 cursor-pointer"
                >
                  <Plug className="w-3.5 h-3.5 text-[var(--accent-primary,#EA580C)]" />
                  Connect External AI
                </button>

                <div className="border-t border-zinc-100 my-1" />

                <div className="px-3 py-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 mb-1.5">
                    <Palette className="w-3 h-3" /> Theme
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {THEME_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition cursor-pointer flex items-center justify-center gap-1 ${
                          theme === t.id
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: t.swatch }}
                        />
                        {t.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-zinc-100 my-1" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-red-700 hover:bg-red-50 flex items-center gap-2 font-medium cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
