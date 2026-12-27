'use client';

import React from 'react';
import Link from 'next/link';
import { MessageSquare, Package, ShoppingBag, Store } from 'lucide-react';

export function MobileBottomNav({
  activeTab,
  cartCount = 0,
  activeOrdersCount = 0,
  onSelectChat,
  onSelectExplore,
  onSelectCart,
}: {
  activeTab: 'chat' | 'explore' | 'orders' | 'cart';
  cartCount?: number;
  activeOrdersCount?: number;
  onSelectChat: () => void;
  onSelectExplore: () => void;
  onSelectCart: () => void;
}) {
  const itemClass = (active: boolean) =>
    `relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] transition cursor-pointer ${
      active ? 'text-[#FF2E43] font-semibold' : 'text-zinc-500 hover:text-zinc-900 font-medium'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden shrink-0 grid grid-cols-4 border-t border-zinc-200 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] z-20"
    >
      <button type="button" onClick={onSelectChat} className={itemClass(activeTab === 'chat')}>
        {activeTab === 'chat' && (
          <span className="absolute top-0 h-0.5 w-8 rounded-full bg-[#FF2E43]" />
        )}
        <MessageSquare className="w-5 h-5" />
        <span>Chat</span>
      </button>

      <button type="button" onClick={onSelectExplore} className={itemClass(activeTab === 'explore')}>
        {activeTab === 'explore' && (
          <span className="absolute top-0 h-0.5 w-8 rounded-full bg-[#FF2E43]" />
        )}
        <Store className="w-5 h-5" />
        <span>Explore</span>
      </button>

      <Link href="/orders" className={itemClass(activeTab === 'orders')}>
        {activeTab === 'orders' && (
          <span className="absolute top-0 h-0.5 w-8 rounded-full bg-[#FF2E43]" />
        )}
        <span className="relative">
          <Package className="w-5 h-5" />
          {activeOrdersCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#FF2E43] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
              {activeOrdersCount}
            </span>
          )}
        </span>
        <span>Orders</span>
      </Link>

      <button type="button" onClick={onSelectCart} className={itemClass(activeTab === 'cart')}>
        {activeTab === 'cart' && (
          <span className="absolute top-0 h-0.5 w-8 rounded-full bg-[#FF2E43]" />
        )}
        <span className="relative">
          <ShoppingBag className="w-5 h-5" />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#FF2E43] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
              {cartCount}
            </span>
          )}
        </span>
        <span>Cart</span>
      </button>
    </nav>
  );
}
