'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeft,
  Plus,
  RotateCcw,
  SquarePen,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { CartState, ChatMessage, ChatThread, OrderState } from '@/types/twiggy';
import { ToolCallCard } from './ToolCallCard';
import { TypingWave } from './LoadingEffects';
import { MarkdownText } from './MarkdownText';
import { InChatDishCards } from './InChatDishCards';
import { extractDishesFromTraces } from '@/lib/dishRecommendations';
import { InChatOrderCard } from './InChatOrderCard';
import { twiggyApi } from '@/lib/api';
import { stripInternalToolDump } from '@/lib/chatToolContext';

interface ChatPanelProps {
  token: string;
  messages: ChatMessage[];
  isStreaming: boolean;
  cart: CartState | null;
  orders: OrderState[];
  address?: string;
  onSend: (text: string) => void;
  onAddDish: (dishId: string, restaurantId: string, restaurantName: string, quantity: number) => Promise<void>;
  onUpdateQty: (dishId: string, qty: number) => Promise<void>;
  onConfirmPreviewOrder: (confirmationId: string, highValueConfirmed: boolean) => Promise<void>;
  onAskAdmin: (orderId: string, message: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onReviewCart: () => Promise<void>;
  onExplore: () => void;
  onReorder: (restaurantId: string, restaurantName: string, items: CartState['items']) => Promise<void>;
  onResetChat: () => void;
  threads?: ChatThread[];
  activeThreadId?: string | null;
  onSelectThread?: (thread: ChatThread) => void;
  onDeleteThread?: (id: string) => void;
  compact?: boolean;
}

export function ChatPanel({
  token,
  messages,
  isStreaming,
  cart,
  orders,
  address,
  onSend,
  onAddDish,
  onUpdateQty,
  onConfirmPreviewOrder,
  onAskAdmin,
  onCancelOrder,
  onReviewCart,
  onExplore,
  onReorder,
  onResetChat,
  threads = [],
  activeThreadId,
  onSelectThread,
  onDeleteThread,
  compact = false,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, string>>({});
  const [favoriteError, setFavoriteError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => recognitionRef.current?.stop(), []);
  useEffect(() => {
    let active = true;
    setFavorites({});
    void twiggyApi.getFavorites(token).then((data) => { if (active) setFavorites(data.favorites); })
      .catch(() => { if (active) setFavoriteError('Could not load saved favorites.'); });
    return () => { active = false; };
  }, [token]);

  async function toggleFavorite(id: string, restaurantId: string) {
    const saved = !favorites[id];
    setFavoriteError('');
    try {
      await twiggyApi.setFavorite(token, id, saved);
      setFavorites((prev) => {
        const next = { ...prev };
        if (saved) next[id] = restaurantId; else delete next[id];
        return next;
      });
    } catch (err) { setFavoriteError(err instanceof Error ? err.message : 'Could not save favorite'); }
  }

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
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setListening(false);
      return;
    }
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
    recognitionRef.current = rec;
    setListening(true);
    setVoiceNotice('Listening. Tap the microphone again to stop.');
    rec.onresult = (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = ev.results[0]?.[0]?.transcript;
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      setVoiceNotice((notice) => notice.startsWith('Listening.') ? '' : notice);
    };
    rec.onerror = (event: { error: string }) => {
      recognitionRef.current = null;
      setListening(false);
      setVoiceNotice(event.error === 'not-allowed'
        ? 'Microphone access was denied. Check your browser permissions or type your message.'
        : 'Voice input could not hear you. Try again or type your message.');
    };
    try { rec.start(); } catch {
      recognitionRef.current = null;
      setListening(false);
      setVoiceNotice('Could not start the microphone. Please type your message or try again.');
    }
  }

  const activeThreadTitle =
    threads.find((t) => t.id === activeThreadId)?.title || 'New Order Chat';

