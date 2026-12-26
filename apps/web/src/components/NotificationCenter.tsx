'use client';

import React, { useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import type { AppNotification } from '@/types/twiggy';

export function NotificationCenter({
  notifications,
  onMarkAllRead,
  onClear,
}: {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open && unread > 0) onMarkAllRead();
        }}
        aria-label={`Notifications (${unread} unread)`}
        className="relative p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#FF2E43] text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="fixed inset-x-3 top-14 w-auto rounded-2xl border border-zinc-200 bg-white shadow-xl z-40 overflow-hidden sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-80">
            <div className="px-3.5 py-2.5 border-b border-zinc-100 flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-900">Notifications</span>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Read
                    </button>
                    <button
                      type="button"
                      onClick={onClear}
                      className="text-zinc-500 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
              {notifications.length === 0 ? (
                <p className="p-4 text-xs text-zinc-500 text-center">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 text-xs space-y-0.5 ${n.read ? 'bg-white' : 'bg-[#FFF1F2]/40'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          n.type === 'alert'
                            ? 'text-red-700'
                            : n.type === 'order'
                              ? 'text-emerald-800'
                              : 'text-zinc-900'
                        }`}
                      >
                        {n.title}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {new Date(n.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-zinc-600">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
