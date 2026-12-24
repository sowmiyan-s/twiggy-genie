'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  IndianRupee,
  Loader2,
  MapPin,
  Plus,
  ShieldAlert,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { DietType, UserProfile } from '@/types/twiggy';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

const DIET_OPTIONS: Array<{
  value: DietType;
  label: string;
  desc: string;
  dot: string;
}> = [
  { value: 'veg', label: 'Pure Veg', desc: 'Plant-based & dairy', dot: 'bg-emerald-600' },
  { value: 'jain', label: 'Jain', desc: 'No root veg / onion / garlic', dot: 'bg-teal-600' },
  { value: 'eggetarian', label: 'Eggetarian', desc: 'Veg + egg dishes', dot: 'bg-amber-500' },
  { value: 'nonveg', label: 'Non-Veg', desc: 'All dishes included', dot: 'bg-red-600' },
];

const COMMON_ALLERGENS: Array<{ key: string; label: string }> = [
  { key: 'peanut', label: 'Peanuts' },
  { key: 'tree_nut', label: 'Tree Nuts' },
  { key: 'shellfish', label: 'Shellfish' },
  { key: 'gluten', label: 'Gluten' },
  { key: 'dairy', label: 'Dairy' },
  { key: 'soy', label: 'Soy' },
  { key: 'sesame', label: 'Sesame' },
];

const BUDGET_PRESETS = [300, 500, 800, 1200];

function formatAllergenLabel(key: string): string {
  const known = COMMON_ALLERGENS.find((a) => a.key === key);
  if (known) return known.label;
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

interface ProfileModalProps {
  open: boolean;
  isOnboarding?: boolean;
  token: string;
  profile: UserProfile | null;
  onClose: () => void;
  onUpdated: (profile: UserProfile) => void;
}

export function ProfileModal({
  open,
  isOnboarding = false,
  token,
  profile,
  onClose,
  onUpdated,
}: ProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(profile?.name ?? '');
  const [city, setCity] = useState(profile?.city ?? 'Bengaluru');
  const [address, setAddress] = useState(profile?.address ?? '');
  const [diet, setDiet] = useState<DietType>(profile?.diet ?? 'veg');
  const [allergens, setAllergens] = useState<string[]>(profile?.allergens ?? []);
  const [defaultBudget, setDefaultBudget] = useState<number>(profile?.defaultBudget ?? 500);
  const [customAllergen, setCustomAllergen] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setCity(CITIES.includes(profile.city) ? profile.city : 'Bengaluru');
      setAddress(profile.address);
      setDiet(profile.diet);
      setAllergens(profile.allergens);
      setDefaultBudget(profile.defaultBudget || 500);
    }
  }, [profile]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function toggleAllergen(item: string) {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  }

  function addCustomAllergen() {
    const val = customAllergen.trim().toLowerCase().replace(/\s+/g, '_');
    if (!val) return;
    if (!allergens.includes(val)) {
      setAllergens((prev) => [...prev, val]);
    }
    setCustomAllergen('');
  }

  const allDisplayAllergenKeys = Array.from(
    new Set([...COMMON_ALLERGENS.map((a) => a.key), ...allergens]),
  );

  const initials = (name || profile?.name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await twiggyApi.updateProfile(token, {
        ...(name.trim() ? { name: name.trim() } : {}),
        city,
        address: address.trim(),
        diet,
        allergens,
        defaultBudget: Number.isFinite(defaultBudget) && defaultBudget > 0 ? Math.round(defaultBudget) : 500,
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="profile-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(94vw,520px)] rounded-3xl border border-zinc-200 bg-white text-zinc-900 p-0 shadow-2xl overflow-hidden backdrop:bg-black/40"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-zinc-100 bg-gradient-to-r from-orange-50/70 via-white to-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 rounded-2xl bg-[#EA580C] text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
            {initials || <User className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h2 id="profile-modal-title" className="text-base sm:text-lg font-bold text-zinc-900 truncate">
              {isOnboarding ? 'Set Up Your Preferences' : 'Profile & Food Preferences'}
            </h2>
            <p className="text-xs text-zinc-500 truncate">
              {isOnboarding
                ? 'Choose your location, diet, and allergens for safe recommendations.'
                : profile?.email || 'Manage delivery, diet, and budget settings'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer shrink-0 transition"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-5 text-sm max-h-[78vh] overflow-y-auto">
        {/* Account & Location */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-name" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                <User className="w-3.5 h-3.5 text-[#EA580C]" /> Full Name
              </label>
              <input
                id="prof-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full mt-1.5 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:border-[#EA580C] outline-none transition"
                required
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                <MapPin className="w-3.5 h-3.5 text-[#EA580C]" /> City
              </label>
              <select
                id="prof-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full mt-1.5 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:border-[#EA580C] outline-none transition cursor-pointer"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-address" className="text-xs font-semibold text-zinc-700 block">
              Delivery Address
            </label>
            <input
              id="prof-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, area, landmark"
              className="w-full mt-1.5 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:border-[#EA580C] outline-none transition"
              required
            />
          </div>
        </div>

        {/* Diet Selector Cards */}
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 mb-2">
            <Utensils className="w-3.5 h-3.5 text-[#EA580C]" /> Dietary Preference
          </span>
          <div className="grid grid-cols-2 gap-2">
            {DIET_OPTIONS.map((opt) => {
              const selected = diet === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDiet(opt.value)}
                  aria-pressed={selected}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    selected
                      ? 'border-[#EA580C] bg-orange-50/60 ring-1 ring-[#EA580C]/25'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                      <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                      {opt.label}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-[#EA580C]" />}
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Allergens */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
              <ShieldAlert className="w-3.5 h-3.5 text-red-600" /> Allergies &amp; Ingredients to Avoid
            </span>
            {allergens.length > 0 && (
              <button
                type="button"
                onClick={() => setAllergens([])}
                className="text-[11px] text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allDisplayAllergenKeys.map((key) => {
              const active = allergens.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleAllergen(key)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                    active
                      ? 'bg-red-50 border-red-300 text-red-800 font-semibold'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100/70'
                  }`}
                >
                  {formatAllergenLabel(key)}
                  {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3 opacity-50" />}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 mt-2.5">
            <input
              type="text"
              value={customAllergen}
              onChange={(e) => setCustomAllergen(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addCustomAllergen();
                }
              }}
              placeholder="Add custom ingredient (e.g. mushroom)"
              className="flex-1 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:bg-white focus:border-[#EA580C] outline-none transition"
            />
            <button
              type="button"
              onClick={addCustomAllergen}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>

        {/* Default Budget */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="prof-budget" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
              <IndianRupee className="w-3.5 h-3.5 text-[#EA580C]" /> Default Meal Budget
            </label>
            <div className="flex items-center gap-1">
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDefaultBudget(preset)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border cursor-pointer transition ${
                    defaultBudget === preset
                      ? 'bg-orange-50 border-orange-300 text-[#C2410C]'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  ₹{preset}
                </button>
              ))}
            </div>
          </div>
          <input
            id="prof-budget"
            type="number"
            min={50}
            max={25000}
            step={50}
            value={defaultBudget}
            onChange={(e) => setDefaultBudget(Number(e.target.value))}
            className="w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-sm text-zinc-900 tabular-nums focus:bg-white focus:border-[#EA580C] outline-none transition"
            required
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer transition"
          >
            {isOnboarding ? 'Skip for now' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-xs transition"
          >
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving…</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{isOnboarding ? 'Save Preferences' : 'Save Profile'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
}