  return (
    <section className="flex flex-col h-full min-h-0 bg-dot-grid relative">
      {/* ChatGPT-style mobile slide-out sidebar drawer */}
      {!compact && mobileSidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] xl:hidden"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile chat history"
            className="fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] bg-[#F8F9FA] border-r border-zinc-200 shadow-xl flex flex-col xl:hidden"
          >
            <div className="h-14 px-4 border-b border-zinc-200 bg-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img src="/logo.png" alt="Twiggy Genie" className="h-7 w-7 object-contain shrink-0" />
                <span className="font-display font-bold text-sm text-zinc-900 truncate">
                  Chat History
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Close chat history"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-zinc-200/80">
              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  onResetChat();
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-[#FF2E43] hover:bg-[#E11D33] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" /> New chat
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
              {threads.length === 0 ? (
                <p className="text-xs text-zinc-500 px-3 py-4 text-center">No chats yet.</p>
              ) : (
                threads.map((t) => {
                  const isActive = t.id === activeThreadId;
                  return (
                    <div
                      key={t.id}
                      className={`flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm transition ${
                        isActive
                          ? 'bg-white text-[#FF2E43] font-semibold border border-zinc-200 shadow-2xs'
                          : 'text-zinc-700 hover:bg-white/80 border border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectThread) onSelectThread(t);
                          setMobileSidebarOpen(false);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate text-xs sm:text-sm">
                          {t.title}
                        </span>
                      </button>
                      {threads.length > 1 && onDeleteThread && (
                        <button
                          type="button"
                          onClick={() => onDeleteThread(t.id)}
                          aria-label={`Delete ${t.title}`}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </>
      )}

      {/* ChatGPT-style top sub-bar: sidebar toggle + title + new chat */}
      <div className="shrink-0 px-3 sm:px-6 py-2 border-b border-zinc-200/70 bg-white/90 backdrop-blur-xs">
        <div className="max-w-3xl mx-auto w-full flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!compact && (
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open chat history"
                className="xl:hidden p-1.5 rounded-lg text-zinc-700 hover:bg-zinc-100 cursor-pointer shrink-0 transition"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            {!compact && (
              <button
                type="button"
                onClick={onExplore}
                className="hidden sm:inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[#FF2E43] font-semibold hover:bg-[#FFF1F2] cursor-pointer transition"
              >
                Explore Menu
              </button>
            )}
            <span className="xl:hidden text-xs font-semibold text-zinc-800 truncate">
              {activeThreadTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={onResetChat}
            aria-label="New chat"
            className={`${compact ? 'inline-flex' : 'xl:hidden inline-flex'} items-center gap-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 px-2.5 py-1.5 text-zinc-800 font-semibold whitespace-nowrap cursor-pointer shrink-0 transition`}
          >
            {compact ? <RotateCcw className="w-3 h-3" /> : <SquarePen className="w-3.5 h-3.5" />}
            <span>New Chat</span>
          </button>
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto ${compact ? 'p-3' : 'px-3 py-4 sm:p-6'}`}>
        <div className={`max-w-3xl mx-auto w-full ${compact ? 'space-y-3.5' : 'space-y-5'}`}>
        {favoriteError && <p role="alert" className="text-sm text-red-700">{favoriteError}</p>}
        {messages.length === 0 && (
          <div className={`max-w-xl mx-auto text-center space-y-4 ${compact ? 'mt-3' : 'mt-6 sm:mt-14'}`}>
            <div className={`${compact ? 'h-12 w-12' : 'h-14 w-14'} inline-flex rounded-2xl bg-[#FFF1F2] border border-red-200/80 items-center justify-center`}>
              <img src="/logo.png" alt="Twiggy Genie" className={`${compact ? 'h-8 w-8' : 'h-10 w-10'} object-contain`} />
            </div>
            <div className="space-y-1.5">
              <h2 className={`${compact ? 'text-lg' : 'text-xl sm:text-2xl'} font-display font-bold tracking-tight text-zinc-900`}>
                What would you like to order?
              </h2>
              <p className={`${compact ? 'text-xs' : 'text-xs sm:text-sm'} text-zinc-500 max-w-md mx-auto`}>
                Tell Genie your cravings, budget, or spice level — we&apos;ll find safe dishes and confirm before ordering.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left pt-1">
              {[
                { title: 'Spicy biryani under ₹350', sub: 'Find top-rated picks nearby' },
                { title: 'Change my delivery city to Mumbai', sub: 'Switch your location anytime' },
                { title: 'Top-rated South Indian combos', sub: 'Dosa, idli & filter coffee' },
                { title: 'Suggest a sweet dessert', sub: 'Gulab jamun, brownies & more' },
              ].map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onSend(item.title)}
                  className="rounded-2xl border border-zinc-200/90 bg-white hover:border-[#FF2E43]/40 hover:bg-[#FFF1F2]/40 px-3.5 py-2.5 transition cursor-pointer"
                >
                  <p className="text-xs font-semibold text-zinc-900">{item.title}</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">{item.sub}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => {
          const isUser = m.role === 'user';
          const visibleContent = isUser ? m.content : stripInternalToolDump(m.content);
          const hasRecommendations = !isUser && !isStreaming && !!m.toolCalls?.some(
            (t) => !t.isError && (t.name === 'search_restaurants' || t.name === 'get_menu'),
          ) && !m.toolCalls.some((t) => ['add_to_cart', 'update_cart_item', 'preview_order', 'place_order'].includes(t.name))
            && extractDishesFromTraces(m.toolCalls, m.content).length > 0;
          const previewTrace = m.toolCalls?.find(
            (t) => t.name === 'preview_order' && !t.isError,
          );
          const previewResult = previewTrace?.result as
            | (Partial<CartState> & { confirmation_id?: string; expires_at?: string })
            | undefined;
          const previewConfirmationId = previewResult?.confirmation_id;
          const isHighValue = Boolean(previewResult?.requires_high_value_confirmation);
          const isPreviewPaid = Boolean(
            m.toolCalls?.some((t) => t.name === 'place_order' && !t.isError) ||
              messages.slice(idx + 1).some(
                (later) =>
                  Boolean(later.liveOrderId) ||
                  Boolean(later.toolCalls?.some((t) => t.name === 'place_order' && !t.isError)),
              ),
          );
          const hasPreview =
            !isUser &&
            idx === messages.length - 1 &&
            !isStreaming &&
            Boolean(previewTrace) &&
            !isPreviewPaid &&
            Boolean(cart?.items?.length);

          const insightsTrace = m.toolCalls?.find(
            (t) => t.name === 'order_insights' && !t.isError,
          );
          const insightsData = insightsTrace?.result as
            | {
                orderCount?: number;
                orderValue?: number;
                deliveredValue?: number;
                statuses?: Record<string, number>;
                favoriteDishes?: Array<{ name: string; quantity: number; orders: number }>;
              }
            | undefined;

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
                className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 border overflow-hidden ${
                  isUser
                    ? 'bg-zinc-900 border-zinc-900 text-white'
                    : 'bg-[#FFF1F2] border-red-200/80 p-1'
                }`}
              >
                {isUser ? (
                  <User className="w-3.5 h-3.5" />
                ) : (
                  <img src="/logo.png" alt="Twiggy Genie" className="h-full w-full object-contain" />
                )}
              </div>

              <div className={`flex flex-col max-w-2xl w-full ${isUser ? 'items-end' : 'items-start'}`}>
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <details className="mb-2 w-full text-xs text-zinc-600">
                    <summary className="inline-flex items-center gap-1.5 cursor-pointer rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:border-[#FF2E43]/40 hover:text-[#FF2E43] transition">
                      Used {m.toolCalls.length} {m.toolCalls.length === 1 ? 'tool' : 'tools'} · View workflow
                    </summary>
                    <div className="space-y-1.5 mt-1.5">
                    {m.toolCalls.map((tc, tIdx) => (
                      <ToolCallCard key={tIdx} trace={tc} />
                    ))}
                    </div>
                  </details>
                )}

                <div
                  className={`text-sm leading-relaxed ${
                    isUser
                      ? 'rounded-3xl bg-zinc-900 text-white px-4 py-2.5 max-w-[85%]'
                      : hasPreview && previewResult?.confirmation_id
                        ? 'rounded-2xl bg-white border border-zinc-200 px-4 py-3 text-zinc-900 shadow-xs w-full min-w-0 break-words'
                        : 'py-0.5 text-zinc-900 w-full min-w-0 break-words'
                  }`}
                >
                  {isUser ? (
                    visibleContent
                  ) : hasPreview && previewResult?.confirmation_id ? (
                    <div className="space-y-2">
                      <h3 className="font-bold">Review your order</h3>
                      <p className="font-semibold">{previewResult.restaurant?.name}</p>
                      {previewResult.items?.map((item) => (
                        <div key={item.dish_id} className="flex justify-between gap-3">
                          <span>{item.quantity} × {item.name}</span><span>₹{item.line_total}</span>
                        </div>
                      ))}
                      <p className="font-bold">Total ₹{previewResult.total}</p>
                      <p>Deliver to {address || 'your saved address'}</p>
                      <p>Estimated delivery · {previewResult.eta_minutes} minutes</p>
                    </div>
                  ) : previewResult?.confirmation_id && isPreviewPaid ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-zinc-900">Order review</h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <Check className="w-3.5 h-3.5" /> Paid · Done
                        </span>
                      </div>
                      <p className="font-semibold text-zinc-800">{previewResult.restaurant?.name}</p>
                      {previewResult.items?.map((item) => (
                        <div key={item.dish_id} className="flex justify-between gap-3 text-zinc-600">
                          <span>{item.quantity} × {item.name}</span><span>₹{item.line_total}</span>
                        </div>
                      ))}
                      <p className="font-bold text-zinc-900">Total ₹{previewResult.total}</p>
                    </div>
                  ) : hasRecommendations ? (
                    visibleContent ? <MarkdownText content={visibleContent} /> : <>Choose a quantity and add a dish, or tell me which one you want.</>
                  ) : visibleContent ? (
                    <MarkdownText content={visibleContent} />
                  ) : isStreaming && idx === messages.length - 1 ? (
                    <TypingWave label="Finding the best options" />
                  ) : (
                    ''
                  )}
                </div>

                {/* Clickable Dish Cards extracted from tool results */}
                {!isUser && m.toolCalls && m.toolCalls.length > 0 && (
                  <>
                  {hasRecommendations && idx < messages.length - 1 && (
                    <p className="mt-3 text-xs font-medium text-zinc-600">Earlier suggestions</p>
                  )}
                  <InChatDishCards
                    traces={m.toolCalls}
                    assistantText={visibleContent}
                    cart={cart}
                    onAddDish={onAddDish}
                    onUpdateQty={onUpdateQty}
                    favorites={favorites}
                    onToggleFavorite={toggleFavorite}
                    onPreviewCart={() => void onReviewCart()}
                    compact={compact}
                  />
                  </>
                )}

                {/* Order Insights Card when order_insights ran */}
                {!isUser && insightsData && typeof insightsData.orderCount === 'number' && (
                  <InChatInsightsCard data={insightsData} />
                )}

                {/* Real-time E-Commerce Order Tracking Card */}
                {!isUser && liveOrder && (
                  <InChatOrderCard
                    order={liveOrder}
                    onAskGenieStatus={(id, restaurantName) =>
                      onSend(`What is the live status and ETA of order ${id} from ${restaurantName}?`)
                    }
                    onAskAdmin={onAskAdmin}
                    onCancelOrder={onCancelOrder}
                  />
                )}

                {!isUser && visibleContent && (
                  <div className="mt-1 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => copyMessage(visibleContent, idx)}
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

                {hasPreview && previewConfirmationId && (
                  <PreviewActions key={previewConfirmationId} confirmationId={previewConfirmationId}
                    highValue={isHighValue} expiresAt={previewResult?.expires_at}
                    onConfirm={onConfirmPreviewOrder} onRefresh={onReviewCart} />
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
        </div>
      </div>

      {/* Floating Pill Composer */}
      <div className="px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-4 bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/90 to-transparent">
        {voiceNotice && (
          <p className="max-w-3xl mx-auto mb-2 text-center text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-full py-1 px-3">
            {voiceNotice}
          </p>
        )}
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl mx-auto rounded-full bg-white border border-zinc-200 shadow-md shadow-zinc-200/60 px-2 py-1.5 flex items-center gap-2 focus-within:border-[#FF2E43] transition"
        >
          <button
            type="button"
            onClick={startVoiceInput}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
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
            placeholder="Message Twiggy Genie…"
            className="flex-1 bg-transparent px-2 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            aria-label="Send message"
            className="h-9 w-9 rounded-full bg-[#FF2E43] hover:bg-[#E11D33] disabled:bg-zinc-200 disabled:text-zinc-400 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}

function PreviewActions({ confirmationId, highValue, expiresAt, onConfirm, onRefresh }: {
  confirmationId: string;
  highValue: boolean;
  expiresAt?: string;
  onConfirm: (id: string, highValueConfirmed: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)) : null;
  const expired = seconds === 0;
  async function place() {
    if (busy || expired || (highValue && !ack)) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm(confirmationId, ack);
      setClosed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order.');
    } finally {
      setBusy(false);
    }
  }
  if (closed) return <p className="mt-2 text-sm text-zinc-600">Review closed.</p>;
  return (
    <div className="mt-2 w-full space-y-2">
      {seconds !== null && <p role="status" className="text-xs text-zinc-600">
        {expired ? 'This review has expired.' : `Review valid for ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
      </p>}
      {highValue && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I confirm the high-value total.</label>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => setClosed(true)} className="rounded-xl bg-zinc-100 px-4 py-2 text-sm font-medium">Close review</button>
        {(expired || error) && <button type="button" disabled={busy} onClick={() => void onRefresh()} className="rounded-xl bg-zinc-100 px-4 py-2 text-sm font-medium">Refresh review</button>}
        <button type="button" disabled={busy || expired || (highValue && !ack)} onClick={() => void place()} className="rounded-xl bg-[#FF2E43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Placing...' : 'Place order'}</button>
      </div>
      <p className="text-xs text-zinc-600">You can also confirm your order in chat.</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function InChatInsightsCard({
  data,
}: {
  data: {
    orderCount?: number;
    orderValue?: number;
    deliveredValue?: number;
    statuses?: Record<string, number>;
    favoriteDishes?: Array<{ name: string; quantity: number; orders: number }>;
  };
}) {
  const delivered = data.statuses?.DELIVERED ?? 0;
  const cancelled = data.statuses?.CANCELLED ?? 0;
  const topDishes = (data.favoriteDishes ?? []).slice(0, 3);
  return (
    <div className="mt-2.5 w-full rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 shadow-xs">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-2.5">
          <p className="text-[11px] text-zinc-500">Orders</p>
          <p className="text-base font-bold text-zinc-900 tabular-nums">{data.orderCount ?? 0}</p>
        </div>
        <div className="rounded-xl bg-[#FFF1F2] border border-red-100 p-2.5">
          <p className="text-[11px] text-[#B91C28]">Order Value</p>
          <p className="text-base font-bold text-zinc-900 tabular-nums">
            ₹{(data.orderValue ?? 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
          <p className="text-[11px] text-emerald-700">Delivered / Cancel</p>
          <p className="text-base font-bold text-zinc-900 tabular-nums">
            {delivered} / {cancelled}
          </p>
        </div>
      </div>
      {topDishes.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">
            Top dishes
          </p>
          <div className="flex flex-wrap gap-1.5">
            {topDishes.map((dish) => (
              <span
                key={dish.name}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-800"
              >
                <strong className="text-[#FF2E43]">{dish.quantity}×</strong> {dish.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
