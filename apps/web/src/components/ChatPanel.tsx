'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Copy, Flame, Mic, MicOff, RotateCcw, Sparkles, Trash2, User } from 'lucide-react';
import type { CartState, ChatMessage, ChatThread, OrderState } from '@/types/twiggy';
import { ToolCallCard } from './ToolCallCard';
import { MarkdownText } from './MarkdownText';
import { InChatDishCards } from './InChatDishCards';
import { InChatOrderCard } from './InChatOrderCard';

interface ChatPanelProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  cart: CartState | null;
  orders: OrderState[];
  onSend: (text: string) => void;
  onAddDish: (dishId: string, restaurantId: string, restaurantName: string) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  onConfirmPreviewOrder: (confirmationId: string, highValueConfirmed: boolean) => Promise<void>;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
  onResetChat: () => void;
  threads?: ChatThread[];
  activeThreadId?: string | null;
  onSelectThread?: (thread: ChatThread) => void;
  onDeleteThread?: (id: string) => void;
}

const STARTER_PROMPTS = [
  "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian",
  'Kuch light aur tasty dikhao 400 ke andar',
  'Get me a quick lunch',
  'Show top rated restaurants near me',
];

export function ChatPanel({
  messages,
  isStreaming,
  cart,
  orders,
  onSend,
  onAddDish,
  onUpdateQty,
  onConfirmPreviewOrder,
  onAskAdmin,
  onResetChat,
  threads = [],
  activeThreadId,
  onSelectThread,
  onDeleteThread,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [placingPreview, setPlacingPreview] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    onSend(input.trim());
    setInput('');
  }

  function copyMessage(text: string, idx: number) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  function startVoiceInput() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice('Voice input is not supported in this browser (try Chrome or Edge).');
      setTimeout(() => setVoiceNotice(''), 3000);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = ev.results[0]?.[0]?.transcript;
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  }

  return (
    <section className="flex flex-col h-full min-h-0 bg-dot-grid">
      {(messages.length > 0 || threads.length > 1) && (
        <div className="shrink-0 px-4 sm:px-6 py-2 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xs flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden md:inline text-zinc-500 font-medium">Genie Order Assistant</span>
            {threads.length > 0 && onSelectThread && (
              <div className="flex md:hidden items-center gap-1.5 min-w-0">
                <label htmlFor="mobile-thread-select" className="sr-only">
                  Switch chat thread
                </label>
                <select
                  id="mobile-thread-select"
                  value={activeThreadId ?? ''}
                  onChange={(e) => {
                    const found = threads.find((t) => t.id === e.target.value);
                    if (found) onSelectThread(found);
                  }}
                  className="max-w-[160px] truncate rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-800"
                >
                  {threads.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                {threads.length > 1 && activeThreadId && onDeleteThread && (
                  <button
                    type="button"
                    onClick={() => onDeleteThread(activeThreadId)}
                    aria-label="Delete current chat"
                    className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onResetChat}
            className="inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900 font-medium cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" /> New Chat
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {messages.length === 0 && (
          <div className="max-w-xl mx-auto mt-8 sm:mt-14 text-center space-y-4">
            <div className="inline-flex h-12 w-12 rounded-2xl bg-orange-50 border border-orange-200 items-center justify-center text-[#EA580C] shadow-xs">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
              What would you like to order?
            </h2>
            <p className="text-sm text-zinc-600">
              Tell Genie what you&apos;re craving, your budget, or spice level — we&apos;ll find
              the best dishes near you and confirm before placing your order.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSend(prompt)}
                  className="text-xs px-4 py-3 rounded-2xl bg-white border border-zinc-200 hover:border-[#EA580C] hover:shadow-sm text-zinc-800 transition cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => {
          const isUser = m.role === 'user';
          const previewTrace = m.toolCalls?.find(
            (t) => t.name === 'preview_order' && !t.isError,
          );
          const previewResult = previewTrace?.result as
            | { confirmation_id?: string; requires_high_value_confirmation?: boolean }
            | undefined;
          const previewConfirmationId = previewResult?.confirmation_id;
          const isHighValue = Boolean(previewResult?.requires_high_value_confirmation);
          const hasPreview =
            !isUser &&
            idx === messages.length - 1 &&
            !isStreaming &&
            Boolean(previewTrace) &&
            !m.toolCalls?.some((t) => t.name === 'place_order' && !t.isError);

          const placedTrace = m.toolCalls?.find(
            (t) => (t.name === 'place_order' || t.name === 'track_order') && !t.isError,
          );
          const placedOrderId =
            m.liveOrderId ??
            (placedTrace?.result && typeof placedTrace.result === 'object'
              ? (placedTrace.result as { id?: string }).id
              : undefined);
          const liveOrder = placedOrderId
            ? orders.find((o) => o.id === placedOrderId)
            : undefined;

          return (
            <div
              key={idx}
              className={`group flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                  isUser
                    ? 'bg-zinc-900 border-zinc-900 text-white'
                    : 'bg-orange-50 border-orange-200 text-[#EA580C]'
                }`}
              >
                {isUser ? <User className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
              </div>

              <div className={`flex flex-col max-w-2xl w-full ${isUser ? 'items-end' : 'items-start'}`}>
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mb-2 space-y-1.5 w-full">
                    {m.toolCalls.map((tc, tIdx) => (
                      <ToolCallCard key={tIdx} trace={tc} />
                    ))}
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-zinc-900 text-white shadow-xs rounded-tr-sm'
                      : 'bg-white border border-zinc-200 text-zinc-900 shadow-xs rounded-tl-sm w-full'
                  }`}
                >
                  {isUser ? (
                    m.content
                  ) : m.content ? (
                    <MarkdownText content={m.content} />
                  ) : isStreaming && idx === messages.length - 1 ? (
                    <span className="text-zinc-500">Finding the best options…</span>
                  ) : (
                    ''
                  )}
                </div>

                {/* Clickable Dish Cards extracted from tool results */}
                {!isUser && m.toolCalls && m.toolCalls.length > 0 && (
                  <InChatDishCards
                    traces={m.toolCalls}
                    cart={cart}
                    onAddDish={onAddDish}
                    onUpdateQty={onUpdateQty}
                    onPreviewCart={() =>
                      onSend('Preview my current cart so I can confirm and place the order.')
                    }
                  />
                )}

                {/* Real-time E-Commerce Order Tracking Card */}
                {!isUser && liveOrder && (
                  <InChatOrderCard
                    order={liveOrder}
                    onAskGenieStatus={(id, restaurantName) =>
                      onSend(`What is the live status and ETA of order ${id} from ${restaurantName}?`)
                    }
                    onAskAdmin={onAskAdmin}
                  />
                )}

                {!isUser && m.content && (
                  <div className="mt-1 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => copyMessage(m.content, idx)}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <Check className="w-3 h-3 text-emerald-700" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedIdx === idx ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}

                {hasPreview && (
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    {isHighValue && (
                      <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                        Order exceeds ₹2,000 — please confirm high-value checkout
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={placingPreview}
                      onClick={async () => {
                        if (previewConfirmationId) {
                          setPlacingPreview(true);
                          try {
                            await onConfirmPreviewOrder(previewConfirmationId, isHighValue);
                          } finally {
                            setPlacingPreview(false);
                          }
                        } else {
                          onSend(
                            isHighValue
                              ? 'Yes, I confirm this high-value order above ₹2,000. Please place it.'
                              : 'Yes, confirm and place the order.',
                          );
                        }
                      }}
                      className={`btn-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-white text-xs font-semibold cursor-pointer w-fit disabled:opacity-50 ${
                        isHighValue
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-emerald-700 hover:bg-emerald-800'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {placingPreview
                        ? 'Placing Order…'
                        : isHighValue
                          ? 'Yes, Confirm High-Value Order'
                          : 'Yes, Place Order'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Floating Pill Composer */}
      <div className="p-3 sm:p-4 bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/90 to-transparent">
        {voiceNotice && (
          <p className="max-w-3xl mx-auto mb-2 text-center text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-full py-1 px-3">
            {voiceNotice}
          </p>
        )}
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl mx-auto rounded-full bg-white border border-zinc-200 shadow-md shadow-zinc-200/60 px-2 py-1.5 flex items-center gap-2 focus-within:border-[#EA580C] transition"
        >
          <button
            type="button"
            onClick={startVoiceInput}
            aria-label="Voice input"
            className={`h-9 w-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
              listening
                ? 'bg-red-50 text-red-700 animate-pulse'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <label htmlFor="chat-input" className="sr-only">
            Message Genie
          </label>
          <input
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Genie in English or Hinglish…"
            className="flex-1 bg-transparent px-2 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            aria-label="Send message"
            className="h-9 w-9 rounded-full bg-[#EA580C] hover:bg-[#DC4C07] disabled:bg-zinc-200 disabled:text-zinc-400 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
