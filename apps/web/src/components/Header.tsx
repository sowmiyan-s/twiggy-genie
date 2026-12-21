'use client';

import React from 'react';
import { Flame, LogOut, MapPin, Plug, SlidersHorizontal, Store } from 'lucide-react';
import type { UserProfile } from '@/types/twiggy';

interface HeaderProps {
  profile: UserProfile | null;
  showExplore: boolean;
  onToggleExplore: () => void;
  onOpenProfile: () => void;
  onOpenMcp: () => void;
  onSignOut: () => void;
}

export function Header({
  profile,
  showExplore,
  onToggleExplore,
  onOpenProfile,
  onOpenMcp,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="h-14 border-b border-[#E5E2DC] px-4 sm:px-6 flex items-center justify-between bg-white">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-8 w-8 rounded-lg bg-[#EA580C] flex items-center justify-center text-white shrink-0">
          <Flame className="w-4 h-4" />
        </div>
        <span className="font-bold text-base tracking-tight text-zinc-900 shrink-0">
          Twiggy Genie
        </span>

        {profile && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="hidden md:inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[#F3F2EE] hover:border-[#EA580C]/60 text-zinc-700 border border-[#E5E2DC] transition truncate cursor-pointer"
          >
            <MapPin className="w-3 h-3 text-[#EA580C]" />
            <span className="font-medium">{profile.city}</span>
            <span className="text-zinc-400">·</span>
            <span className="uppercase font-semibold text-emerald-700">{profile.diet}</span>
            {profile.allergens.length > 0 && (
              <>
                <span className="text-zinc-400">·</span>
                <span className="text-red-700">no {profile.allergens.join(', ')}</span>
              </>
            )}
            <span className="text-zinc-400">·</span>
            <span>₹{profile.defaultBudget}</span>
          </button>
        )}
      </div>

      <nav aria-label="Workspace actions" className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleExplore}
          className={`text-xs px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition cursor-pointer ${
            showExplore
              ? 'bg-[#EA580C] text-white border-[#EA580C] font-semibold'
              : 'bg-white text-zinc-700 border-[#E5E2DC] hover:bg-[#F3F2EE]'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Explore Menus</span>
        </button>

        <button
          type="button"
          onClick={onOpenMcp}
          className="text-xs px-3 py-1.5 rounded-lg bg-white border border-[#E5E2DC] hover:bg-[#F3F2EE] text-zinc-800 flex items-center gap-1.5 transition cursor-pointer"
          title="Connect external AI assistants"
        >
          <Plug className="w-3.5 h-3.5 text-[#EA580C]" />
          <span className="hidden sm:inline">Connect AI</span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="text-xs p-1.5 sm:px-3 sm:py-1.5 rounded-lg bg-white border border-[#E5E2DC] hover:bg-[#F3F2EE] text-zinc-700 flex items-center gap-1.5 transition cursor-pointer"
          aria-label="Edit dietary and delivery profile"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Profile</span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="text-xs p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-[#F3F2EE] flex items-center gap-1 transition cursor-pointer"
          aria-label="Sign out"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </nav>
    </header>
  );
}
