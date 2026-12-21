'use client';

import React, { useState } from 'react';
import { Check, Clock, Flame, Plus, Star } from 'lucide-react';
import type { ToolCallTrace } from '@/types/twiggy';
import { DietBadge } from './DietBadge';

interface ExtractedDish {
  id: string;
  name: string;
  restaurantName: string;
  etaMinutes?: number;
  restaurantRating?: number;
  price: number;
  vegType: string;
  jainFriendly?: boolean;
  spiceLevel: number;
}

function extractDishesFromTraces(traces: ToolCallTrace[]): ExtractedDish[] {
  const seen = new Set<string>();
  const dishes: ExtractedDish[] = [];

  for (const tc of traces) {
    if (tc.isError || !tc.result || typeof tc.result !== 'object') continue;
    const res = tc.result as Record<string, unknown>;

    if (tc.name === 'search_restaurants' && Array.isArray(res.restaurants)) {
      for (const r of res.restaurants as Array<Record<string, unknown>>) {
        const restName = String(r.name ?? '');
        const eta = typeof r.eta_minutes === 'number' ? r.eta_minutes : undefined;
        const rating = typeof r.rating === 'number' ? r.rating : undefined;
        const matching = Array.isArray(r.matching_dishes) ? r.matching_dishes : [];
        for (const d of matching as Array<Record<string, unknown>>) {
          const id = String(d.id ?? '');
          if (!id || seen.has(id)) continue;
          seen.add(id);
          dishes.push({
            id,
            name: String(d.name ?? ''),
            restaurantName: restName,
            etaMinutes: eta,
            restaurantRating: rating,
            price: Number(d.price ?? 0),
            vegType: String(d.veg_type ?? 'veg'),
            jainFriendly: Boolean(d.jain_friendly),
            spiceLevel: Number(d.spice_level ?? 1),
          });
        }
      }
    }

    if (tc.name === 'get_menu' && Array.isArray(res.dishes) && res.restaurant) {
      const rest = res.restaurant as Record<string, unknown>;
      const restName = String(rest.name ?? '');
      const eta = typeof rest.eta_minutes === 'number' ? rest.eta_minutes : undefined;
      const rating = typeof rest.rating === 'number' ? rest.rating : undefined;
      for (const d of res.dishes as Array<Record<string, unknown>>) {
        if (d.compatible_with_profile === false) continue;
        const id = String(d.id ?? '');
        if (!id || seen.has(id)) continue;
        seen.add(id);
        dishes.push({
          id,
          name: String(d.name ?? ''),
          restaurantName: restName,
          etaMinutes: eta,
          restaurantRating: rating,
          price: Number(d.price ?? 0),
          vegType: String(d.veg_type ?? 'veg'),
          jainFriendly: Boolean(d.jain_friendly),
          spiceLevel: Number(d.spice_level ?? 1),
        });
      }
    }
  }

  return dishes.slice(0, 6);
}

export function InChatDishCards({
  traces,
  onAddDish,
}: {
  traces: ToolCallTrace[];
  onAddDish: (dishId: string) => Promise<void>;
}) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const dishes = extractDishesFromTraces(traces);

  if (dishes.length === 0) return null;

  async function handleAdd(dishId: string) {
    setAddingId(dishId);
    try {
      await onAddDish(dishId);
      setAddedId(dishId);
      setTimeout(() => setAddedId(null), 1500);
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
      {dishes.map((d) => {
        const isAdded = addedId === d.id;
        return (
          <div
            key={d.id}
            className="rounded-2xl border border-zinc-200 bg-white p-3.5 flex flex-col justify-between gap-2.5 shadow-2xs hover:border-[#EA580C]/60 transition"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <DietBadge vegType={d.vegType} jainFriendly={d.jainFriendly} />
                <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-0.5">
                    <Flame className="w-3 h-3 text-[#EA580C]" /> {d.spiceLevel}/5
                  </span>
                  {d.etaMinutes !== undefined && (
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="w-3 h-3" /> {d.etaMinutes}m
                    </span>
                  )}
                </div>
              </div>
              <p className="text-sm font-semibold text-zinc-900 mt-1.5 leading-snug">{d.name}</p>
              <p className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                <span className="truncate">{d.restaurantName}</span>
                {d.restaurantRating !== undefined && (
                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-medium shrink-0">
                    · <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />{' '}
                    {d.restaurantRating}
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
              <span className="text-sm font-bold text-zinc-900">₹{d.price}</span>
              <button
                type="button"
                disabled={addingId === d.id}
                onClick={() => handleAdd(d.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  isAdded
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#EA580C] hover:bg-[#DC4C07] text-white'
                }`}
              >
                {isAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                {isAdded ? 'Added' : 'Add'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
