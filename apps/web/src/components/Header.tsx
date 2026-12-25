'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plug,
  SlidersHorizontal,
  Store,
  Truck,
  User,
} from 'lucide-react';
import { API_URL } from '@/lib/api';
import type { AppNotification, UserProfile } from '@/types/twiggy';
import { ChatGPTIcon } from './ChatGPTIcon';
import { NotificationCenter } from './NotificationCenter';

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
  const [chatgptCopied, setChatgptCopied] = useState(false);

  async function handleOneClickChatGPT() {
    const origin = API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
    const mcpUrl = `${origin}/mcp`;
    await navigator.clipboard?.writeText(mcpUrl).catch(() => {});
    setChatgptCopied(true);
    setTimeout(() => setChatgptCopied(false), 2200);
    window.open('https://chatgpt.com/plugins', '_blank', 'noopener,noreferrer');
    onOpenMcp();
  }

  const navItemClass = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
      active
        ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
        : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
    }`;

  return (
    <header className="h-16 shrink-0 border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between bg-white z-20 gap-3">
      {/* Left: Brand + Primary Navigation */}
      <div className="flex items-center gap-4 sm:gap-6 min-w-0">
        <button
          type="button"
          onClick={() => onChangeView('chat')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer"
        >
          <img src="/logo.png" alt="Twiggy Genie" className="h-8 w-8 object-contain" />
          <span className="font-bold text-base tracking-tight text-zinc-900">Twiggy Genie</span>
        </button>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeView('chat')}
            className={navItemClass(activeView === 'chat')}
          >
            <MessageSquare className="w-4 h-4" />
            Chat
          </button>
          <button
            type="button"
            onClick={() => onChangeView('explore')}
            className={navItemClass(activeView === 'explore')}
          >
            <Store className="w-4 h-4" />
            Explore
          </button>
          <Link href="/orders" className={navItemClass(activeView === 'orders')}>
            <Package className="w-4 h-4" />
            Orders
            {activeOrdersCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#0F766E] text-white text-xs font-semibold leading-none tabular-nums">
                {activeOrdersCount}
              </span>
            )}
          </Link>
          {profile?.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onChangeView('dispatch')}
              className={navItemClass(activeView === 'dispatch')}
            >
              <Truck className="w-4 h-4" />
              Dispatch
            </button>
          )}
        </nav>
      </div>

      {/* Right: City + Connect ChatGPT + Notifications + Account */}
      <div className="flex items-center gap-2 shrink-0">
        {profile && (
          <button
            type="button"
            onClick={onOpenProfile}
            title={`Delivering to ${profile.address}`}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-sm transition cursor-pointer max-w-[200px]"
          >
            <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
            <span className="font-medium text-zinc-900 truncate">{profile.city}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleOneClickChatGPT}
          title="Copy MCP URL and open ChatGPT"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition cursor-pointer"
        >
          {chatgptCopied ? (
            <Check className="w-4 h-4 text-emerald-400" />
          ) : (
            <ChatGPTIcon className="w-4 h-4 text-emerald-400" />
          )}
          <span>{chatgptCopied ? 'Copied' : 'ChatGPT'}</span>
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
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-sm font-medium text-zinc-900 cursor-pointer"
          >
            <span className="h-6 w-6 rounded-full bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
              <User className="w-4 h-4" />
            </span>
            <span className="hidden sm:inline max-w-[110px] truncate">
              {profile?.name || 'Account'}
            </span>
            <ChevronDown className="w-4 h-4 text-zinc-500" />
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
                  <Plug className="w-4 h-4 text-[#0F766E]" />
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
