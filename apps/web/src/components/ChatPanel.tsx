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
    <section className="flex flex-col h-full bg-[#F8F7F4]">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {messages.length === 0 && (
          <div className="max-w-xl mx-auto mt-8 sm:mt-14 text-center space-y-4">
            <div className="inline-flex h-12 w-12 rounded-2xl bg-orange-100 border border-orange-200 items-center justify-center text-[#EA580C]">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
              What would you like to order?
            </h2>
            <p className="text-sm text-zinc-600">
              Genie searches Twiggy across 6 cities, enforces your diet &amp; allergens in code,
              and always previews your cart before ordering.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSend(prompt)}
                  className="text-xs px-3.5 py-3 rounded-2xl bg-white border border-[#E5E2DC] hover:border-[#EA580C] text-zinc-800 transition shadow-2xs cursor-pointer"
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
                    ? 'bg-[#EA580C] text-white font-medium shadow-2xs'
                    : 'bg-white border border-[#E5E2DC] text-zinc-900 shadow-2xs'
                }`}
              >
                {m.content || (isStreaming && idx === messages.length - 1 ? 'Thinking…' : '')}
              </div>

              {hasPreview && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSend('Yes, confirm and place the order.')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition cursor-pointer"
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
        className="p-3 sm:p-4 border-t border-[#E5E2DC] bg-white flex items-center gap-2"
      >
        <button
          type="button"
          onClick={startVoiceInput}
          aria-label="Voice input"
          className={`p-2.5 rounded-xl border transition cursor-pointer ${
            listening
              ? 'bg-red-50 border-red-300 text-red-700 animate-pulse'
              : 'bg-[#F3F2EE] border-[#E5E2DC] text-zinc-600 hover:text-zinc-900'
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
          className="flex-1 rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-4 py-2.5 text-sm text-zinc-900 focus:bg-white focus:outline-none focus:border-[#EA580C]"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 text-sm transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
