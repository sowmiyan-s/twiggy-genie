'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type { DietType, UserProfile } from '@/types/twiggy';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS: DietType[] = ['veg', 'jain', 'eggetarian', 'nonveg'];
const COMMON_ALLERGENS = ['peanut', 'tree_nut', 'shellfish', 'gluten', 'dairy', 'soy', 'sesame'];

interface ProfileModalProps {
  open: boolean;
  token: string;
  profile: UserProfile | null;
  onClose: () => void;
  onUpdated: (profile: UserProfile) => void;
}

export function ProfileModal({ open, token, profile, onClose, onUpdated }: ProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [city, setCity] = useState(profile?.city ?? 'Bengaluru');
  const [address, setAddress] = useState(profile?.address ?? '');
  const [diet, setDiet] = useState<DietType>(profile?.diet ?? 'veg');
  const [allergens, setAllergens] = useState<string[]>(profile?.allergens ?? []);
  const [budget, setBudget] = useState(profile?.defaultBudget ?? 500);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setCity(profile.city);
      setAddress(profile.address);
      setDiet(profile.diet);
      setAllergens(profile.allergens);
      setBudget(profile.defaultBudget);
    }
  }, [profile]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function toggleAllergen(item: string) {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  }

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
      className="m-auto w-full max-w-md rounded-3xl border border-[#2E2925] bg-[#181614] text-[#F5F2ED] p-6 shadow-2xl"
    >
      <div className="flex items-center justify-between mb-4">
        <h2 id="profile-modal-title" className="text-lg font-bold">
          Dietary &amp; Delivery Profile
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-[#221F1C]"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="prof-city" className="text-xs text-stone-400">
              City
            </label>
            <select
              id="prof-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3 py-2 text-sm"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-diet" className="text-xs text-stone-400">
              Diet
            </label>
            <select
              id="prof-diet"
              value={diet}
              onChange={(e) => setDiet(e.target.value as DietType)}
              className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3 py-2 text-sm"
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
          <label htmlFor="prof-address" className="text-xs text-stone-400">
            Delivery Address
          </label>
          <input
            id="prof-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <span className="text-xs text-stone-400 block mb-1.5">
            Allergens (strictly blocked in code)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ALLERGENS.map((item) => {
              const active = allergens.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAllergen(item)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${
                    active
                      ? 'bg-red-500/20 border-red-500/60 text-red-200 font-medium'
                      : 'bg-[#221F1C] border-[#2E2925] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="prof-budget" className="text-xs text-stone-400">
            Default Budget (₹)
          </label>
          <input
            id="prof-budget"
            type="number"
            min={50}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            className="w-full mt-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-3 py-2 text-sm"
          />
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#221F1C] text-stone-300 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#FF6B2C] text-black text-xs font-semibold"
          >
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
