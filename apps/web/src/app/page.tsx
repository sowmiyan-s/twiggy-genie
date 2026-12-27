'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ShieldCheck } from 'lucide-react';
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
import { extractDishesFromTraces } from '@/lib/dishRecommendations';
import { formatOrderPreviewContext, formatRecentToolContext, stripInternalToolDump } from '@/lib/chatToolContext';
import { ExploreDrawer } from '@/components/ExploreDrawer';
import { ExploreChatPopup } from '@/components/ExploreChatPopup';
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
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [pendingCartAction, setPendingCartAction] = useState<{
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const orderThreadMapRef = useRef<Record<string, string>>({});
  const threadsRef = useRef<ChatThread[]>([]);
  const placingOrderRef = useRef(false);
  const [activeView, setActiveView] = useState<'chat' | 'explore' | 'orders'>('chat');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isOnboardingProfile, setIsOnboardingProfile] = useState(false);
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
    threadsRef.current = threads;
  }, [threads]);

  function showError(msg: string, retry?: () => void) {
    setBannerError(msg);
    setRetryAction(() => retry ?? null);
  }

  function clearError() {
    setBannerError('');
    setRetryAction(null);
  }

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_token');
    if (saved) setToken(saved);
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('view') === 'explore') {
        setActiveView('explore');
      }
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    localStorage.setItem('twiggy_token', token);
    clearError();

    twiggyApi
      .getProfile(token)
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('twiggy_token');
        setToken('');
      });

    const loadCart = () =>
      twiggyApi
        .getCart(token)
        .then(setCart)
        .catch((err) => {
          showError(err instanceof Error ? err.message : 'Unable to load cart', loadCart);
        });

    const loadOrders = () =>
      twiggyApi
        .getOrders(token)
        .then((d) => setOrders(d.orders))
        .catch((err) => {
          showError(err instanceof Error ? err.message : 'Unable to load orders', loadOrders);
        });

    loadCart();
    loadOrders();

    twiggyApi
      .listChats(token)
      .then(async (d) => {
        const emptyHead = d.threads.find((t) => (t.messages?.length ?? 0) === 0);
        if (emptyHead) {
          setThreads(d.threads);
          setActiveThreadId(emptyHead.id);
          setMessages([]);
        } else {
          const created = await twiggyApi.createChat(token, 'New Order Chat', []);
          setThreads([created, ...d.threads]);
          setActiveThreadId(created.id);
          setMessages([]);
        }
      })
      .catch(() => {});

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const prevStatuses = new Map<string, string>();
    let hasSeededStatuses = false;

    const pollOrders = async () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) {
        timer = setTimeout(pollOrders, 5000);
        return;
      }
      let hasActiveOrder = false;
      let shouldRefreshCart = false;
      try {
        const d = await twiggyApi.getOrders(token);
        if (cancelled) return;
        for (const o of d.orders) {
          const prevStatus = prevStatuses.get(o.id);
          if (hasSeededStatuses && !prevStatus) {
            shouldRefreshCart = true;
          }
          if (hasSeededStatuses && prevStatus && prevStatus !== o.status) {
            if (o.status === 'DELIVERED') shouldRefreshCart = true;
            const latestEvent = o.events?.[o.events.length - 1];
            const msgText =
              latestEvent?.message ?? `Order is now ${o.status.replace(/_/g, ' ').toLowerCase()}`;
            pushNotification(`Order ${o.status}`, msgText, 'order');
          }
          prevStatuses.set(o.id, o.status);
          if (!['DELIVERED', 'CANCELLED'].includes(o.status)) {
            hasActiveOrder = true;
          }
        }
        hasSeededStatuses = true;
        setOrders(d.orders);
        if (shouldRefreshCart) {
          void twiggyApi.getCart(token).then(setCart).catch(() => {});
        }
      } catch {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setBannerError('You appear to be offline. Live order updates paused.');
        }
      }
      if (!cancelled) {
        timer = setTimeout(pollOrders, hasActiveOrder ? 3000 : 15000);
      }
    };

    timer = setTimeout(pollOrders, 3000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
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
      showError('This chat could not be saved.', () => { void persistThread(threadId, nextMessages); });
    }
  }

  async function createNewThread() {
    if (!token) return;
    try {
    const created = await twiggyApi.createChat(token, `Order Chat ${threads.length + 1}`, []);
    setThreads((prev) => [created, ...prev]);
    setActiveThreadId(created.id);
    setMessages([]);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not create chat');
    }
  }

  async function deleteThread(id: string) {
    if (!token) return;
    try {
      await twiggyApi.deleteChat(token, id);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not delete chat');
      return;
    }
    const remaining = threads.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      try {
        const created = await twiggyApi.createChat(token, 'New Order Chat', []);
        setThreads([created]);
        setActiveThreadId(created.id);
        setMessages([]);
      } catch {
        setThreads([]);
        setActiveThreadId(null);
        setMessages([]);
      }
      return;
    }
    setThreads(remaining);
    if (activeThreadId === id && remaining[0]) {
      setActiveThreadId(remaining[0].id);
      setMessages(remaining[0].messages ?? []);
    }
  }

  async function confirmChatPreview(confirmationId: string, highValueConfirmed: boolean) {
    if (placingOrderRef.current) return;
    placingOrderRef.current = true;
    try {
      const order = await twiggyApi.placeOrder(
        token,
        confirmationId,
        highValueConfirmed,
      );
      if (activeThreadIdRef.current) {
        orderThreadMapRef.current[order.id] = activeThreadIdRef.current;
      }
      const orderWithEvent: OrderState = {
        ...order,
        events: order.events ?? [
          {
            status: 'PLACED',
            message: 'Order placed and sent to restaurant',
            created_at: order.created_at ?? new Date().toISOString(),
          },
        ],
      };
      setOrders((prev) => [orderWithEvent, ...prev]);
      setCart(null);
      void twiggyApi.getCart(token).then(setCart).catch(() => {});
      pushNotification(
        'Order Placed',
        `${order.restaurant.name} · ₹${order.total_amount}`,
        'order',
      );
      const confirmMsg: ChatMessage = {
        role: 'assistant',
        content: `Order placed at **${order.restaurant.name}** (₹${order.total_amount}). Live delivery tracking is active below.`,
        liveOrderId: order.id,
      };
      setMessages((prev) => {
        const updated = prev.map((m) =>
          m.role === 'assistant' &&
          m.toolCalls?.some((t) => t.name === 'preview_order' && !t.isError) &&
          !m.toolCalls.some((t) => t.name === 'place_order' && !t.isError)
            ? {
                ...m,
                toolCalls: [
                  ...m.toolCalls,
                  {
                    name: 'place_order',
                    args: {},
                    result: {
                      id: order.id,
                      status: order.status,
                      total_amount: order.total_amount,
                      payment_status: order.payment_status ?? 'PAID',
                    },
                    isError: false,
                    durationMs: 0,
                  },
                ],
              }
            : m,
        );
        const next = [...updated, confirmMsg];
        void persistThread(activeThreadIdRef.current, next);
        return next;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed';
      showError(msg);
      pushNotification('Checkout Blocked', msg, 'alert');
      throw err;
    }
    finally {
      placingOrderRef.current = false;
    }
  }

  async function reviewCartInChat() {
    if (isStreaming) return;
    try {
      const preview = await twiggyApi.previewOrder(token);
      const message: ChatMessage = {
        role: 'assistant',
        content: 'Review your cart before placing the order.',
        toolCalls: [{ name: 'preview_order', args: {}, result: preview, isError: false, durationMs: 0 }],
      };
      const next = [...messages, message];
      setMessages(next);
      await persistThread(activeThreadIdRef.current, next);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not review order');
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
          messages: nextMessages.map((m, index) => {
            const visible = m.role === 'assistant' ? extractDishesFromTraces(m.toolCalls ?? []) : [];
            const context = visible.length
              ? `\nVisible dish cards in order:\n${visible.map((d, i) => `${i + 1}. ${d.name} (dish ${d.id}), ${d.restaurantName}, ₹${d.price}${d.etaMinutes ? `, ${d.etaMinutes} min` : ''}`).join('\n')}`
              : '';
            const preview = m.toolCalls?.find((t) => t.name === 'preview_order' && !t.isError);
            const previewContext = preview ? `\n${formatOrderPreviewContext(preview.result)}` : '';
            const recentTools = index >= nextMessages.length - 3 ? (m.toolCalls ?? []).filter((t) =>
              ['order_insights', 'list_orders', 'track_order', 'view_cart', 'add_to_cart', 'update_cart_item',
                'place_order', 'admin_orders', 'admin_update_status', 'request_order_help'].includes(t.name),
            ) : [];
            const cleanHistory = m.role === 'assistant' ? stripInternalToolDump(m.content) : m.content;
            const toolContext = recentTools.length
              ? `\nRecent tool results:\n${formatRecentToolContext(recentTools)}\nUse these as facts and answer naturally. Do not repeat this context verbatim.`
              : '';
            return { role: m.role, content: cleanHistory + context + previewContext + toolContext };
          }),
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
            const last = finalMessages[finalMessages.length - 1];
            if (last?.role === 'assistant') {
              finalMessages = [...finalMessages.slice(0, -1), { ...last, content: last.content + payload.delta }];
              setMessages(finalMessages);
            }
          } else if (eventName === 'tool') {
            const tc = payload as ToolCallTrace;
            if (tc.isError) {
              pushNotification('Safety Guardrail', String((tc.result as { error?: string })?.error || 'Blocked'), 'alert');
            } else if (tc.name === 'place_order' && tc.result && typeof tc.result === 'object') {
              const placedId = (tc.result as { id?: string }).id;
              if (placedId && threadId) {
                orderThreadMapRef.current[placedId] = threadId;
              }
              setCart(null);
            }
            const last = finalMessages[finalMessages.length - 1];
            if (last?.role === 'assistant') {
              finalMessages = [...finalMessages.slice(0, -1), { ...last, toolCalls: [...(last.toolCalls ?? []), tc] }];
              setMessages(finalMessages);
            }
          } else if (eventName === 'done') {
            if (payload.cart) setCart(payload.cart);
            void twiggyApi.getProfile(token).then(setProfile).catch(() => {});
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

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status));

  async function handleAskAdmin(orderId: string, message: string) {
    try {
      await twiggyApi.requestOrderHelp(token, orderId, message);
      pushNotification('Support Sent', 'Your help request was sent to Admin.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send help request';
      showError(msg);
      throw err;
    }
  }

  async function handleCancelOrder(id: string) {
    try {
      await twiggyApi.cancelOrder(token, id);
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: 'CANCELLED' } : o)),
      );
      pushNotification('Order Cancelled', 'Your order has been cancelled.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not cancel order';
      showError(msg);
      pushNotification('Cancel Failed', msg, 'alert');
      throw err;
    }
  }

  async function handleReorder(restaurantId: string, restaurantName: string, items: CartState['items']) {
    try {
      const menu = await twiggyApi.getMenu(token, restaurantId);
      if (!menu.restaurant.is_open) {
        showError(`${restaurantName} is currently closed and cannot accept reorders.`);
        return;
      }
      const dishMap = new Map(menu.dishes.map((d) => [d.id, d]));
      const incompatible = items.filter((item) => {
        const dish = dishMap.get(item.dish_id);
        return !dish || dish.compatible_with_profile === false;
      });
      if (incompatible.length > 0) {
        showError(
          `Cannot reorder: ${incompatible.map((i) => i.name).join(', ')} no longer matches your diet or allergen profile.`,
        );
        return;
      }

      const executeReorder = async () => {
        try {
          await twiggyApi.clearCart(token);
          let latest = null;
          for (const item of items) {
            latest = await twiggyApi.addCartItem(token, item.dish_id, item.quantity);
          }
          if (latest) setCart(latest);
          pushNotification('Cart Updated', `Loaded items from ${restaurantName}.`, 'info');
        } catch (err) {
          showError(err instanceof Error ? err.message : 'Could not reorder items');
        }
      };

      if (cart?.restaurant && cart.items.length > 0) {
        setPendingCartAction({
          message: `Replace ${cart.items.map((i) => i.quantity + ' x ' + i.name).join(', ')} from ${cart.restaurant.name} with your previous order from ${restaurantName}?`,
          onConfirm: executeReorder,
        });
        return;
      }
      await executeReorder();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not reorder items');
    }
  }

  async function handleAddDishFromChat(
    dishId: string,
    restaurantId: string,
    restaurantName: string,
    quantity: number,
  ) {
    const doAdd = async () => {
      try {
        const updated = await twiggyApi.addCartItem(token, dishId, quantity);
        setCart(updated);
        pushNotification('Cart Updated', 'Added dish to your cart.', 'info');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not add dish';
        showError(msg);
        pushNotification('Safety Guardrail', msg, 'alert');
      }
    };
    if (
      cart?.restaurant &&
      cart.items.length > 0 &&
      restaurantId &&
      cart.restaurant.id !== restaurantId
    ) {
      setPendingCartAction({
        message: `Remove ${cart.items.map((i) => i.quantity + ' x ' + i.name).join(', ')} from ${cart.restaurant.name} and add ${restaurantName}?`,
        onConfirm: doAdd,
      });
      return;
    }
    await doAdd();
  }

  async function handleUpdateCartQty(id: string, qty: number) {
    try {
      const updated = await twiggyApi.updateCartItem(token, id, qty);
      setCart(updated);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not update quantity');
    }
  }

  if (!token) {
    return (
      <AuthScreen
        onAuthenticated={(newToken, options) => {
          setToken(newToken);
          if (options?.isNewAccount) {
            setIsOnboardingProfile(true);
            setShowProfileModal(true);
          }
        }}
      />
    );
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#F6F7F8] text-[#18181B]">
      <Header
        profile={profile}
        activeView={activeView}
        activeOrdersCount={activeOrders.length}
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
          className="shrink-0 bg-red-50 border-b border-red-200 px-3 sm:px-4 py-2 text-xs text-red-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span className="flex items-start gap-2 min-w-0 break-words">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {bannerError}
          </span>
          <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
            {retryAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = retryAction;
                  clearError();
                  fn();
                }}
                className="font-semibold underline cursor-pointer"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={clearError}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {pendingCartAction && (
        <div
          role="alert"
          className="shrink-0 bg-amber-50 border-b border-amber-200 px-3 sm:px-4 py-2.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span className="min-w-0 break-words">{pendingCartAction.message}</span>
          <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setPendingCartAction(null)}
              className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 font-medium cursor-pointer"
            >
              Keep Current Cart
            </button>
            <button
              type="button"
              onClick={async () => {
                const action = pendingCartAction.onConfirm;
                setPendingCartAction(null);
                await action();
              }}
              className="px-2.5 py-1 rounded-lg bg-[#FF2E43] text-white font-semibold cursor-pointer"
            >
              Replace Cart
            </button>
          </div>
        </div>
      )}

      {/* Mobile Navigation Bar (customer-only tabs) */}
      <div className={`lg:hidden shrink-0 grid border-b border-zinc-200 bg-white text-xs ${profile?.role === 'ADMIN' ? 'grid-cols-5' : 'grid-cols-4'}`}>
        <button
          type="button"
          onClick={() => {
            setActiveView('chat');
            setMobileTab('main');
          }}
          className={`min-h-11 py-3 font-semibold ${mobileTab === 'main' && activeView === 'chat' ? 'text-[#FF2E43] border-b-2 border-[#FF2E43]' : 'text-zinc-500'}`}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveView('explore');
            setMobileTab('main');
          }}
          className={`min-h-11 py-3 font-semibold ${mobileTab === 'main' && activeView === 'explore' ? 'text-[#FF2E43] border-b-2 border-[#FF2E43]' : 'text-zinc-500'}`}
        >
          Explore
        </button>
        <Link
          href="/orders"
          className="min-h-11 py-3 font-semibold text-center text-zinc-500 hover:text-[#FF2E43]"
        >
          Orders {activeOrders.length > 0 ? `(${activeOrders.length})` : ''}
        </Link>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`min-h-11 py-3 font-semibold ${mobileTab === 'cart' ? 'text-[#FF2E43] border-b-2 border-[#FF2E43]' : 'text-zinc-500'}`}
        >
          Cart ({cart?.items.length ?? 0})
        </button>
      </div>

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 flex overflow-hidden">
        <div
          className={`flex-1 min-w-0 border-r border-zinc-200 min-h-0 h-full overflow-hidden flex ${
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
                userId={profile?.id}
                city={profile?.city}
                diet={profile?.diet}
                cart={cart}
                onCartUpdated={setCart}
                onUpdateQty={async (id, qty) => {
                  try {
                    const updated = await twiggyApi.updateCartItem(token, id, qty);
                    setCart(updated);
                  } catch (err) {
                    showError(err instanceof Error ? err.message : 'Could not update quantity');
                  }
                }}
              />
            ) : (
              <ChatPanel
                token={token}
                messages={messages}
                address={profile?.address}
                isStreaming={isStreaming}
                cart={cart}
                orders={orders}
                threads={threads}
                activeThreadId={activeThreadId}
                onSelectThread={(t) => {
                  setActiveThreadId(t.id);
                  setMessages(t.messages ?? []);
                }}
                onDeleteThread={deleteThread}
                onSend={sendMessage}
                onAddDish={handleAddDishFromChat}
                onUpdateQty={handleUpdateCartQty}
                onConfirmPreviewOrder={confirmChatPreview}
                onAskAdmin={handleAskAdmin}
                onCancelOrder={handleCancelOrder}
                onReviewCart={reviewCartInChat}
                onExplore={() => { setActiveView('explore'); setMobileTab('main'); }}
                onReorder={handleReorder}
                onResetChat={createNewThread}
              />
            )}
          </div>
        </div>

        <aside
          aria-label="Cart and dietary preferences"
          className={`w-full lg:w-84 xl:w-96 shrink-0 p-4 sm:p-5 space-y-3 overflow-y-auto min-h-0 h-full bg-[#F8F7F4] ${
            mobileTab === 'cart' ? 'block' : 'hidden lg:block'
          }`}
        >
          {profile && (
            <div className="rounded-xl border border-zinc-200/80 bg-white px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-zinc-600">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="font-semibold capitalize text-emerald-700">{profile.diet}</span>
                {profile.allergens.length > 0 && (
                  <span className="text-red-700 truncate">· No {profile.allergens.join(', ')}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="text-[#FF2E43] font-semibold hover:underline cursor-pointer shrink-0"
              >
                Preferences
              </button>
            </div>
          )}

          <CartPanel
            cart={cart}
            address={profile?.address}
            onReview={() => twiggyApi.previewOrder(token)}
            onUpdateQty={async (id, qty) => {
              try {
                const updated = await twiggyApi.updateCartItem(token, id, qty);
                setCart(updated);
              } catch (err) {
                showError(err instanceof Error ? err.message : 'Could not update cart');
              }
            }}
            onClear={async () => {
              try {
                const updated = await twiggyApi.clearCart(token);
                setCart(updated);
              } catch (err) {
                showError(err instanceof Error ? err.message : 'Could not clear cart');
              }
            }}
            onPreviewViaGenie={() => {
              setActiveView('chat');
              setMobileTab('main');
              void reviewCartInChat();
            }}
            onDirectCheckout={async (confirmationId, highValueConfirmed, payment) => {
              try {
                const order = await twiggyApi.placeOrder(
                  token,
                  confirmationId,
                  highValueConfirmed,
                  payment,
                );
                if (activeThreadIdRef.current) {
                  orderThreadMapRef.current[order.id] = activeThreadIdRef.current;
                }
                const orderWithEvent: OrderState = {
                  ...order,
                  events: order.events ?? [
                    {
                      status: 'PLACED',
                      message: 'Order placed and sent to restaurant',
                      created_at: order.created_at ?? new Date().toISOString(),
                    },
                  ],
                };
                setOrders((prev) => [orderWithEvent, ...prev]);
                setCart(null);
                void twiggyApi.getCart(token).then(setCart).catch(() => {});
                pushNotification(
                  'Order Placed',
                  `${order.restaurant.name} · ₹${order.total_amount}`,
                  'order',
                );
                const confirmMsg: ChatMessage = {
                  role: 'assistant',
                  content: `Order placed at **${order.restaurant.name}** (₹${order.total_amount}). Live delivery tracking is active below.`,
                  liveOrderId: order.id,
                };
                setMessages((prev) => {
                  const updated = prev.map((m) =>
                    m.role === 'assistant' &&
                    m.toolCalls?.some((t) => t.name === 'preview_order' && !t.isError) &&
                    !m.toolCalls.some((t) => t.name === 'place_order' && !t.isError)
                      ? {
                          ...m,
                          toolCalls: [
                            ...m.toolCalls,
                            {
                              name: 'place_order',
                              args: {},
                              result: {
                                id: order.id,
                                status: order.status,
                                total_amount: order.total_amount,
                                payment_status: order.payment_status ?? 'PAID',
                              },
                              isError: false,
                              durationMs: 0,
                            },
                          ],
                        }
                      : m,
                  );
                  const next = [...updated, confirmMsg];
                  void persistThread(activeThreadIdRef.current, next);
                  return next;
                });
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Checkout failed';
                showError(msg);
                pushNotification('Checkout Blocked', msg, 'alert');
                throw err;
              }
            }}
          />
        </aside>
      </main>

      {mobileTab === 'main' && !!cart?.items.length && (
        <div className="lg:hidden shrink-0 border-t border-zinc-200 bg-white px-4 py-2">
          <button type="button" onClick={() => setMobileTab('cart')} className="w-full rounded-xl bg-[#FF2E43] text-white py-3 font-semibold text-sm">
            View cart · ₹{cart.total}
          </button>
        </div>
      )}

      {activeView === 'explore' && mobileTab === 'main' && (
        <ExploreChatPopup
          token={token}
          messages={messages}
          address={profile?.address}
          isStreaming={isStreaming}
          cart={cart}
          orders={orders}
          threads={threads}
          activeThreadId={activeThreadId}
          onSelectThread={(t) => {
            setActiveThreadId(t.id);
            setMessages(t.messages ?? []);
          }}
          onDeleteThread={deleteThread}
          onSend={sendMessage}
          onAddDish={handleAddDishFromChat}
          onUpdateQty={handleUpdateCartQty}
          onConfirmPreviewOrder={confirmChatPreview}
          onAskAdmin={handleAskAdmin}
          onCancelOrder={handleCancelOrder}
          onReviewCart={reviewCartInChat}
          onReorder={handleReorder}
          onResetChat={createNewThread}
          onExpandToFullChat={() => {
            setActiveView('chat');
            setMobileTab('main');
          }}
        />
      )}

      <ProfileModal
        open={showProfileModal}
        isOnboarding={isOnboardingProfile}
        token={token}
        profile={profile}
        onClose={() => {
          setShowProfileModal(false);
          setIsOnboardingProfile(false);
        }}
        onUpdated={(updated) => {
          setProfile(updated);
          setIsOnboardingProfile(false);
          if (cart && cart.items.length > 0) {
            pushNotification(
              'Profile Updated',
              'Note: existing items in your cart will be re-checked against your updated diet/allergens at checkout.',
              'info',
            );
          }
        }}
      />
      <McpConnectModal
        open={showMcpModal}
        token={token}
        onClose={() => setShowMcpModal(false)}
      />
    </div>
  );
}
