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
      className="hidden xl:flex flex-col w-64 shrink-0 border-r border-zinc-200 bg-[#F6F7F8] h-full min-h-0"
    >
      <div className="p-3.5 border-b border-zinc-200">
        <button
          type="button"
          onClick={onCreate}
          className="w-full py-2.5 px-3 rounded-lg bg-[#0F766E] hover:bg-[#0D5D57] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {threads.map((t) => {
          const isActive = t.id === activeId;
          return (
            <div
              key={t.id}
              className={`group flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm transition ${
                isActive
                  ? 'bg-white text-[#0F766E] font-semibold border border-zinc-200'
                  : 'text-zinc-700 hover:bg-white/70 border border-transparent'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(t)}
                title={t.title}
                className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(t.id)}
                aria-label={`Delete ${t.title}`}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
