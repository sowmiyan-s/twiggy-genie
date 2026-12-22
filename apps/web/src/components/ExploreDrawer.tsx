'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Flame, Heart, Minus, Plus, Search, Star } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { CartState, DishItem, RestaurantItem } from '@/types/twiggy';
import { DietBadge } from './DietBadge';
import { getDishImageUrl } from '@/lib/dishImages';

const CUISINES = ['All', 'South Indian', 'North Indian', 'Biryani', 'Chinese', 'Street Food', 'Desserts'];

export function ExploreDrawer({
  token,
  userId,
  city,
  diet,
  cart,
  onCartUpdated,
  onUpdateQty,
}: {
  token: string;
  userId?: string;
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
  const [maxEta, setMaxEta] = useState(0);
  const [minRating, setMinRating] = useState(0);

  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [selected, setSelected] = useState<RestaurantItem | null>(null);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [addedDishId, setAddedDishId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [menuLoading, setMenuLoading] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, string>>({});
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setFavorites({});
    if (!userId) return;
    void (async () => {
      try {
        let data = await twiggyApi.getFavorites(token);
        // Preserve favorites saved by earlier versions on this device.
        const key = `twiggy_favorites_${userId}`;
        const legacy = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, string>;
        if (legacy && !Array.isArray(legacy) && typeof legacy === 'object') {
          for (const id of Object.keys(legacy)) {
            if (!(id in data.favorites)) await twiggyApi.setFavorite(token, id, true);
          }
          if (Object.keys(legacy).length) {
            data = await twiggyApi.getFavorites(token);
            localStorage.removeItem(key);
          }
        }
        if (active) setFavorites(data.favorites);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Could not load favorites');
      }
    })();
    return () => { active = false; };
  }, [token, userId]);

  async function toggleFavorite(dishId: string, restaurantId: string) {
    if (!userId || favoriteBusy) return;
    setFavoriteBusy(true);
    setError('');
    const saved = !favorites[dishId];
    try {
      await twiggyApi.setFavorite(token, dishId, saved);
      setFavorites((prev) => {
        const next = { ...prev };
        if (saved) next[dishId] = restaurantId;
        else delete next[dishId];
        return next;
      });
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save favorite'); }
    finally { setFavoriteBusy(false); }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => { void twiggyApi
      .searchRestaurants(token, {
        query: query || undefined,
        cuisine: cuisine === 'All' ? undefined : cuisine,
        max_price: under300 ? 300 : undefined,
        spicy: spicyOnly,
        open_only: openOnly,
        max_eta: maxEta || undefined,
        min_rating: minRating || undefined,
      })
      .then((d) => { if (active) setRestaurants(d.restaurants); })
      .catch((e) => { if (active) { setRestaurants([]); setError(e instanceof Error ? e.message : 'Failed to load'); } })
      .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [token, city, diet, query, cuisine, under300, spicyOnly, openOnly, maxEta, minRating]);

  async function openMenu(rest: RestaurantItem) {
    setSelected(rest);
    setDishes([]);
    setMenuLoading(true);
    setError('');
    try {
      const data = await twiggyApi.getMenu(token, rest.id);
      setDishes(data.dishes);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load menu');
    } finally {
      setMenuLoading(false);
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
                Remove {cart.items.map((i) => i.quantity + ' x ' + i.name).join(', ')} from <strong>{cart.restaurant.name}</strong> and add a dish from{' '}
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

          {menuLoading && <p role="status" className="text-sm text-zinc-600">Loading menu…</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {dishes.map((d) => {
              const isAdded = addedDishId === d.id;
              const inCart = cart?.items.find((i) => i.dish_id === d.id);
              const blockedByProfile = d.compatible_with_profile === false;
              return (
                <div
                  key={d.id}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-white flex flex-col justify-between shadow-2xs hover:border-zinc-300 transition"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
                      <img
                        src={getDishImageUrl(d.name, d.id, selected.cuisine)}
                        alt={d.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </div>
                    <div className="p-3.5 pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <DietBadge vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-500">
                        <Flame className="w-3 h-3 text-[#EA580C]" /> {d.spice_level}/5
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <p className="text-sm font-semibold text-zinc-900">{d.name}</p>
                      <button type="button" disabled={favoriteBusy} onClick={() => void toggleFavorite(d.id, selected.id)} aria-label={favorites[d.id] ? `Remove ${d.name} from favorites` : `Save ${d.name} to favorites`} aria-pressed={!!favorites[d.id]} className="p-2 text-orange-700">
                        <Heart size={18} fill={favorites[d.id] ? 'currentColor' : 'none'} />
                      </button>
                    </div>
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
                  </div>

                  <div className="flex items-center justify-between mx-3.5 mb-3.5 pt-2.5 mt-3 border-t border-zinc-100">
                    <span className="text-sm font-bold text-zinc-900">₹{d.price}</span>
                    {inCart && selected.is_open && !blockedByProfile ? (
                      <div className="inline-flex items-center gap-1.5 bg-[#F3F2EE] rounded-full px-2 py-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(d.id, inCart.quantity - 1)}
                          aria-label={`Decrease ${d.name}`}
                          className="h-9 w-9 rounded-full bg-white hover:bg-zinc-200 flex items-center justify-center text-zinc-800 cursor-pointer"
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
                          className="h-9 w-9 rounded-full bg-white hover:bg-zinc-200 flex items-center justify-center text-zinc-800 cursor-pointer"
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
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`px-3 py-2 rounded-full text-xs border ${favoritesOnly ? 'bg-orange-700 text-white border-orange-700' : 'bg-white text-zinc-700 border-zinc-200'}`}
              >
                <Heart size={13} className="inline mr-1" /> Favorites
              </button>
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

              <select aria-label="Maximum delivery time" value={maxEta} onChange={(e) => setMaxEta(Number(e.target.value))} className="px-3 py-2 rounded-full text-xs border border-zinc-200 bg-white">
                <option value={0}>Any delivery time</option>
                <option value={30}>Within 30 min</option>
                <option value={45}>Within 45 min</option>
                <option value={60}>Within 60 min</option>
              </select>
              <select aria-label="Minimum restaurant rating" value={minRating} onChange={(e) => setMinRating(Number(e.target.value))} className="px-3 py-2 rounded-full text-xs border border-zinc-200 bg-white">
                <option value={0}>Any rating</option>
                <option value={4}>4 stars & up</option>
                <option value={4.5}>4.5 stars & up</option>
              </select>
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

          {error ? (
            <p role="alert" className="text-sm text-red-700">{error}</p>
          ) : loading ? (
            <p className="text-xs text-zinc-500">Loading restaurants…</p>
          ) : restaurants.filter((r) => !favoritesOnly || Object.values(favorites).includes(r.id)).length === 0 ? (
            <p className="text-sm text-zinc-600">No matching restaurants found. Try another search or clear your filters.</p>
          ) : (
            <>
              <p className="text-[11px] text-zinc-500">
                Showing {restaurants.length} restaurants in {city ?? 'your city'} · filtered for{' '}
                <span className="font-semibold uppercase text-emerald-700">{diet ?? 'veg'}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[...restaurants]
                .filter((r) => !favoritesOnly || Object.values(favorites).includes(r.id))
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
