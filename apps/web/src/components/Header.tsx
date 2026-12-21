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
    <header className="h-14 border-b border-[#2E2925] px-4 sm:px-6 flex items-center justify-between bg-[#181614]/95 backdrop-blur">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-8 w-8 rounded-lg bg-[#FF6B2C] flex items-center justify-center text-black shrink-0">
          <Flame className="w-4 h-4" />
        </div>
        <span className="font-bold text-base tracking-tight shrink-0">Twiggy Genie</span>

        {profile && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="hidden md:inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[#221F1C] hover:border-[#FF6B2C]/60 text-stone-300 border border-[#2E2925] transition truncate"
          >
            <MapPin className="w-3 h-3 text-[#FF6B2C]" />
            <span>{profile.city}</span>
            <span className="text-stone-500">·</span>
            <span className="uppercase font-semibold text-emerald-400">{profile.diet}</span>
            {profile.allergens.length > 0 && (
              <>
                <span className="text-stone-500">·</span>
                <span className="text-red-300">no {profile.allergens.join(', ')}</span>
              </>
            )}
            <span className="text-stone-500">·</span>
            <span>₹{profile.defaultBudget}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleExplore}
          className={`text-xs px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition cursor-pointer ${
            showExplore
              ? 'bg-[#FF6B2C] text-black border-[#FF6B2C] font-semibold'
              : 'bg-[#221F1C] text-stone-300 border-[#2E2925] hover:border-stone-600'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Explore Menus</span>
        </button>

        <button
          type="button"
          onClick={onOpenMcp}
          className="text-xs px-3 py-1.5 rounded-lg bg-[#221F1C] border border-[#2E2925] hover:border-[#FF6B2C]/50 text-stone-200 flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plug className="w-3.5 h-3.5 text-[#FF6B2C]" />
          <span className="hidden sm:inline">MCP</span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="text-xs p-1.5 sm:px-3 sm:py-1.5 rounded-lg bg-[#221F1C] border border-[#2E2925] hover:border-stone-600 text-stone-300 flex items-center gap-1.5 transition cursor-pointer"
          title="Edit Profile"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Profile</span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="text-xs p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-[#221F1C] flex items-center gap-1 transition cursor-pointer"
          title="Sign out"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
