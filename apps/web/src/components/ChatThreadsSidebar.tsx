'use client';

import React from 'react';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import type { ChatThread } from '@/types/twiggy';

interface ChatThreadsSidebarProps {
  threads: ChatThread[];
  activeId: string | null;
  onSelect: (thread: ChatThread) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}

export function ChatThreadsSidebar({
  threads,
  activeId,
  onSelect,
  onCreate,
  onDelete,
}: ChatThreadsSidebarProps) {
  return (
    <aside
      aria-label="Chat threads"
      className="hidden xl:flex flex-col w-56 shrink-0 border-r border-zinc-200 bg-white h-full min-h-0"
    >
      <div className="p-3 border-b border-zinc-100">
        <button
          type="button"
          onClick={onCreate}
          className="w-full py-2 px-3 rounded-xl bg-[#EA580C] hover:bg-[#DC4C07] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {threads.map((t) => {
          const isActive = t.id === activeId;
          return (
            <div
              key={t.id}
              className={`group flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition ${
                isActive ? 'bg-orange-50 text-[#C2410C] font-semibold' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(t)}
                className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{t.title}</span>
                  <span className="block text-[10px] font-mono text-zinc-400 truncate">
                    #{t.id.slice(-6)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(t.id)}
                aria-label={`Delete ${t.title}`}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
