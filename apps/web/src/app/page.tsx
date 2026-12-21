'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, MapPin, ShieldCheck } from 'lucide-react';
import { API_URL, twiggyApi } from '@/lib/api';
import type {
  AppNotification,
  CartState,
  ChatMessage,
  ChatThread,
  OrderState,
  ToolCallTrace,
  UserProfile,
} from '@/types/twiggy';
import { AuthScreen } from '@/components/AuthScreen';
import { Header } from '@/components/Header';
import { ChatPanel } from '@/components/ChatPanel';
import { ChatThreadsSidebar } from '@/components/ChatThreadsSidebar';
import { CartPanel } from '@/components/CartPanel';
import { OrderTracker } from '@/components/OrderTracker';
import { ExploreDrawer } from '@/components/ExploreDrawer';
import { AdminDispatchPanel } from '@/components/AdminDispatchPanel';
import { ProfileModal } from '@/components/ProfileModal';
import { McpConnectModal } from '@/components/McpConnectModal';

export default function GeniePage() {
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const activeThreadIdRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderState[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [bannerError, setBannerError] = useState('');

  const [activeView, setActiveView] = useState<'chat' | 'explore' | 'dispatch'>('chat');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [mobileTab, setMobileTab] = useState<'main' | 'cart'>('main');

  function pushNotification(title: string, message: string, type: AppNotification['type'] = 'info') {
    setNotifications((prev) => [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title,
        message,
        type,
        read: false,
        timestamp: new Date().toISOString(),
      },
      ...prev.slice(0, 29),
    ]);
  }

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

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

    twiggyApi
      .listChats(token)
      .then(async (d) => {
        if (d.threads.length > 0) {
          setThreads(d.threads);
          setActiveThreadId(d.threads[0].id);
          setMessages(d.threads[0].messages ?? []);
        } else {
          const created = await twiggyApi.createChat(token, 'Order Chat 1', []);
          setThreads([created]);
          setActiveThreadId(created.id);
          setMessages([]);
        }
      })
      .catch(() => {});

    const es = new EventSource(`${API_URL}/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.onmessage = (ev) => {
      try {
        const update = JSON.parse(ev.data) as { orderId: string; status: string; message?: string };
        setOrders((prev) =>
          prev.map((o) => (o.id === update.orderId ? { ...o, status: update.status } : o)),
        );
        const msgText =
          update.message ?? `Order is now ${update.status.replace(/_/g, ' ').toLowerCase()}`;
        pushNotification(`Order ${update.status}`, msgText, 'order');
        if (update.status && update.status !== 'PLACED') {
          setMessages((prev) => [...prev, { role: 'assistant', content: `**Order Update:** ${msgText}` }]);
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

  async function persistThread(threadId: string | null, nextMessages: ChatMessage[]) {
    if (!threadId || !token) return;
    const firstUser = nextMessages.find((m) => m.role === 'user')?.content;
    const autoTitle = firstUser ? firstUser.slice(0, 34) + (firstUser.length > 34 ? '…' : '') : undefined;
    try {
      const updated = await twiggyApi.updateChat(token, threadId, {
        ...(autoTitle ? { title: autoTitle } : {}),
        messages: nextMessages,
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch {
      // ignore background persistence failure
    }
  }

  async function createNewThread() {
    if (!token) return;
    const created = await twiggyApi.createChat(token, `Order Chat ${threads.length + 1}`, []);
    setThreads((prev) => [created, ...prev]);
    setActiveThreadId(created.id);
    setMessages([]);
  }

  async function deleteThread(id: string) {
    if (!token || threads.length <= 1) return;
    await twiggyApi.deleteChat(token, id).catch(() => {});
    const remaining = threads.filter((t) => t.id !== id);
    setThreads(remaining);
    if (activeThreadId === id && remaining[0]) {
      setActiveThreadId(remaining[0].id);
      setMessages(remaining[0].messages ?? []);
    }
  }

  async function sendMessage(content: string) {
    if (!content || isStreaming) return;
    setBannerError('');
    const threadId = activeThreadIdRef.current;
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }];
    let finalMessages: ChatMessage[] = [...nextMessages, { role: 'assistant', content: '', toolCalls: [] }];
    setMessages(finalMessages);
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
              finalMessages = copy;
              return copy;
            });
          } else if (eventName === 'tool') {
            const tc = payload as ToolCallTrace;
            if (tc.isError) {
              pushNotification('Safety Guardrail', String((tc.result as { error?: string })?.error || 'Blocked'), 'alert');
            }
            setMessages((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === 'assistant') {
                copy[copy.length - 1] = {
                  ...last,
                  toolCalls: [...(last.toolCalls ?? []), tc],
                };
              }
              finalMessages = copy;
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
      await persistThread(threadId, finalMessages);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Something went wrong';
      setBannerError(errMsg);
      pushNotification('Chat Error', errMsg, 'alert');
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
          setThreads([]);
          setNotifications([]);
        }}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onClearNotifications={() => setNotifications([])}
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
      <div className="lg:hidden shrink-0 grid grid-cols-4 border-b border-zinc-200 bg-white text-[11px]">
        <button
          type="button"
          onClick={() => {
            setActiveView('chat');
            setMobileTab('main');
          }}
          className={`py-2.5 font-semibold ${mobileTab === 'main' && activeView === 'chat' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveView('explore');
            setMobileTab('main');
          }}
          className={`py-2.5 font-semibold ${mobileTab === 'main' && activeView === 'explore' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Explore
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveView('dispatch');
            setMobileTab('main');
          }}
          className={`py-2.5 font-semibold ${mobileTab === 'main' && activeView === 'dispatch' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Dispatch
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`py-2.5 font-semibold ${mobileTab === 'cart' ? 'text-[#EA580C] border-b-2 border-[#EA580C]' : 'text-zinc-500'}`}
        >
          Cart ({cart?.items.length ?? 0})
        </button>
      </div>

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 grid-rows-[minmax(0,1fr)] overflow-hidden">
        <div
          className={`lg:col-span-2 border-r border-zinc-200 min-h-0 h-full overflow-hidden flex ${
            mobileTab === 'main' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeView === 'chat' && (
            <ChatThreadsSidebar
              threads={threads}
              activeId={activeThreadId}
              onSelect={(t) => {
                setActiveThreadId(t.id);
                setMessages(t.messages ?? []);
              }}
              onCreate={createNewThread}
              onDelete={deleteThread}
            />
          )}

          <div className="flex-1 min-w-0 h-full overflow-hidden">
            {activeView === 'explore' ? (
              <ExploreDrawer
                token={token}
                city={profile?.city}
                diet={profile?.diet}
                cart={cart}
                onCartUpdated={setCart}
              />
            ) : activeView === 'dispatch' ? (
              <AdminDispatchPanel token={token} />
            ) : (
              <ChatPanel
                messages={messages}
                isStreaming={isStreaming}
                onSend={sendMessage}
                onAddDish={async (dishId) => {
                  try {
                    const updated = await twiggyApi.addCartItem(token, dishId, 1);
                    setCart(updated);
                    pushNotification('Cart Updated', 'Added dish to your cart.', 'info');
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Could not add dish';
                    setBannerError(msg);
                    pushNotification('Safety Guardrail', msg, 'alert');
                  }
                }}
                onResetChat={createNewThread}
              />
            )}
          </div>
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
                pushNotification(
                  'Order Placed',
                  `${order.restaurant.name} · ₹${order.total_amount}`,
                  'order',
                );
                setMessages((prev) => [
                  ...prev,
                  {
                    role: 'assistant',
                    content: `Order placed at **${order.restaurant.name}** (₹${order.total_amount}, ETA ${order.eta_minutes} mins). Tracking live updates now.`,
                  },
                ]);
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Checkout failed';
                setBannerError(msg);
                pushNotification('Checkout Blocked', msg, 'alert');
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
