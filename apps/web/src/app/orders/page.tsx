'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { twiggyApi } from '@/lib/api';
import type {
  AppNotification,
  CartItem,
  CartState,
  OrderState,
  UserProfile,
} from '@/types/twiggy';
import { AuthScreen } from '@/components/AuthScreen';
import { Header } from '@/components/Header';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { OrdersView } from '@/components/OrdersView';
import { ProfileModal } from '@/components/ProfileModal';
import { McpConnectModal } from '@/components/McpConnectModal';

export default function OrdersPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderState[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [cart, setCart] = useState<CartState | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [bannerError, setBannerError] = useState('');
  const [pendingCartAction, setPendingCartAction] = useState<{
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);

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
    const saved = localStorage.getItem('twiggy_token');
    if (saved) setToken(saved);
    setAuthReady(true);
  }, []);

  async function loadOrders(activeToken: string) {
    setOrdersLoading(true);
    setBannerError('');
    try {
      const d = await twiggyApi.getOrders(activeToken);
      setOrders(d.orders);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to load orders');
    } finally {
      setOrdersLoading(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    localStorage.setItem('twiggy_token', token);

    twiggyApi
      .getProfile(token)
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('twiggy_token');
        setToken('');
      });

    twiggyApi.getCart(token).then(setCart).catch(() => {});
    void loadOrders(token);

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
        setBannerError('');
        setOrders(d.orders);
        if (shouldRefreshCart) {
          void twiggyApi.getCart(token).then(setCart).catch(() => {});
        }
      } catch {
        // keep polling quietly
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

  async function handleCancelOrder(id: string) {
    try {
      await twiggyApi.cancelOrder(token, id);
      const cancelledEvent = {
        status: 'CANCELLED',
        message: 'Order cancelled by customer.',
        created_at: new Date().toISOString(),
      };
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id
            ? { ...o, status: 'CANCELLED', events: [...(o.events ?? []), cancelledEvent] }
            : o,
        ),
      );
      pushNotification('Order Cancelled', 'Your order has been cancelled.', 'info');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not cancel order');
    }
  }

  async function handleReorder(restaurantId: string, restaurantName: string, items: CartItem[]) {
    try {
      const menu = await twiggyApi.getMenu(token, restaurantId);
      if (!menu.restaurant.is_open) {
        setBannerError(`${restaurantName} is currently closed and cannot accept reorders.`);
        return;
      }
      const dishMap = new Map(menu.dishes.map((d) => [d.id, d]));
      const incompatible = items.filter((item) => {
        const dish = dishMap.get(item.dish_id);
        return !dish || dish.compatible_with_profile === false;
      });
      if (incompatible.length > 0) {
        setBannerError(
          `Cannot reorder: ${incompatible.map((i) => i.name).join(', ')} no longer matches your diet or allergen profile.`,
        );
        return;
      }

      const executeReorder = async () => {
        await twiggyApi.clearCart(token);
        let latest = null;
        for (const item of items) {
          latest = await twiggyApi.addCartItem(token, item.dish_id, item.quantity);
        }
        if (latest) setCart(latest);
        pushNotification('Cart Updated', `Loaded items from ${restaurantName}.`, 'info');
        router.push('/');
      };

      if (cart?.restaurant && cart.items.length > 0 && cart.restaurant.id !== restaurantId) {
        setPendingCartAction({
          message: `Your cart has items from ${cart.restaurant.name}. Replace cart with your previous order from ${restaurantName}?`,
          onConfirm: executeReorder,
        });
        return;
      }
      await executeReorder();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not reorder items');
    }
  }

  async function handleAskAdmin(orderId: string, message: string) {
    try {
      const receipt = await twiggyApi.requestOrderHelp(token, orderId, message);
      setOrders((prev) => prev.map((order) => order.id === orderId ? {
        ...order,
        events: [...(order.events ?? []), { status: order.status, message: receipt.message, created_at: receipt.created_at }],
      } : order));
      pushNotification('Support Sent', 'Your help request was sent to Admin.', 'info');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not send help request');
      throw err;
    }
  }

  if (!authReady) {
    return (
      <div className="h-dvh overflow-hidden flex flex-col bg-[var(--bg-app,#F8F7F4)] text-[#18181B]">
        <div className="h-14 sm:h-16 border-b border-zinc-200/80 bg-white/80 shrink-0" />
        <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-8 space-y-4">
          <div className="h-8 w-44 rounded-xl skeleton-shimmer" />
          <div className="h-24 w-full rounded-2xl sm:rounded-3xl skeleton-shimmer" />
          <div className="h-24 w-full rounded-2xl sm:rounded-3xl skeleton-shimmer" />
        </main>
      </div>
    );
  }

  if (!token) {
    return <AuthScreen onAuthenticated={setToken} />;
  }

  const activeOrdersCount = orders.filter(
    (o) => !['DELIVERED', 'CANCELLED'].includes(o.status),
  ).length;

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[var(--bg-app,#F8F7F4)] text-[#18181B]">
      <Header
        profile={profile}
        activeView="orders"
        activeOrdersCount={activeOrdersCount}
        onChangeView={(view) => {
          if (view === 'chat') router.push('/');
          else if (view === 'explore') router.push('/?view=explore');
        }}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenMcp={() => setShowMcpModal(true)}
        onSignOut={() => {
          localStorage.removeItem('twiggy_token');
          setToken('');
          setProfile(null);
          router.push('/');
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
          <button
            type="button"
            onClick={() => setBannerError('')}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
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

      <main className="flex-1 min-h-0 overflow-hidden max-w-5xl w-full mx-auto">
        <OrdersView
          token={token}
          orders={orders}
          loading={ordersLoading}
          error={bannerError}
          onRetry={() => void loadOrders(token)}
          onCancel={handleCancelOrder}
          onReorder={handleReorder}
          onAskGenie={(orderId, restaurantName) => {
            sessionStorage.setItem(
              'twiggy_pending_prompt',
              `Check status and help with order ${orderId} from ${restaurantName}.`,
            );
            router.push('/');
          }}
          onAskAdmin={handleAskAdmin}
        />
      </main>

      <MobileBottomNav
        activeTab="orders"
        cartCount={cart?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0}
        activeOrdersCount={activeOrdersCount}
        onSelectChat={() => router.push('/')}
        onSelectExplore={() => router.push('/?view=explore')}
        onSelectCart={() => router.push('/?tab=cart')}
      />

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
