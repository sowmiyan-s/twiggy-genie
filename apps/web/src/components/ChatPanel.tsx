'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Mic, MicOff, Send, Sparkles } from 'lucide-react';
import type { ChatMessage } from '@/types/twiggy';
import { ToolCallCard } from './ToolCallCard';

interface ChatPanelProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  onSend: (text: string) => void;
}

const STARTER_PROMPTS = [
  "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian",
  'Kuch light aur tasty dikhao 400 ke andar',
  'Get me a quick lunch',
  'Show top rated restaurants near me',
];

export function ChatPanel({ messages, isStreaming, onSend }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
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

  function startVoiceInput() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) return;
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
    <section className="flex flex-col h-full bg-[#0F0E0D]">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {messages.length === 0 && (
          <div className="max-w-xl mx-auto mt-8 sm:mt-14 text-center space-y-4">
            <div className="inline-flex h-12 w-12 rounded-2xl bg-[#FF6B2C]/15 border border-[#FF6B2C]/30 items-center justify-center text-[#FF6B2C]">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">What are you craving today?</h2>
            <p className="text-sm text-stone-400">
              Genie searches Twiggy across 6 cities, enforces your diet &amp; allergens in code,
              and always previews your cart before ordering.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSend(prompt)}
                  className="text-xs px-3.5 py-3 rounded-2xl bg-[#181614] border border-[#2E2925] hover:border-[#FF6B2C]/60 text-stone-200 transition cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => {
          const hasPreview =
            m.role === 'assistant' &&
            idx === messages.length - 1 &&
            !isStreaming &&
            m.toolCalls?.some((t) => t.name === 'preview_order' && !t.isError) &&
            !m.toolCalls?.some((t) => t.name === 'place_order' && !t.isError);

          return (
            <div
              key={idx}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              {m.toolCalls && m.toolCalls.length > 0 && (
                <div className="mb-2 space-y-1.5 max-w-2xl w-full">
                  {m.toolCalls.map((tc, tIdx) => (
                    <ToolCallCard key={tIdx} trace={tc} />
                  ))}
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#FF6B2C] text-black font-medium'
                    : 'bg-[#181614] border border-[#2E2925] text-stone-100'
                }`}
              >
                {m.content || (isStreaming && idx === messages.length - 1 ? 'Thinking…' : '')}
              </div>

              {hasPreview && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSend('Yes, confirm and place the order.')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Yes, Place Order
                  </button>
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 border-t border-[#2E2925] bg-[#181614]/80 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={startVoiceInput}
          title="Voice input"
          className={`p-2.5 rounded-xl border transition cursor-pointer ${
            listening
              ? 'bg-red-500/20 border-red-500 text-red-300 animate-pulse'
              : 'bg-[#221F1C] border-[#2E2925] text-stone-400 hover:text-stone-100'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Genie in English or Hinglish…"
          className="flex-1 rounded-xl bg-[#221F1C] border border-[#2E2925] px-4 py-2.5 text-sm focus:outline-none focus:border-[#FF6B2C]"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#FF6B2C] hover:bg-[#ff7d45] disabled:opacity-50 text-black font-semibold flex items-center gap-1.5 text-sm transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
