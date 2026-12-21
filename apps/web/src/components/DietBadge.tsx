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
    ? 'border-emerald-500'
    : isEgg
      ? 'border-amber-400'
      : 'border-red-500';
  const dot = isVeg ? 'bg-emerald-500' : isEgg ? 'bg-amber-400' : 'bg-red-500';

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        title={vegType}
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${border}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      </span>
      {jainFriendly && (
        <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-500/30">
          Jain
        </span>
      )}
    </span>
  );
}
