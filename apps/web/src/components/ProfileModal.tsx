'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, MapPin, Plus, ShieldAlert, Utensils, Wallet, X } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { DietType, UserProfile } from '@/types/twiggy';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS: DietType[] = ['veg', 'jain', 'eggetarian', 'nonveg'];
const COMMON_ALLERGENS = ['peanut', 'tree_nut', 'shellfish', 'gluten', 'dairy', 'soy', 'sesame'];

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
  const [city, setCity] = useState(profile?.city ?? 'Bengaluru');
  const [address, setAddress] = useState(profile?.address ?? '');
  const [diet, setDiet] = useState<DietType>(profile?.diet ?? 'veg');
  const [allergens, setAllergens] = useState<string[]>(profile?.allergens ?? []);
  const [customAllergen, setCustomAllergen] = useState('');
  const [budget, setBudget] = useState(profile?.defaultBudget ?? 500);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setCity(CITIES.includes(profile.city) ? profile.city : 'Bengaluru');
      setAddress(profile.address);
      setDiet(profile.diet);
      setAllergens(profile.allergens);
      setBudget(profile.defaultBudget);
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
    const val = customAllergen.trim().toLowerCase();
    if (!val) return;
    if (!allergens.includes(val)) {
      setAllergens((prev) => [...prev, val]);
    }
    setCustomAllergen('');
  }

  const allDisplayAllergens = Array.from(new Set([...COMMON_ALLERGENS, ...allergens]));

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await twiggyApi.updateProfile(token, {
        city,
        address,
        diet,
        allergens,
        defaultBudget: Number(budget),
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
      className="m-auto w-full max-w-md rounded-3xl border border-[#E5E2DC] bg-white text-zinc-900 p-6 shadow-xl"
    >
      <div className="flex items-start justify-between mb-4 gap-3">
        <div>
          <h2 id="profile-modal-title" className="text-lg font-bold text-zinc-900">
            {isOnboarding ? 'Set Up Your Preferences' : 'Dietary & Delivery Profile'}
          </h2>
          {isOnboarding && (
            <p className="text-xs text-zinc-600 mt-0.5">
              Choose your city, diet, and any allergens so Genie only recommends safe dishes.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-[#F3F2EE] cursor-pointer shrink-0"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="prof-city" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700">
              <MapPin className="w-3.5 h-3.5 text-[#EA580C]" /> City
            </label>
            <select
              id="prof-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full mt-1 rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2 text-sm text-zinc-900"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-diet" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700">
              <Utensils className="w-3.5 h-3.5 text-[#EA580C]" /> Diet
            </label>
            <select
              id="prof-diet"
              value={diet}
              onChange={(e) => setDiet(e.target.value as DietType)}
              className="w-full mt-1 rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2 text-sm text-zinc-900"
            >
              {DIETS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="prof-address" className="text-xs font-medium text-zinc-700">
            Delivery Address
          </label>
          <input
            id="prof-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full mt-1 rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2 text-sm text-zinc-900"
            required
          />
        </div>

        <div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 mb-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-red-600" /> Allergies &amp; Ingredients to Avoid
          </span>
          <div className="flex flex-wrap gap-1.5">
            {allDisplayAllergens.map((item) => {
              const active = allergens.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAllergen(item)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${
                    active
                      ? 'bg-red-50 border-red-300 text-red-800 font-semibold'
                      : 'bg-[#F3F2EE] border-[#E5E2DC] text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {item}
                  {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3 opacity-60" />}
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5 mt-2">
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
              placeholder="Add custom allergen (e.g. garlic)"
              className="flex-1 rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-1.5 text-xs text-zinc-900"
            />
            <button
              type="button"
              onClick={addCustomAllergen}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="prof-budget" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700">
            <Wallet className="w-3.5 h-3.5 text-[#EA580C]" /> Default Budget (₹)
          </label>
          <input
            id="prof-budget"
            type="number"
            min={50}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            className="w-full mt-1 rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2 text-sm text-zinc-900"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#F3F2EE] text-zinc-700 text-xs font-medium cursor-pointer"
          >
            {isOnboarding ? 'Skip for now' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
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
