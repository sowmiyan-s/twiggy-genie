'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, MapPin, ShieldCheck } from 'lucide-react';
import { API_URL, twiggyApi } from '@/lib/api';
import type { CartState, ChatMessage, OrderState, ToolCallTrace, UserProfile } from '@/types/twiggy';
import { AuthScreen } from '@/components/AuthScreen';
import { Header } from '@/components/Header';
import { ChatPanel } from '@/components/ChatPanel';
import { CartPanel } from '@/components/CartPanel';
import { OrderTracker } from '@/components/OrderTracker';
import { ExploreDrawer } from '@/components/ExploreDrawer';
import { ProfileModal } from '@/components/ProfileModal';
import { McpConnectModal } from '@/components/McpConnectModal';

export default function GeniePage() {
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderState[]>([]);
  const [bannerError, setBannerError] = useState('');

  const [activeView, setActiveView] = useState<'chat' | 'explore'>('chat');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [mobileTab, setMobileTab] = useState<'main' | 'cart'>('main');

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_token');
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) return;
    localStorage.setItem('twiggy_token', token);
    setBannerError('');

    twiggyApi
      .getProfile(token)
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('twiggy_token');
        setToken('');
      });

    twiggyApi.getCart(token).then(setCart).catch((err) => {
      setBannerError(err instanceof Error ? err.message : 'Unable to load cart');
    });
    twiggyApi
      .getOrders(token)
      .then((d) => setOrders(d.orders))
      .catch((err) => {
        setBannerError(err instanceof Error ? err.message : 'Unable to load orders');
      });

    const es = new EventSource(`${API_URL}/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.onmessage = (ev) => {
      try {
        const update = JSON.parse(ev.data) as { orderId: string; status: string; message?: string };
        setOrders((prev) =>
          prev.map((o) => (o.id === update.orderId ? { ...o, status: update.status } : o)),
        );
        if (update.status && update.status !== 'PLACED') {
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: `**Order Update:** ${update.message ?? `Order is now ${update.status.replace(/_/g, ' ').toLowerCase()}`}`,
            },
          ]);
        }
      } catch {
        // ignore heartbeat
      }
    };
    es.onerror = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setBannerError('You appear to be offline. Live order updates paused.');
      }
    };
    return () => es.close();
  }, [token]);

  async function sendMessage(content: string) {
    if (!content || isStreaming) return;
    setBannerError('');
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages([...nextMessages, { role: 'assistant', content: '', toolCalls: [] }]);
    setIsStreaming(true);

    try {
      const res = await fetch(`${API_URL}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({ error: 'Failed to reach Genie' }));
        throw new Error(errBody.error || 'Failed to reach Genie');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          let eventName = 'message';
          let dataStr = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event: ')) eventName = line.slice(7).trim();
            if (line.startsWith('data: ')) dataStr = line.slice(6).trim();
          }
          if (!dataStr) continue;
          const payload = JSON.parse(dataStr);

          if (eventName === 'text') {
            setMessages((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + payload.delta };
              }
              return copy;
            });
          } else if (eventName === 'tool') {
            setMessages((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === 'assistant') {
                copy[copy.length - 1] = {
                  ...last,
                  toolCalls: [...(last.toolCalls ?? []), payload as ToolCallTrace],
                };
              }
              return copy;
            });
          } else if (eventName === 'done') {
            if (payload.cart) setCart(payload.cart);
            twiggyApi.getOrders(token).then((d) => setOrders(d.orders)).catch(() => {});
          } else if (eventName === 'error') {
            throw new Error(payload.error);
          }
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Something went wrong';
      setBannerError(errMsg);
      setMessages((prev) => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last?.role === 'assistant') {
          copy[copy.length - 1] = { ...last, content: `Error: ${errMsg}` };
        }
        return copy;
      });
    } finally {
      setIsStreaming(false);
    }
  }

  if (!token) {
    return <AuthScreen onAuthenticated={setToken} />;
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#FAF9F7] text-[#18181B]">
      <Header
        profile={profile}
        activeView={activeView}
        onChangeView={(view) => {
          setActiveView(view);
          setMobileTab('main');
        }}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenMcp={() => setShowMcpModal(true)}
        onSignOut={() => {
          localStorage.removeItem('twiggy_token');
          setToken('');
          setProfile(null);
          setMessages([]);
        }}
      />

      {bannerError && (
        <div
          role="alert"
          className="shrink-0 bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-800 flex items-center justify-between"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {bannerError}
          </span>
          <button
            type="button"
            onClick={() => setBannerError('')}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile Navigation Bar */}
      <div className="lg:hidden shrink-0 grid grid-cols-3 border-b border-zinc-200 bg-white text-xs">
        <button
          type="button"
          onClick={() => {
            setActiveView('chat');
            setMobileTab('main');
          }}
          className={`py-2.5 font-semibold ${mobileTab === 'main' && activeView === 'chat' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Genie Chat
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveView('explore');
            setMobileTab('main');
          }}
          className={`py-2.5 font-semibold ${mobileTab === 'main' && activeView === 'explore' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Explore Menu
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`py-2.5 font-semibold ${mobileTab === 'cart' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Cart ({cart?.items.length ?? 0}) &amp; Orders
        </button>
      </div>

      {/* Main Workspace (strict min-h-0 flex-1 prevents scroll clipping) */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 grid-rows-[minmax(0,1fr)] overflow-hidden">
        <div
          className={`lg:col-span-2 border-r border-zinc-200 min-h-0 h-full overflow-hidden ${
            mobileTab === 'main' ? 'block' : 'hidden lg:block'
          }`}
        >
          {activeView === 'explore' ? (
            <ExploreDrawer
              token={token}
              city={profile?.city}
              diet={profile?.diet}
              cart={cart}
              onCartUpdated={setCart}
            />
          ) : (
            <ChatPanel
              messages={messages}
              isStreaming={isStreaming}
              onSend={sendMessage}
              onAddDish={async (dishId) => {
                try {
                  const updated = await twiggyApi.addCartItem(token, dishId, 1);
                  setCart(updated);
                } catch (err) {
                  setBannerError(err instanceof Error ? err.message : 'Could not add dish');
                }
              }}
              onResetChat={() => setMessages([])}
            />
          )}
        </div>

        <aside
          aria-label="Delivery preferences, cart and order tracking"
          className={`p-4 sm:p-5 space-y-4 overflow-y-auto min-h-0 h-full bg-zinc-50/80 ${
            mobileTab === 'cart' ? 'block' : 'hidden lg:block'
          }`}
        >
          {profile && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900">
                  <MapPin className="w-3.5 h-3.5 text-[#EA580C]" /> Delivering to {profile.city}
                </span>
                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className="text-[#EA580C] font-semibold hover:underline cursor-pointer"
                >
                  Edit
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 truncate">{profile.address}</p>
              <div className="pt-1.5 border-t border-zinc-100 flex items-center gap-1.5 text-[11px] text-zinc-600 flex-wrap">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="font-semibold uppercase text-emerald-700">{profile.diet}</span>
                <span>· Budget ₹{profile.defaultBudget}</span>
                {profile.allergens.length > 0 && (
                  <span className="text-red-700">· Avoid: {profile.allergens.join(', ')}</span>
                )}
              </div>
            </div>
          )}

          <CartPanel
            cart={cart}
            onUpdateQty={(id, qty) => twiggyApi.updateCartItem(token, id, qty).then(setCart)}
            onClear={() => twiggyApi.clearCart(token).then(setCart)}
            onPreviewViaGenie={() => {
              setActiveView('chat');
              setMobileTab('main');
              sendMessage('Preview my current cart so I can confirm and place the order.');
            }}
            onDirectCheckout={async (highValueConfirmed) => {
              try {
                const preview = await twiggyApi.previewOrder(token);
                const order = await twiggyApi.placeOrder(
                  token,
                  preview.confirmation_id,
                  highValueConfirmed,
                );
                setOrders((prev) => [order, ...prev]);
                setCart(await twiggyApi.getCart(token));
                setMessages((prev) => [
                  ...prev,
                  {
                    role: 'assistant',
                    content: `Order placed at **${order.restaurant.name}** (₹${order.total_amount}, ETA ${order.eta_minutes} mins). Tracking live updates now.`,
                  },
                ]);
              } catch (err) {
                setBannerError(err instanceof Error ? err.message : 'Checkout failed');
              }
            }}
          />

          <OrderTracker
            orders={orders}
            onCancel={(id) =>
              twiggyApi.cancelOrder(token, id).then(() =>
                setOrders((prev) =>
                  prev.map((o) => (o.id === id ? { ...o, status: 'CANCELLED' } : o)),
                ),
              )
            }
            onReorder={async (items) => {
              try {
                await twiggyApi.clearCart(token);
                let latest = null;
                for (const item of items) {
                  latest = await twiggyApi.addCartItem(token, item.dish_id, item.quantity);
                }
                if (latest) setCart(latest);
              } catch (err) {
                setBannerError(err instanceof Error ? err.message : 'Could not reorder items');
              }
            }}
          />
        </aside>
      </main>

      <ProfileModal
        open={showProfileModal}
        token={token}
        profile={profile}
        onClose={() => setShowProfileModal(false)}
        onUpdated={setProfile}
      />
      <McpConnectModal
        open={showMcpModal}
        token={token}
        onClose={() => setShowMcpModal(false)}
      />
    </div>
  );
}
