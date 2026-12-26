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
        className={`fixed right-4 sm:right-6 z-40 inline-flex items-center gap-2.5 rounded-full bg-[#E23744] hover:bg-[#C92A37] text-white px-4 py-3 text-sm font-semibold shadow-lg shadow-red-900/25 transition-transform hover:scale-[1.02] cursor-pointer ${
          hasMobileCartBar ? 'bottom-20 lg:bottom-6' : 'bottom-5 sm:bottom-6'
        }`}
      >
        <span className="relative flex items-center justify-center">
          <MessageCircle className="w-5 h-5" />
          {isStreaming && (
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#E23744] animate-pulse" />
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
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 bg-zinc-900 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <img src="/logo.png" alt="Twiggy Genie" className="h-5 w-5 object-contain rounded-sm" />
          <span className="text-sm font-semibold truncate">Genie AI Chat</span>
          {isStreaming && (
            <span className="text-[11px] text-emerald-300 font-medium animate-pulse">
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
            className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            title="Minimize chat"
            aria-label="Close Genie AI Chat"
            className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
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
