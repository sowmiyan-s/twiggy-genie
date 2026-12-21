'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Flame, Minus, Plus, Search, Star } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { CartState, DishItem, RestaurantItem } from '@/types/twiggy';
import { DietBadge } from './DietBadge';

const CUISINES = ['All', 'South Indian', 'North Indian', 'Biryani', 'Chinese', 'Street Food', 'Desserts'];

export function ExploreDrawer({
  token,
  city,
  diet,
  cart,
  onCartUpdated,
  onUpdateQty,
}: {
  token: string;
  city?: string;
  diet?: string;
  cart: CartState | null;
  onCartUpdated: (cart: CartState) => void;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('All');
  const [sortBy, setSortBy] = useState<'recommended' | 'eta' | 'rating'>('recommended');
  const [under300, setUnder300] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);

  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [selected, setSelected] = useState<RestaurantItem | null>(null);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [addedDishId, setAddedDishId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    setSelected(null);
    twiggyApi
      .searchRestaurants(token, {
        query: query || undefined,
        cuisine: cuisine === 'All' ? undefined : cuisine,
        max_price: under300 ? 300 : undefined,
        spicy: spicyOnly,
        open_only: openOnly,
      })
      .then((d) => setRestaurants(d.restaurants))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false));
  }, [token, city, diet, query, cuisine, under300, spicyOnly, openOnly]);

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

  const [pendingSwitchDishId, setPendingSwitchDishId] = useState<string | null>(null);

  async function handleAdd(dishId: string, forceSwitch = false) {
    setError('');
    if (
      !forceSwitch &&
      selected &&
      cart?.restaurant &&
      cart.items.length > 0 &&
      cart.restaurant.id !== selected.id
    ) {
      setPendingSwitchDishId(dishId);
      return;
    }
    setPendingSwitchDishId(null);
    try {
      const updated = await twiggyApi.addCartItem(token, dishId, 1);
      onCartUpdated(updated);
      setAddedDishId(dishId);
      setTimeout(() => setAddedDishId(null), 1200);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Blocked by guardrail');
    }
  }

  return (
    <div className="flex flex-col h-full bg-dot-grid p-4 sm:p-6 space-y-4 overflow-y-auto">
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

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-zinc-900">{selected.name}</h3>
              <span
                className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold ${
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

          {!selected.is_open && (
            <div
              role="status"
              className="text-xs p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-medium"
            >
              This restaurant is currently closed and not accepting orders.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="text-xs p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800"
            >
              {error}
            </div>
          )}

          {pendingSwitchDishId && cart?.restaurant && (
            <div
              role="alert"
              className="text-xs p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between gap-2"
            >
              <span>
                Your cart has items from <strong>{cart.restaurant.name}</strong>. Replace cart with{' '}
                <strong>{selected.name}</strong>?
              </span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingSwitchDishId(null)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 font-medium cursor-pointer"
                >
                  Keep
                </button>
                <button
                  type="button"
                  onClick={() => handleAdd(pendingSwitchDishId, true)}
                  className="px-2.5 py-1 rounded-lg bg-[#EA580C] text-white font-semibold cursor-pointer"
                >
                  Replace
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {dishes.map((d) => {
              const isAdded = addedDishId === d.id;
              const inCart = cart?.items.find((i) => i.dish_id === d.id);
              const blockedByProfile = d.compatible_with_profile === false;
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-3.5 flex flex-col justify-between gap-3 shadow-2xs hover:border-zinc-300 transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <DietBadge vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-500">
                        <Flame className="w-3 h-3 text-[#EA580C]" /> {d.spice_level}/5
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900 mt-2">{d.name}</p>
                    {d.allergens.length > 0 && (
                      <p className="text-[11px] text-red-700 mt-0.5">
                        Contains: {d.allergens.join(', ')}
                      </p>
                    )}
                    {blockedByProfile && (
                      <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                        Not compatible with your diet/allergen profile
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                    <span className="text-sm font-bold text-zinc-900">₹{d.price}</span>
                    {inCart && selected.is_open && !blockedByProfile ? (
                      <div className="inline-flex items-center gap-1.5 bg-[#F3F2EE] rounded-full px-2 py-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(d.id, inCart.quantity - 1)}
                          aria-label={`Decrease ${d.name}`}
                          className="h-5 w-5 rounded-full bg-white hover:bg-zinc-200 flex items-center justify-center text-zinc-800 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-semibold w-4 text-center text-zinc-900">
                          {inCart.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(d.id, inCart.quantity + 1)}
                          aria-label={`Increase ${d.name}`}
                          className="h-5 w-5 rounded-full bg-white hover:bg-zinc-200 flex items-center justify-center text-zinc-800 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!selected.is_open || blockedByProfile}
                        onClick={() => handleAdd(d.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                          isAdded
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#EA580C] hover:bg-[#DC4C07] disabled:bg-zinc-100 disabled:text-zinc-400 text-white'
                        }`}
                      >
                        {isAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        {!selected.is_open
                          ? 'Closed'
                          : blockedByProfile
                            ? 'Blocked'
                            : isAdded
                              ? 'Added'
                              : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <label htmlFor="explore-search" className="sr-only">
                  Search restaurants or dishes
                </label>
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-2.5" />
                <input
                  id="explore-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Semantic search: e.g. spicy paneer, sweet dessert, masala dosa..."
                  className="w-full rounded-full bg-white border border-zinc-200 pl-10 pr-4 py-2 text-xs text-zinc-900 shadow-2xs focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <button
                type="button"
                onClick={() => setUnder300((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                  under300
                    ? 'bg-[#EA580C] text-white border-[#EA580C] font-semibold'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                Under ₹300
              </button>
              <button
                type="button"
                onClick={() => setSpicyOnly((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                  spicyOnly
                    ? 'bg-[#EA580C] text-white border-[#EA580C] font-semibold'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                Spicy
              </button>
              <button
                type="button"
                onClick={() => setOpenOnly((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                  openOnly
                    ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                Open Now
              </button>

              <label htmlFor="explore-sort" className="sr-only">
                Sort restaurants
              </label>
              <select
                id="explore-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'recommended' | 'eta' | 'rating')}
                className="px-3 py-1.5 rounded-full text-xs border border-zinc-200 bg-white text-zinc-700 cursor-pointer"
              >
                <option value="recommended">Sort: Recommended</option>
                <option value="eta">Fastest ETA</option>
                <option value="rating">Highest Rating</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CUISINES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCuisine(c)}
                  className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
                    cuisine === c
                      ? 'bg-zinc-900 text-white border-zinc-900 font-medium'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-zinc-500">Loading restaurants…</p>
          ) : restaurants.length === 0 ? (
            <p className="text-xs text-zinc-500">No matching restaurants found.</p>
          ) : (
            <>
              <p className="text-[11px] text-zinc-500">
                Showing {restaurants.length} restaurants in {city ?? 'your city'} · filtered for{' '}
                <span className="font-semibold uppercase text-emerald-700">{diet ?? 'veg'}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[...restaurants]
                .sort((a, b) => {
                  if (sortBy === 'eta') return a.eta_minutes - b.eta_minutes;
                  if (sortBy === 'rating') return b.rating - a.rating;
                  return 0;
                })
                .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => openMenu(r)}
                  className="w-full text-left rounded-2xl border border-zinc-200 bg-white hover:border-[#EA580C] hover:shadow-sm p-4 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-zinc-900 truncate">{r.name}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold shrink-0">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {r.rating}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-600 mt-2">
                    <span>
                      {r.cuisine} · {r.city}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {r.eta_minutes}m ·{' '}
                      <span
                        className={
                          r.is_open ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'
                        }
                      >
                        {r.is_open ? 'Open' : 'Closed'}
                      </span>
                    </span>
                  </div>
                </button>
              ))}
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
