'use client';

import React from 'react';

/**
 * Uiverse-inspired dual-arc spinner for inline actions and page states.
 */
export function OrbitLoader({ label }: { label?: string }) {
  return (
    <div className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-600" role="status">
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-2 border-[#FF2E43]/20" />
        <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#FF2E43] animate-spin" />
      </span>
      {label && <span>{label}</span>}
    </div>
  );
}

/**
 * Uiverse-inspired 3-dot wave indicator for AI streaming / thinking states.
 */
export function TypingWave({ label = 'Genie is thinking' }: { label?: string }) {
  return (
    <div className="inline-flex items-center gap-2 py-1 text-xs font-medium text-zinc-500" role="status">
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="h-1.5 w-1.5 rounded-full bg-[#FF2E43] loader-dot" style={{ animationDelay: '0ms' }} />
        <span className="h-1.5 w-1.5 rounded-full bg-[#FF2E43] loader-dot" style={{ animationDelay: '150ms' }} />
        <span className="h-1.5 w-1.5 rounded-full bg-[#FF2E43] loader-dot" style={{ animationDelay: '300ms' }} />
      </span>
      <span>{label}</span>
    </div>
  );
}

/**
 * Shimmer skeleton card grid for restaurant & menu loading states.
 */
export function CardSkeletonGrid({
  count = 6,
  aspectClass = 'aspect-[16/10] sm:aspect-[16/9]',
}: {
  count?: number;
  aspectClass?: string;
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4" aria-label="Loading">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl sm:rounded-2xl border border-zinc-200/80 bg-white"
        >
          <div className={`${aspectClass} w-full skeleton-shimmer`} />
          <div className="p-2.5 sm:p-3.5 space-y-2">
            <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
            <div className="h-3 w-1/2 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
