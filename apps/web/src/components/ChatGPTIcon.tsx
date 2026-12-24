'use client';

import React from 'react';

export function ChatGPTIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.5a4.2 4.2 0 0 0-3.64 2.1L4.6 11.1a4.2 4.2 0 0 0 0 4.2l1.82 3.15a4.2 4.2 0 0 0 5.74 1.54l3.76-2.17" />
      <path d="M21.5 12a4.2 4.2 0 0 0-2.1-3.64L12.9 4.6a4.2 4.2 0 0 0-4.2 0L5.55 6.42a4.2 4.2 0 0 0-1.54 5.74l2.17 3.76" />
      <path d="M12 21.5a4.2 4.2 0 0 0 3.64-2.1l3.76-6.5a4.2 4.2 0 0 0 0-4.2l-1.82-3.15a4.2 4.2 0 0 0-5.74-1.54L8.08 6.18" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  );
}
