'use client';

import React, { useEffect, useState } from 'react';
import { Maximize2, MessageCircle, X } from 'lucide-react';
import type { CartState, ChatMessage, ChatThread, OrderState } from '@/types/twiggy';
import { ChatPanel } from './ChatPanel';

interface ExploreChatPopupProps {
  token: string;
  messages: ChatMessage[];
  isStreaming: boolean;
  cart: CartState | null;
  orders: OrderState[];
  address?: string;
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (thread: ChatThread) => void;
  onDeleteThread: (id: string) => void;
  onSend: (text: string) => void;
  onAddDish: (
    dishId: string,
    restaurantId: string,
    restaurantName: string,
    quantity: number,
  ) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  onConfirmPreviewOrder: (confirmationId: string, highValueConfirmed: boolean) => Promise<void>;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onReviewCart: () => Promise<void>;
  onReorder: (
    restaurantId: string,
    restaurantName: string,
    items: CartState['items'],
  ) => Promise<void>;
  onResetChat: () => void;
  onExpandToFullChat: () => void;
}

export function ExploreChatPopup({
  onExpandToFullChat,
  isStreaming,
  cart,
  ...chatProps
}: ExploreChatPopupProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const hasMobileCartBar = Boolean(cart?.items.length);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Genie AI Chat"
        className={`fixed right-4 sm:right-6 z-40 inline-flex items-center gap-2.5 rounded-full bg-[#FF2E43] hover:bg-[#E11D33] text-white px-4 py-3 text-sm font-semibold shadow-lg shadow-red-900/25 transition-transform hover:scale-[1.02] cursor-pointer ${
          hasMobileCartBar ? 'bottom-20 lg:bottom-6' : 'bottom-5 sm:bottom-6'
        }`}
      >
        <span className="relative flex items-center justify-center">
          <MessageCircle className="w-5 h-5" />
          {isStreaming && (
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#FF2E43] animate-pulse" />
          )}
        </span>
        <span>Ask Genie AI</span>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Genie AI Chat"
      className={`fixed right-4 sm:right-6 z-50 w-[min(420px,calc(100vw-2rem))] h-[min(600px,calc(100dvh-6rem))] rounded-2xl border border-zinc-200 bg-white shadow-2xl flex flex-col overflow-hidden ${
        hasMobileCartBar ? 'bottom-20 lg:bottom-6' : 'bottom-4 sm:bottom-6'
      }`}
    >
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 bg-white border-b border-zinc-200 text-zinc-900">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-7 w-7 rounded-lg bg-[#FFF1F2] p-1 flex items-center justify-center shrink-0">
            <img src="/logo.png" alt="Twiggy Genie" className="h-full w-full object-contain" />
          </div>
          <span className="font-display text-sm font-bold truncate">Twiggy Genie</span>
          {isStreaming && (
            <span className="text-[11px] text-[#FF2E43] font-medium animate-pulse">
              Thinking…
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onExpandToFullChat();
            }}
            title="Open full chat view"
            aria-label="Open full chat view"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            title="Minimize chat"
            aria-label="Close Genie AI Chat"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        <ChatPanel
          {...chatProps}
          cart={cart}
          isStreaming={isStreaming}
          compact
          onExplore={() => setOpen(false)}
        />
      </div>
    </div>
  );
}
