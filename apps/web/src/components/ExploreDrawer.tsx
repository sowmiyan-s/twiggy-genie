'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Flame, Heart, Loader2, MapPin, Minus, Plus, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { CartState, DishItem, RestaurantItem } from '@/types/twiggy';
import { DietBadge } from './DietBadge';
import { CardSkeletonGrid } from './LoadingEffects';
import { formatAllergens } from '@/lib/formatters';
import {
  FALLBACK_FOOD_IMAGE_URL,
  FALLBACK_RESTAURANT_IMAGE_URL,
  getDishImageUrl,
  getRestaurantImageUrl,
} from '@/lib/dishImages';

const CUISINES = ['All', 'South Indian', 'North Indian', 'Biryani', 'Chinese', 'Street Food', 'Desserts'];
const CITIES = ['All India', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
type ExploreSort = 'recommended' | 'rating_desc' | 'eta_asc' | 'price_asc' | 'price_desc';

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
  const [selectedCity, setSelectedCity] = useState<string>(city || 'All India');
  const [sortBy, setSortBy] = useState<ExploreSort>('recommended');
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [customMaxPrice, setCustomMaxPrice] = useState<string>('');
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [maxEta, setMaxEta] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedCity(city || 'All India');
  }, [city]);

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
        city: selectedCity || undefined,
        cuisine: cuisine === 'All' ? undefined : cuisine,
        max_price: maxPrice > 0 ? maxPrice : undefined,
        spicy: spicyOnly,
        open_only: openOnly,
        max_eta: maxEta || undefined,
        min_rating: minRating || undefined,
        sort: sortBy,
      })
      .then((d) => { if (active) setRestaurants(d.restaurants); })
      .catch((e) => { if (active) { setRestaurants([]); setError(e instanceof Error ? e.message : 'Failed to load'); } })
      .finally(() => { if (active) setLoading(false); });
    }, 220);
    return () => { active = false; clearTimeout(timer); };
  }, [token, selectedCity, diet, query, cuisine, maxPrice, spicyOnly, openOnly, maxEta, minRating, sortBy]);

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
  const [addingDishId, setAddingDishId] = useState<string | null>(null);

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
    setAddingDishId(dishId);
    try {
      const updated = await twiggyApi.addCartItem(token, dishId, 1);
      onCartUpdated(updated);
      setAddedDishId(dishId);
      setTimeout(() => setAddedDishId(null), 1200);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to add dish');
    } finally {
      setAddingDishId(null);
    }
  }

  return (
    <div className="flex flex-col h-full bg-dot-grid p-3 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto">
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

          <section
            aria-label={`${selected.name} restaurant details`}
            className="shrink-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-zinc-200/90 bg-white shadow-sm"
          >
            <div className="relative h-32 sm:h-40 bg-zinc-900">
              <img
                src={getRestaurantImageUrl(selected.name, selected.cuisine, selected.id)}
                alt={`${selected.name} restaurant`}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_RESTAURANT_IMAGE_URL;
                }}
                className={`h-full w-full object-cover object-center ${
                  selected.is_open ? '' : 'grayscale-[65%] opacity-75'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15" />

              {/* Top Badges */}
              <div className="absolute top-3 inset-x-3 sm:top-3.5 sm:inset-x-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold text-white border border-white/15">
                  {selected.cuisine}
                </span>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-zinc-900 shadow-xs backdrop-blur-xs">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {selected.rating}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-bold tracking-wide shadow-xs ${
                      selected.is_open
                        ? 'bg-emerald-600 text-white'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {selected.is_open && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    )}
                    {selected.is_open ? 'OPEN' : 'CLOSED'}
                  </span>
                </div>
              </div>

              {/* Bottom Hero Title Overlay */}
              <div className="absolute bottom-3 inset-x-3 sm:bottom-3.5 sm:inset-x-4 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate drop-shadow-xs">
                    {selected.name}
                  </h2>
                  {selected.description && (
                    <p className="text-[11px] sm:text-xs text-white/85 line-clamp-1 mt-0.5">
                      {selected.description}
                    </p>
                  )}
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-zinc-900 shadow-xs tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[#FF2E43]" /> {selected.eta_minutes} mins
                </span>
              </div>
            </div>

            {/* Metadata Footer Strip */}
            <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-zinc-600">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1 font-medium text-zinc-800">
                  <MapPin className="h-3.5 w-3.5 text-[#FF2E43]" /> {selected.city}
                </span>
                {selected.open_hours && (
                  <>
                    <span aria-hidden="true" className="text-zinc-300">•</span>
                    <span>Hours: <strong className="font-medium text-zinc-800">{selected.open_hours}</strong></span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2.5 text-[11px]">
                {typeof selected.min_price === 'number' && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-zinc-200 font-semibold text-zinc-700 tabular-nums">
                    Starts ₹{selected.min_price}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-white border border-zinc-200 font-semibold text-zinc-700">
                  {dishes.length} {dishes.length === 1 ? 'dish' : 'dishes'}
                </span>
              </div>
            </div>
          </section>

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
                  className="px-2.5 py-1 rounded-lg bg-[#FF2E43] text-white font-semibold cursor-pointer"
                >
                  Replace
                </button>
              </div>
            </div>
          )}

          {menuLoading ? (
            <CardSkeletonGrid count={6} aspectClass="aspect-[4/3] sm:aspect-[16/10]" />
          ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {dishes.map((d) => {
              const isAdded = addedDishId === d.id;
              const inCart = cart?.items.find((i) => i.dish_id === d.id);
              const blockedByProfile = d.compatible_with_profile === false;
              return (
                <div
                  key={d.id}
                  className="group overflow-hidden rounded-xl sm:rounded-2xl border border-zinc-200/90 bg-white flex flex-col justify-between shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-red-200 transition-all duration-200"
                >
                  <div>
                    <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden bg-zinc-100">
                      <img
                        src={getDishImageUrl(d.name, d.id, selected.cuisine)}
                        alt={d.name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_FOOD_IMAGE_URL;
                        }}
                        className={`h-full w-full object-cover transition-transform duration-300 ${
                          !selected.is_open || blockedByProfile
                            ? 'grayscale-[65%] opacity-75'
                            : 'group-hover:scale-105'
                        }`}
                      />
                      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent" />
                      {(!selected.is_open || blockedByProfile) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/15">
                          <span className="rounded-full bg-zinc-950/75 px-2.5 py-1 text-[10px] sm:text-xs font-semibold text-white backdrop-blur-xs shadow-xs">
                            {!selected.is_open ? 'Currently Closed' : 'Unavailable'}
                          </span>
                        </div>
                      )}
                      <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-1.5 py-0.5 sm:px-2 text-[10px] sm:text-[11px] font-semibold text-zinc-800 shadow-xs backdrop-blur-xs">
                        <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#FF2E43]" /> {d.spice_level}/5
                      </span>
                    </div>
                    <div className="p-2.5 pb-0 sm:p-3.5 sm:pb-0">
                    <div className="flex items-center justify-between gap-1 sm:gap-2">
                      <DietBadge vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                      <button type="button" disabled={favoriteBusy} onClick={() => void toggleFavorite(d.id, selected.id)} aria-label={favorites[d.id] ? `Remove ${d.name} from favorites` : `Save ${d.name} to favorites`} aria-pressed={!!favorites[d.id]} className="p-1 sm:p-1.5 rounded-full text-[#FF2E43] hover:bg-[#FFF1F2] transition cursor-pointer">
                        <Heart size={15} fill={favorites[d.id] ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-zinc-900 mt-1 sm:mt-1.5 leading-snug line-clamp-2">{d.name}</p>
                    {d.allergens.length > 0 && (
                      <p className="text-[10px] sm:text-[11px] text-red-700 mt-0.5 line-clamp-1">
                        Contains: {formatAllergens(d.allergens)}
                      </p>
                    )}
                    {blockedByProfile && (
                      <p className="text-[10px] sm:text-[11px] text-zinc-500 font-medium mt-0.5">
                        Not suited for your dietary preferences
                      </p>
                    )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mx-2.5 mb-2.5 sm:mx-3.5 sm:mb-3.5 pt-2 mt-2 sm:pt-2.5 sm:mt-3 border-t border-zinc-100">
                    <span className="text-xs sm:text-sm font-bold text-zinc-900">₹{d.price}</span>
                    {inCart && selected.is_open && !blockedByProfile ? (
                      <div className="inline-flex items-center gap-1.5 bg-[#F4F4F5] rounded-full px-2 py-1">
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
                        disabled={!selected.is_open || blockedByProfile || addingDishId === d.id}
                        onClick={() => handleAdd(d.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition active:scale-[0.97] ${
                          isAdded
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#FF2E43] hover:bg-[#E11D33] disabled:bg-zinc-100 disabled:text-zinc-500 disabled:cursor-not-allowed text-white'
                        }`}
                      >
                        {!selected.is_open ? (
                          'Closed'
                        ) : blockedByProfile ? (
                          'Unavailable'
                        ) : addingDishId === d.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" /> Adding…
                          </>
                        ) : (
                          <>
                            {isAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                            {isAdded ? 'Added' : 'Add'}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </>
      ) : (
        <>
          <div className="space-y-3">
            {(() => {
              const activeFilterCount =
                (cuisine !== 'All' ? 1 : 0) +
                (maxPrice > 0 ? 1 : 0) +
                (maxEta > 0 ? 1 : 0) +
                (minRating > 0 ? 1 : 0) +
                (spicyOnly ? 1 : 0) +
                (openOnly ? 1 : 0) +
                (favoritesOnly ? 1 : 0) +
                (selectedCity !== (city || 'All India') ? 1 : 0);

              const clearAllFilters = () => {
                setCuisine('All');
                setSelectedCity(city || 'All India');
                setMaxPrice(0);
                setCustomMaxPrice('');
                setMaxEta(0);
                setMinRating(0);
                setSpicyOnly(false);
                setOpenOnly(false);
                setFavoritesOnly(false);
              };

              return (
                <>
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
                        placeholder="Search dishes, cuisines, or restaurants..."
                        className="w-full rounded-full bg-white border border-zinc-200 pl-10 pr-4 py-2 text-xs text-zinc-900 shadow-2xs focus:outline-none focus:border-[#FF2E43]"
                      />
                    </div>

                    <button
                      type="button"
                      aria-expanded={filtersOpen}
                      onClick={() => setFiltersOpen((v) => !v)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                        filtersOpen || activeFilterCount > 0
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Filters
                      {activeFilterCount > 0 && (
                        <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF2E43] text-white text-[10px] font-bold">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>

                    <label htmlFor="explore-sort" className="sr-only">
                      Sort restaurants
                    </label>
                    <select
                      id="explore-sort"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as ExploreSort)}
                      className="px-3.5 py-2 rounded-full text-xs font-medium border border-zinc-200 bg-white text-zinc-800 cursor-pointer focus:outline-none focus:border-[#FF2E43]"
                    >
                      <option value="recommended">Sort: Recommended</option>
                      <option value="rating_desc">Rating: High to Low</option>
                      <option value="eta_asc">ETA: Fastest First</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>

                  {filtersOpen && (
                    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                          Filter Restaurants &amp; Dishes
                        </h3>
                        <div className="flex items-center gap-2">
                          {activeFilterCount > 0 && (
                            <button
                              type="button"
                              onClick={clearAllFilters}
                              className="text-xs font-semibold text-[#FF2E43] hover:underline cursor-pointer"
                            >
                              Clear all
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setFiltersOpen(false)}
                            aria-label="Close filters"
                            className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <label className="space-y-1">
                          <span className="font-semibold text-zinc-700 inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#FF2E43]" /> Location / City
                          </span>
                          <select
                            value={selectedCity}
                            onChange={(e) => setSelectedCity(e.target.value)}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-3 pr-8 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#FF2E43]"
                          >
                            {CITIES.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-zinc-700">Minimum Rating</span>
                          <select
                            value={minRating}
                            onChange={(e) => setMinRating(Number(e.target.value))}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-3 pr-8 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#FF2E43]"
                          >
                            <option value={0}>Any rating</option>
                            <option value={3.5}>3.5★ &amp; up</option>
                            <option value={4}>4.0★ &amp; up</option>
                            <option value={4.5}>4.5★ &amp; up</option>
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-zinc-700">Max Delivery Time</span>
                          <select
                            value={maxEta}
                            onChange={(e) => setMaxEta(Number(e.target.value))}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-3 pr-8 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#FF2E43]"
                          >
                            <option value={0}>Any delivery time</option>
                            <option value={30}>Within 30 min</option>
                            <option value={45}>Within 45 min</option>
                            <option value={60}>Within 60 min</option>
                          </select>
                        </label>

                        <div className="space-y-1">
                          <span className="font-semibold text-zinc-700 block">Max Dish Price (₹)</span>
                          <input
                            type="number"
                            min={0}
                            step={50}
                            placeholder="Custom max ₹"
                            value={customMaxPrice}
                            onChange={(e) => {
                              setCustomMaxPrice(e.target.value);
                              const num = Number(e.target.value);
                              setMaxPrice(Number.isFinite(num) && num > 0 ? num : 0);
                            }}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-3 pr-8 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#FF2E43]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-zinc-700 block">Price Presets</span>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: 'Any price', val: 0 },
                            { label: '≤ ₹200', val: 200 },
                            { label: '≤ ₹300', val: 300 },
                            { label: '≤ ₹500', val: 500 },
                          ].map((preset) => (
                            <button
                              key={preset.val}
                              type="button"
                              onClick={() => {
                                setMaxPrice(preset.val);
                                setCustomMaxPrice(preset.val > 0 ? String(preset.val) : '');
                              }}
                              className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
                                maxPrice === preset.val
                                  ? 'bg-[#FF2E43] text-white border-[#FF2E43] font-semibold'
                                  : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            aria-pressed={spicyOnly}
                            onClick={() => setSpicyOnly((v) => !v)}
                            className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer inline-flex items-center gap-1 ${
                              spicyOnly
                                ? 'bg-[#FF2E43] text-white border-[#FF2E43] font-semibold'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                            }`}
                          >
                            <Flame className="w-3 h-3" /> Spicy Only
                          </button>
                          <button
                            type="button"
                            aria-pressed={openOnly}
                            onClick={() => setOpenOnly((v) => !v)}
                            className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                              openOnly
                                ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                            }`}
                          >
                            Open Now
                          </button>
                          <button
                            type="button"
                            aria-pressed={favoritesOnly}
                            onClick={() => setFavoritesOnly((v) => !v)}
                            className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer inline-flex items-center gap-1 ${
                              favoritesOnly
                                ? 'bg-[#FF2E43] text-white border-orange-700 font-semibold'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                            }`}
                          >
                            <Heart className="w-3 h-3" /> Favorites Only
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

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
                </>
              );
            })()}
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-700">{error}</p>
          ) : loading ? (
            <CardSkeletonGrid count={6} />
          ) : restaurants.filter((r) => !favoritesOnly || Object.values(favorites).includes(r.id)).length === 0 ? (
            <p className="text-sm text-zinc-600">No matching restaurants found. Try another search or clear your filters.</p>
          ) : (
            <>
              <p className="text-[11px] text-zinc-500">
                Showing {restaurants.filter((r) => !favoritesOnly || Object.values(favorites).includes(r.id)).length} restaurants in {selectedCity} · filtered for{' '}
                <span className="font-semibold uppercase text-emerald-700">{diet ?? 'veg'}</span>
              </p>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
              {restaurants
                .filter((r) => !favoritesOnly || Object.values(favorites).includes(r.id))
                .map((r) => {
                  const hasFav = Object.values(favorites).includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => openMenu(r)}
                      className="group w-full text-left overflow-hidden rounded-xl sm:rounded-2xl border border-zinc-200/90 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-[#FF2E43]/70 transition-all duration-200 cursor-pointer flex flex-col"
                    >
                      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-zinc-100">
                        <img
                          src={getRestaurantImageUrl(r.name, r.cuisine, r.id)}
                          alt={r.name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_RESTAURANT_IMAGE_URL;
                          }}
                          className={`h-full w-full object-cover transition-transform duration-300 ${
                            r.is_open ? 'group-hover:scale-105' : 'grayscale-[70%] opacity-75'
                          }`}
                        />
                        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/55 to-transparent" />
                        {!r.is_open && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <span className="rounded-full bg-zinc-950/80 px-2.5 py-1 text-[10px] sm:text-xs font-semibold text-white backdrop-blur-xs shadow-xs">
                              Currently Closed
                            </span>
                          </div>
                        )}
                        <span
                          className={`absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full font-bold tracking-wide shadow-xs ${
                            r.is_open ? 'bg-emerald-600 text-white' : 'bg-zinc-900/80 text-white'
                          }`}
                        >
                          {r.is_open ? 'OPEN' : 'CLOSED'}
                        </span>
                        <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-white/95 text-[10px] sm:text-xs text-zinc-900 font-bold shadow-xs backdrop-blur-xs">
                          <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-amber-500 text-amber-500" /> {r.rating}
                        </span>
                        <span className="absolute bottom-1.5 left-1.5 sm:bottom-2.5 sm:left-2.5 inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-black/55 text-[10px] sm:text-[11px] font-medium text-white backdrop-blur-xs">
                          <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> {r.eta_minutes}m
                        </span>
                        {hasFav && (
                          <span className="absolute bottom-1.5 right-1.5 sm:bottom-2.5 sm:right-2.5 inline-flex items-center justify-center h-5 w-5 sm:h-6 sm:w-6 rounded-full bg-white/95 text-[#FF2E43] shadow-xs">
                            <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 sm:p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-xs sm:text-sm text-zinc-900 truncate group-hover:text-[#FF2E43] transition-colors">
                            {r.name}
                          </h3>
                          {typeof r.min_price === 'number' && (
                            <span className="shrink-0 text-[11px] font-semibold text-zinc-700">
                              From ₹{r.min_price}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 mt-1 truncate">
                          {r.cuisine} · {r.city}
                        </p>
                      </div>
                    </button>
                  );
                })}
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
