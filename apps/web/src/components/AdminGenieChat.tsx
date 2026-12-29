'use client';

import React, { useRef, useState } from 'react';
import { ArrowUp, Sparkles } from 'lucide-react';
import { API_URL } from '@/lib/api';
import { MarkdownText } from './MarkdownText';

export function AdminGenieChat({ token }: { token: string }) {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toolContext = useRef<Record<number, unknown[]>>({});

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || busy) return;
    const next = [...messages, { role: 'user' as const, content: input.trim() }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/api/chat/stream`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ messages: next.map((message, index) => ({
          ...message,
          content: message.content + (index >= next.length - 3 && toolContext.current[index]?.length
            ? `\nPrevious tool results: ${JSON.stringify(toolContext.current[index]).slice(0, 4000)}` : ''),
        })) }),
      });
      if (!response.ok || !response.body) throw new Error('Could not reach Genie.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';
        for (const chunk of chunks) {
          const event = chunk.split('\n').find((line) => line.startsWith('event: '))?.slice(7);
          const data = chunk.split('\n').find((line) => line.startsWith('data: '))?.slice(6);
          if (!data) continue;
          const payload = JSON.parse(data);
          if (event === 'error') throw new Error(payload.error || 'Genie could not complete the request.');
          if (event === 'tool') {
            const index = next.length;
            toolContext.current[index] = [...(toolContext.current[index] ?? []), {
              name: payload.name, result: payload.result, isError: payload.isError,
            }];
          }
          if (event === 'text') setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            copy[copy.length - 1] = { ...last, content: last.content + payload.delta };
            return copy;
          });
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant' && !last.content) return prev.slice(0, -1);
        return prev;
      });
      setError(err instanceof Error ? err.message : 'Could not reach Genie.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3">
      <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-[#FF2E43]" /> Dispatch Genie</h2>
      <div className="max-h-72 overflow-y-auto space-y-3" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'rounded-xl bg-zinc-100 p-3 text-sm' : 'text-sm text-zinc-800'}>
            {m.role === 'user' ? m.content : <MarkdownText content={m.content || 'Working…'} />}
          </div>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <form onSubmit={send} className="flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Message Dispatch Genie"
          placeholder="Ask about orders or dispatch…" className="flex-1 min-w-0 rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="rounded-xl bg-[#FF2E43] px-3 text-white disabled:opacity-50"><ArrowUp size={18} /></button>
      </form>
    </section>
  );
}
