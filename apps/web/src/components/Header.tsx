'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plug,
  SlidersHorizontal,
  Store,
  User,
} from 'lucide-react';
import type { AppNotification, UserProfile } from '@/types/twiggy';
import { NotificationCenter } from './NotificationCenter';

interface HeaderProps {
  profile: UserProfile | null;
  activeView: 'chat' | 'explore' | 'orders';
  onChangeView: (view: 'chat' | 'explore' | 'orders') => void;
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

  const navItemClass = (active: boolean) =>
    `px-4 py-1.5 rounded-full text-sm inline-flex items-center gap-2 transition cursor-pointer ${
      active
        ? 'bg-white text-zinc-900 font-semibold shadow-xs'
        : 'text-zinc-600 hover:text-zinc-900 font-medium'
    }`;

  const initials = (profile?.name || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-14 sm:h-16 shrink-0 border-b border-zinc-200/90 px-3 sm:px-6 flex items-center justify-between bg-white/95 backdrop-blur-sm z-20 gap-3">
      {/* Left: Brand + Desktop Location Selector */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <button
          type="button"
          onClick={() => onChangeView('chat')}
          className="flex items-center gap-2 sm:gap-2.5 shrink-0 cursor-pointer"
        >
          <img src="/logo.png" alt="Twiggy Genie" className="h-8 w-8 sm:h-9 sm:w-9 object-contain" />
          <span className="font-display font-extrabold text-base sm:text-xl tracking-tight text-zinc-900 whitespace-nowrap">
            Twiggy<span className="hidden sm:inline"> Genie</span>
          </span>
        </button>

        {profile && (
          <>
            <span className="hidden lg:block h-6 w-px bg-zinc-200 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={onOpenProfile}
              title={`Delivering to ${profile.address}`}
              className="hidden lg:inline-flex items-center gap-2 px-2.5 py-1 rounded-xl hover:bg-zinc-50 text-left transition cursor-pointer max-w-[210px]"
            >
              <span className="h-7 w-7 rounded-full bg-[#FFF1F2] text-[#FF2E43] flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[10px] font-medium text-zinc-400 uppercase tracking-wider">
                  Deliver to
                </span>
                <span className="block text-xs font-semibold text-zinc-900 truncate">
                  {profile.city}
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            </button>
          </>
        )}
      </div>

      {/* Center: Segmented Navigation (Desktop) */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex items-center gap-1 rounded-full bg-zinc-100/90 border border-zinc-200/70 p-1"
      >
        <button
          type="button"
          onClick={() => onChangeView('chat')}
          className={navItemClass(activeView === 'chat')}
        >
          <MessageSquare className={`w-4 h-4 ${activeView === 'chat' ? 'text-[#FF2E43]' : ''}`} />
          Chat
        </button>
        <button
          type="button"
          onClick={() => onChangeView('explore')}
          className={navItemClass(activeView === 'explore')}
        >
          <Store className={`w-4 h-4 ${activeView === 'explore' ? 'text-[#FF2E43]' : ''}`} />
          Explore
        </button>
        <Link href="/orders" className={navItemClass(activeView === 'orders')}>
          <Package className={`w-4 h-4 ${activeView === 'orders' ? 'text-[#FF2E43]' : ''}`} />
          Orders
          {activeOrdersCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#FF2E43] text-white text-[11px] font-semibold leading-none tabular-nums">
              {activeOrdersCount}
            </span>
          )}
        </Link>
      </nav>

      {/* Right: Mobile City + Connect AI + Notifications + Account */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {profile && (
          <button
            type="button"
            onClick={onOpenProfile}
            title={`Delivering to ${profile.address}`}
            className="lg:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-full border border-zinc-200 hover:bg-zinc-50 text-xs transition cursor-pointer max-w-[115px]"
          >
            <MapPin className="w-3.5 h-3.5 text-[#FF2E43] shrink-0" />
            <span className="font-medium text-zinc-900 truncate">{profile.city}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenMcp}
          className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 bg-white hover:border-[#FF2E43]/40 hover:bg-[#FFF1F2]/60 text-xs font-semibold text-zinc-700 transition cursor-pointer"
        >
          <Plug className="w-3.5 h-3.5 text-[#FF2E43]" />
          Connect AI
        </button>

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
            className="inline-flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-2 sm:pr-2.5 py-1 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-sm font-medium text-zinc-900 cursor-pointer transition"
          >
            <span className="h-7 w-7 rounded-full bg-[#FFF1F2] text-[#FF2E43] text-xs font-bold flex items-center justify-center">
              {initials || <User className="w-4 h-4" />}
            </span>
            <span className="hidden sm:inline max-w-[110px] truncate text-xs font-semibold">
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
                className="absolute right-0 mt-2 w-64 rounded-xl border border-zinc-200 bg-white shadow-lg p-1.5 z-40 text-sm"
              >
                {profile && (
                  <div className="px-3 py-2.5 border-b border-zinc-100 mb-1">
                    <p className="font-semibold text-zinc-900 truncate">{profile.name}</p>
                    <p className="text-sm text-zinc-500 truncate">{profile.email}</p>
                  </div>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-zinc-700 hover:bg-zinc-100 flex items-center gap-2.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4 text-zinc-500" />
                  Preferences &amp; Address
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenMcp();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-zinc-700 hover:bg-zinc-100 flex items-center gap-2.5 cursor-pointer"
                >
                  <Plug className="w-4 h-4 text-[#FF2E43]" />
                  Connect AI Tools (MCP)
                </button>

                <div className="border-t border-zinc-100 my-1" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-red-700 hover:bg-red-50 flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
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
