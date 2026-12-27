'use client';

import React, { useState } from 'react';
import { Clock, Flame, Star, Minus, Plus, Heart, Loader2 } from 'lucide-react';
import type { CartState, ToolCallTrace } from '@/types/twiggy';
import { DietBadge } from './DietBadge';
import { extractDishesFromTraces, type ExtractedDish } from '@/lib/dishRecommendations';
import { FALLBACK_FOOD_IMAGE_URL, getDishImageUrl } from '@/lib/dishImages';
import { formatAllergens } from '@/lib/formatters';

export function InChatDishCards({ traces, assistantText, cart, onAddDish, onUpdateQty, onPreviewCart, favorites, onToggleFavorite, compact = false }: {
  traces: ToolCallTrace[];
  assistantText?: string;
  cart: CartState | null;
  onAddDish: (dishId: string, restaurantId: string, restaurantName: string, quantity: number) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  onPreviewCart?: () => void;
  favorites: Record<string, string>;
  onToggleFavorite: (id: string, restaurantId: string) => Promise<void>;
  compact?: boolean;
}) {
  const dishes = extractDishesFromTraces(traces, assistantText);
  if (!dishes.length) return null;
  return (
    <div className={`mt-2.5 grid w-full max-w-2xl gap-2 sm:gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-2'}`}>
      {dishes.map((dish, index) => (
        <DishCard key={dish.id} dish={dish} index={index} quantity={cart?.items.find((item) => item.dish_id === dish.id)?.quantity ?? 0}
          onAddDish={onAddDish} onUpdateQty={onUpdateQty} saved={Boolean(favorites[dish.id])} onToggleFavorite={onToggleFavorite} />
      ))}
      {Boolean(cart?.items.length) && onPreviewCart && (
        <button type="button" onClick={onPreviewCart} className={`${compact ? '' : 'col-span-2'} rounded-xl bg-[#FF2E43] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer`}>
          Review cart &middot; &#8377;{cart?.total}
        </button>
      )}
    </div>
  );
}

function DishCard({ dish, index, quantity, onAddDish, onUpdateQty, saved, onToggleFavorite }: {
  dish: ExtractedDish;
  index: number;
  quantity: number;
  onAddDish: (dishId: string, restaurantId: string, restaurantName: string, quantity: number) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  saved: boolean;
  onToggleFavorite: (id: string, restaurantId: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState(1);
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  }
  return (
    <article className="group overflow-hidden rounded-xl sm:rounded-2xl border border-zinc-200/90 bg-white flex flex-col shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-red-200 transition-all duration-200">
      <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden bg-zinc-100">
        <img
          src={getDishImageUrl(dish.name, dish.id)}
          alt={dish.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/45 to-transparent" />
        <span className="absolute right-1.5 top-1.5 sm:right-2.5 sm:top-2.5 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-1.5 py-0.5 sm:px-2 text-[10px] sm:text-[11px] font-semibold text-zinc-800 shadow-xs backdrop-blur-xs">
          <Flame size={11} className="text-[#FF2E43]" /> {dish.spiceLevel}/5
        </span>
        <span className="absolute left-1.5 bottom-1.5 sm:left-2.5 sm:bottom-2.5 rounded-full bg-white/95 px-2 py-0.5 text-[11px] sm:text-xs font-bold text-zinc-900 shadow-xs backdrop-blur-xs">
          &#8377;{dish.price}
        </span>
      </div>
      <div className="p-2.5 sm:p-3.5 space-y-1.5 sm:space-y-2 flex-1 flex flex-col justify-between">
        <div className="space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between gap-1 sm:gap-2">
            <DietBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
            <button type="button" disabled={busy} aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${dish.name} favorite`}
              onClick={() => void run(() => onToggleFavorite(dish.id, dish.restaurantId))} className="p-1 sm:p-1.5 rounded-full text-[#FF2E43] hover:bg-[#FFF1F2] transition cursor-pointer">
              <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>
          <h3 className="font-semibold text-xs sm:text-sm leading-snug text-zinc-900 line-clamp-2">{index + 1}. {dish.name}</h3>
          <p className="text-[11px] sm:text-xs text-zinc-500 truncate">{dish.restaurantName}</p>
          {dish.allergens.length > 0 && <p className="text-[11px] text-red-700 line-clamp-1">Contains: {formatAllergens(dish.allergens)}</p>}
          <div className="flex flex-wrap gap-2 sm:gap-3 text-[11px] sm:text-xs text-zinc-600 pt-0.5">
            {dish.etaMinutes !== undefined && <span className="flex items-center gap-1"><Clock size={12} /> {dish.etaMinutes}m</span>}
            {dish.restaurantRating !== undefined && <span className="flex items-center gap-1"><Star size={12} className="fill-amber-400 text-amber-400" /> {dish.restaurantRating}</span>}
          </div>
        </div>
        {quantity > 0 ? (
          <div className="flex items-center justify-between gap-1 rounded-lg sm:rounded-xl bg-[#FFF1F2] p-0.5 sm:p-1 text-xs sm:text-sm">
            <span className="pl-2 font-medium text-red-900">In cart</span>
            <div className="flex items-center gap-1 sm:gap-2">
              <button type="button" disabled={busy} aria-label={`Decrease ${dish.name}`} onClick={() => void run(() => onUpdateQty(dish.id, quantity - 1))} className="min-h-9 min-w-9 sm:min-h-11 sm:min-w-11 flex items-center justify-center"><Minus size={14} /></button>
              <span>{quantity}</span>
              <button type="button" disabled={busy} aria-label={`Increase ${dish.name}`} onClick={() => void run(() => onUpdateQty(dish.id, quantity + 1))} className="min-h-9 min-w-9 sm:min-h-11 sm:min-w-11 flex items-center justify-center"><Plus size={14} /></button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="flex items-center rounded-lg sm:rounded-xl border border-zinc-200">
              <button type="button" aria-label={`Decrease ${dish.name} quantity`} disabled={selected <= 1 || busy} onClick={() => setSelected(selected - 1)} className="p-1.5 sm:p-2 disabled:opacity-40"><Minus size={12} /></button>
              <span className="text-xs sm:text-sm px-0.5">{selected}</span>
              <button type="button" aria-label={`Increase ${dish.name} quantity`} disabled={selected >= 20 || busy} onClick={() => setSelected(selected + 1)} className="p-1.5 sm:p-2 disabled:opacity-40"><Plus size={12} /></button>
            </div>
            <button type="button" disabled={busy} onClick={() => void run(() => onAddDish(dish.id, dish.restaurantId, dish.restaurantName, selected))} className="flex-1 rounded-lg sm:rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] active:scale-[0.98] transition px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-semibold text-white disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer">
              {busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Adding…</> : 'Add'}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
