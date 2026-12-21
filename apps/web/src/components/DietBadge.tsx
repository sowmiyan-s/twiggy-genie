import React from 'react';

export function DietBadge({
  vegType,
  jainFriendly,
}: {
  vegType: string;
  jainFriendly?: boolean;
}) {
  const isVeg = vegType === 'veg';
  const isEgg = vegType === 'egg';
  const border = isVeg
    ? 'border-emerald-700'
    : isEgg
      ? 'border-amber-600'
      : 'border-red-600';
  const dot = isVeg ? 'bg-emerald-700' : isEgg ? 'bg-amber-600' : 'bg-red-600';

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        title={vegType}
        aria-label={vegType}
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border bg-white ${border}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      </span>
      {jainFriendly && (
        <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 border border-emerald-200">
          Jain
        </span>
      )}
    </span>
  );
}
