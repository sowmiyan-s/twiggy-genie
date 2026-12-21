'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Plus, Search, Star } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { CartState, DishItem, RestaurantItem } from '@/types/twiggy';
import { DietBadge } from './DietBadge';

export function ExploreDrawer({
  token,
  onCartUpdated,
}: {
  token: string;
  onCartUpdated: (cart: CartState) => void;
}) {
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [selected, setSelected] = useState<RestaurantItem | null>(null);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    twiggyApi
      .searchRestaurants(token, query)
      .then((d) => setRestaurants(d.restaurants))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false));
  }, [token, query]);

  async function openMenu(rest: RestaurantItem) {
    setSelected(rest);
    setError('');
    try {
      const data = await twiggyApi.getMenu(token, rest.id);
      setDishes(data.dishes);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load menu');
    }
  }

  async function handleAdd(dishId: string) {
    setError('');
    try {
      const updated = await twiggyApi.addCartItem(token, dishId, 1);
      onCartUpdated(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Blocked by guardrail');
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#0F0E0D] p-4 space-y-4 overflow-y-auto">
      {selected ? (
        <>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setError('');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-100 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to restaurants
          </button>

          <div className="rounded-2xl border border-[#2E2925] bg-[#181614] p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">{selected.name}</h3>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  selected.is_open
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-red-500/15 text-red-300'
                }`}
              >
                {selected.is_open ? 'OPEN' : 'CLOSED'}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-1">
              {selected.cuisine} · ★ {selected.rating} · {selected.eta_minutes} mins
            </p>
          </div>

          {error && (
            <div className="text-xs p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-2">
            {dishes.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-[#2E2925] bg-[#181614] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <DietBadge vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                    <p className="text-xs font-semibold truncate">{d.name}</p>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1">
                    ₹{d.price} · Spice {d.spice_level}/5
                    {d.allergens.length > 0 ? ` · Contains: ${d.allergens.join(', ')}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!selected.is_open || d.compatible_with_profile === false}
                  onClick={() => handleAdd(d.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#FF6B2C] disabled:bg-[#221F1C] disabled:text-stone-500 text-black text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="relative">
            <Search className="w-4 h-4 text-stone-500 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants or dishes..."
              className="w-full rounded-xl bg-[#181614] border border-[#2E2925] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#FF6B2C]"
            />
          </div>

          {loading ? (
            <p className="text-xs text-stone-500">Loading restaurants…</p>
          ) : (
            <div className="space-y-2.5">
              {restaurants.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => openMenu(r)}
                  className="w-full text-left rounded-2xl border border-[#2E2925] bg-[#181614] hover:border-[#FF6B2C]/50 p-3.5 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{r.name}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-amber-400 font-medium">
                      <Star className="w-3 h-3 fill-amber-400" /> {r.rating}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-stone-400 mt-1">
                    <span>
                      {r.cuisine} · {r.city}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {r.eta_minutes}m ·{' '}
                      <span className={r.is_open ? 'text-emerald-400' : 'text-red-400'}>
                        {r.is_open ? 'Open' : 'Closed'}
                      </span>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
