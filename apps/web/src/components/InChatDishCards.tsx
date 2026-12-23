'use client';

import React, { useState } from 'react';
import { Clock, Flame, Star, Minus, Plus, Heart } from 'lucide-react';
import type { CartState, ToolCallTrace } from '@/types/twiggy';
import { DietBadge } from './DietBadge';
import { extractDishesFromTraces, type ExtractedDish } from '@/lib/dishRecommendations';
import { FALLBACK_FOOD_IMAGE_URL, getDishImageUrl } from '@/lib/dishImages';

export function InChatDishCards({ traces, assistantText, cart, onAddDish, onUpdateQty, onPreviewCart, favorites, onToggleFavorite }: {
  traces: ToolCallTrace[];
  assistantText?: string;
  cart: CartState | null;
  onAddDish: (dishId: string, restaurantId: string, restaurantName: string, quantity: number) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  onPreviewCart?: () => void;
  favorites: Record<string, string>;
  onToggleFavorite: (id: string, restaurantId: string) => Promise<void>;
}) {
  const dishes = extractDishesFromTraces(traces, assistantText);
  if (!dishes.length) return null;
  return (
    <div className="mt-3 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
      {dishes.map((dish, index) => (
        <DishCard key={dish.id} dish={dish} index={index} quantity={cart?.items.find((item) => item.dish_id === dish.id)?.quantity ?? 0}
          onAddDish={onAddDish} onUpdateQty={onUpdateQty} saved={Boolean(favorites[dish.id])} onToggleFavorite={onToggleFavorite} />
      ))}
      {Boolean(cart?.items.length) && onPreviewCart && (
        <button type="button" onClick={onPreviewCart} className="sm:col-span-2 rounded-xl bg-orange-700 px-4 py-3 text-sm font-semibold text-white">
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
    <article className="group overflow-hidden rounded-2xl border border-zinc-200/90 bg-white flex flex-col shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-orange-200 transition-all duration-200">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
        <img
          src={getDishImageUrl(dish.name, dish.id)}
          alt={dish.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/45 to-transparent" />
        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-zinc-800 shadow-xs backdrop-blur-xs">
          <Flame size={12} className="text-[#EA580C]" /> {dish.spiceLevel}/5
        </span>
        <span className="absolute left-2.5 bottom-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-zinc-900 shadow-xs backdrop-blur-xs">
          &#8377;{dish.price}
        </span>
      </div>
      <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <DietBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
            <button type="button" disabled={busy} aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${dish.name} favorite`}
              onClick={() => void run(() => onToggleFavorite(dish.id, dish.restaurantId))} className="p-1.5 rounded-full text-orange-700 hover:bg-orange-50 transition cursor-pointer">
              <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>
          <h3 className="font-semibold text-sm leading-snug text-zinc-900">{index + 1}. {dish.name}</h3>
          <p className="text-xs text-zinc-500">{dish.restaurantName}</p>
          {dish.allergens.length > 0 && <p className="text-xs text-red-700">Contains: {dish.allergens.join(', ')}</p>}
          <div className="flex flex-wrap gap-3 text-xs text-zinc-600 pt-0.5">
            {dish.etaMinutes !== undefined && <span className="flex items-center gap-1"><Clock size={13} /> {dish.etaMinutes} min</span>}
            {dish.restaurantRating !== undefined && <span className="flex items-center gap-1"><Star size={13} className="fill-amber-400 text-amber-400" /> {dish.restaurantRating}</span>}
          </div>
        </div>
        {quantity > 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-orange-50 p-1 text-sm">
            <span className="pl-2 font-medium text-orange-900">In cart</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={busy} aria-label={`Decrease ${dish.name}`} onClick={() => void run(() => onUpdateQty(dish.id, quantity - 1))} className="min-h-11 min-w-11 flex items-center justify-center"><Minus size={16} /></button>
              <span>{quantity}</span>
              <button type="button" disabled={busy} aria-label={`Increase ${dish.name}`} onClick={() => void run(() => onUpdateQty(dish.id, quantity + 1))} className="min-h-11 min-w-11 flex items-center justify-center"><Plus size={16} /></button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-xl border border-zinc-200">
              <button type="button" aria-label={`Decrease ${dish.name} quantity`} disabled={selected <= 1 || busy} onClick={() => setSelected(selected - 1)} className="p-2 disabled:opacity-40"><Minus size={14} /></button>
              <span className="text-sm">{selected}</span>
              <button type="button" aria-label={`Increase ${dish.name} quantity`} disabled={selected >= 20 || busy} onClick={() => setSelected(selected + 1)} className="p-2 disabled:opacity-40"><Plus size={14} /></button>
            </div>
            <button type="button" disabled={busy} onClick={() => void run(() => onAddDish(dish.id, dish.restaurantId, dish.restaurantName, selected))} className="flex-1 rounded-xl bg-orange-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Adding...' : 'Add'}</button>
          </div>
        )}
      </div>
    </article>
  );
}
