'use client';

import React from 'react';
import { Clock, Flame, Star } from 'lucide-react';
import type { CartState, ToolCallTrace } from '@/types/twiggy';
import { DietBadge } from './DietBadge';
import { extractDishesFromTraces } from '@/lib/dishRecommendations';

export function InChatDishCards({ traces }: {
  traces: ToolCallTrace[];
  cart: CartState | null;
  onAddDish: (dishId: string, restaurantId: string, restaurantName: string) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  onPreviewCart?: () => void;
}) {
  const dishes = extractDishesFromTraces(traces);
  if (!dishes.length) return null;
  return (
    <div className="mt-3 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
      {dishes.map((dish, index) => (
        <article key={dish.id} className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <DietBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
            <span className="text-xs text-zinc-600">₹{dish.price}</span>
          </div>
          <h3 className="font-semibold text-sm">{index + 1}. {dish.name}</h3>
          <p className="text-xs text-zinc-600">{dish.restaurantName}</p>
          <div className="flex flex-wrap gap-3 text-xs text-zinc-600">
            {dish.etaMinutes !== undefined && <span className="flex items-center gap-1"><Clock size={13} /> {dish.etaMinutes} min</span>}
            <span className="flex items-center gap-1"><Flame size={13} /> {dish.spiceLevel}/5</span>
            {dish.restaurantRating !== undefined && <span className="flex items-center gap-1"><Star size={13} /> {dish.restaurantRating}</span>}
          </div>
        </article>
      ))}
    </div>
  );
}
