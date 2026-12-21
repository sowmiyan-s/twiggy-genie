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
    <div className="flex flex-col h-full bg-[#F8F7F4] p-4 sm:p-5 space-y-4 overflow-y-auto">
      {selected ? (
        <>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setError('');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to restaurants
          </button>

          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-zinc-900">{selected.name}</h3>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  selected.is_open
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {selected.is_open ? 'OPEN' : 'CLOSED'}
              </span>
            </div>
            <p className="text-xs text-zinc-600 mt-1">
              {selected.cuisine} · ★ {selected.rating} · {selected.eta_minutes} mins
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800"
            >
              {error}
            </div>
          )}

          <div className="space-y-2">
            {dishes.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-[#E5E2DC] bg-white p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <DietBadge vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                    <p className="text-xs font-semibold text-zinc-900 truncate">{d.name}</p>
                  </div>
                  <p className="text-[11px] text-zinc-600 mt-1">
                    ₹{d.price} · Spice {d.spice_level}/5
                    {d.allergens.length > 0 ? ` · Contains: ${d.allergens.join(', ')}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!selected.is_open || d.compatible_with_profile === false}
                  onClick={() => handleAdd(d.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#DC4C07] disabled:bg-[#F3F2EE] disabled:text-zinc-400 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
            <label htmlFor="explore-search" className="sr-only">
              Search restaurants or dishes
            </label>
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              id="explore-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants or dishes..."
              className="w-full rounded-xl bg-white border border-[#E5E2DC] pl-9 pr-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          {loading ? (
            <p className="text-xs text-zinc-500">Loading restaurants…</p>
          ) : restaurants.length === 0 ? (
            <p className="text-xs text-zinc-500">No matching restaurants found.</p>
          ) : (
            <div className="space-y-2.5">
              {restaurants.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => openMenu(r)}
                  className="w-full text-left rounded-2xl border border-[#E5E2DC] bg-white hover:border-[#EA580C]/60 p-3.5 transition shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-zinc-900">{r.name}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-amber-700 font-semibold">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {r.rating}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-600 mt-1">
                    <span>
                      {r.cuisine} · {r.city}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {r.eta_minutes}m ·{' '}
                      <span
                        className={
                          r.is_open ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'
                        }
                      >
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
