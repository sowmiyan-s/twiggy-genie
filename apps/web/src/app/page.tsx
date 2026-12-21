'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  ShoppingBag,
  Sparkles,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Clock,
  LogOut,
  Trash2,
  Plus,
  Minus,
  Truck,
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg';
  allergens: string[];
  defaultBudget: number;
}

interface ToolCallTrace {
  name: string;
  args: Record<string, unknown>;
  result: unknown;
  isError: boolean;
  durationMs: number;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCallTrace[];
}

interface CartItem {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface CartState {
  restaurant: { id: string; name: string; city: string; is_open: boolean } | null;
  items: CartItem[];
  subtotal: number;
  total: number;
  eta_minutes: number;
  requires_high_value_confirmation: boolean;
}

interface OrderState {
  id: string;
  status: string;
  restaurant: { id: string; name: string };
  total_amount: number;
  eta_minutes: number;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;

export default function GeniePage() {
  const [token, setToken] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Auth form state
  const [authMode, setAuthMode] = useState<'quick' | 'login' | 'signup'>('quick');
  const [city, setCity] = useState('Bengaluru');
  const [diet, setDiet] = useState<(typeof DIETS)[number]>('veg');
  const [allergensText, setAllergensText] = useState('peanut');
  const [budget, setBudget] = useState(500);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authError, setAuthError] = useState('');

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  // Cart & Orders
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderState[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_token');
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!token) return;
    localStorage.setItem('twiggy_token', token);

    const headers = { Authorization: `Bearer ${token}` };
    fetch(`${API_URL}/api/profile`, { headers })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('twiggy_token');
        setToken('');
      });

    fetch(`${API_URL}/api/cart`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCart(d));

    fetch(`${API_URL}/api/orders`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.orders && setOrders(d.orders));

    // G3: SSE Live Order Tracking
    const es = new EventSource(`${API_URL}/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.onmessage = (ev) => {
      try {
        const update = JSON.parse(ev.data) as { orderId: string; status: string; message: string };
        setOrders((prev) =>
          prev.map((o) => (o.id === update.orderId ? { ...o, status: update.status } : o)),
        );
        // Refresh full orders list in case a new order was just placed
        fetch(`${API_URL}/api/orders`, { headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d?.orders && setOrders(d.orders));
      } catch {
        // ignore heartbeat
      }
    };

    return () => es.close();
  }, [token]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const allergens = allergensText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    try {
      if (authMode === 'quick') {
        const res = await fetch(`${API_URL}/api/eval/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ city, diet, allergens, budget: Number(budget) }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create session');
        setToken(data.token);
      } else if (authMode === 'signup') {
        const res = await fetch(`${API_URL}/api/auth/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            name: name || 'Twiggy User',
            city,
            diet,
            allergens,
            defaultBudget: Number(budget),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Signup failed');
        setToken(data.token);
      } else {
        const res = await fetch(`${API_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Login failed');
        setToken(data.token);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication error');
    }
  }

  async function sendMessage(textOverride?: string) {
    const content = (textOverride ?? input).trim();
    if (!content || isStreaming) return;
    if (!textOverride) setInput('');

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
          const lines = chunk.split('\n');
          let eventName = 'message';
          let dataStr = '';
          for (const line of lines) {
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
            fetch(`${API_URL}/api/orders`, {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => d?.orders && setOrders(d.orders));
          } else if (eventName === 'error') {
            throw new Error(payload.error);
          }
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Something went wrong';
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

  async function updateQty(dishId: string, qty: number) {
    const res = await fetch(`${API_URL}/api/cart/items/${dishId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ quantity: qty }),
    });
    if (res.ok) setCart(await res.json());
  }

  async function clearCart() {
    const res = await fetch(`${API_URL}/api/cart`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setCart(await res.json());
  }

  async function cancelOrder(orderId: string) {
    const res = await fetch(`${API_URL}/api/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'CANCELLED' } : o)));
    }
  }

  if (!token) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-6 h-6 text-amber-400" />
            <h1 className="text-xl font-bold">Twiggy Genie</h1>
          </div>
          <p className="text-sm text-slate-400 mb-5">
            AI food ordering over MCP across 6 Indian cities with strict dietary & allergen guardrails.
          </p>

          <div className="flex gap-2 mb-4 text-xs">
            {(['quick', 'login', 'signup'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAuthMode(mode)}
                className={`flex-1 py-2 rounded-lg font-medium capitalize border ${
                  authMode === mode
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {mode === 'quick' ? 'Quick Profile' : mode}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuth} className="space-y-3 text-sm">
            {authMode !== 'quick' && (
              <>
                {authMode === 'signup' && (
                  <input
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                )}
                <input
                  type="email"
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <input
                  type="password"
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </>
            )}

            {authMode !== 'login' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-400">City</label>
                    <select
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 mt-1"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">Diet</label>
                    <select
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 mt-1"
                      value={diet}
                      onChange={(e) => setDiet(e.target.value as (typeof DIETS)[number])}
                    >
                      {DIETS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-400">Allergens (comma-sep)</label>
                    <input
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 mt-1"
                      value={allergensText}
                      onChange={(e) => setAllergensText(e.target.value)}
                      placeholder="peanut, shellfish"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">Budget (₹)</label>
                    <input
                      type="number"
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 mt-1"
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                    />
                  </div>
                </div>
              </>
            )}

            {authError && <p className="text-red-400 text-xs">{authError}</p>}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition"
            >
              {authMode === 'quick' ? 'Start Ordering with Genie' : authMode === 'login' ? 'Log In' : 'Sign Up'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 px-6 py-3 flex items-center justify-between bg-slate-900/70">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span className="font-bold text-lg">Twiggy Genie</span>
          {profile && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {profile.city} · {profile.diet}
              {profile.allergens.length > 0 ? ` · no ${profile.allergens.join(', ')}` : ''} · ₹
              {profile.defaultBudget}
            </span>
          )}
        </div>
        <button
          onClick={() => {
            localStorage.removeItem('twiggy_token');
            setToken('');
            setProfile(null);
            setMessages([]);
          }}
          className="text-xs flex items-center gap-1.5 text-slate-400 hover:text-slate-200"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 overflow-hidden">
        {/* Chat Column */}
        <section className="lg:col-span-2 flex flex-col border-r border-slate-800 h-[calc(100vh-57px)]">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 && (
              <div className="max-w-xl mx-auto mt-10 text-center space-y-4">
                <h2 className="text-2xl font-semibold">What are you craving today?</h2>
                <p className="text-sm text-slate-400">
                  Genie searches Twiggy restaurants, respects your diet & allergens in code, and
                  always previews before ordering.
                </p>
                <div className="flex flex-wrap gap-2 justify-center pt-2">
                  {[
                    "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian",
                    'Get me a light lunch',
                    'Show top rated restaurants near me',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className="text-xs text-left px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/50 transition"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mb-2 space-y-1.5 max-w-2xl w-full">
                    {m.toolCalls.map((tc, tIdx) => (
                      <details
                        key={tIdx}
                        className={`rounded-lg border px-3 py-1.5 text-xs ${
                          tc.isError
                            ? 'bg-red-950/30 border-red-800/60 text-red-200'
                            : 'bg-slate-900/90 border-slate-800 text-slate-300'
                        }`}
                      >
                        <summary className="cursor-pointer flex items-center gap-2 font-mono">
                          <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="font-semibold">{tc.name}</span>
                          <span className="text-slate-500">({tc.durationMs}ms)</span>
                          {tc.isError ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-red-400 ml-auto" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 ml-auto" />
                          )}
                        </summary>
                        <pre className="mt-2 overflow-x-auto text-[11px] text-slate-400">
                          {JSON.stringify({ args: tc.args, result: tc.result }, null, 2)}
                        </pre>
                      </details>
                    ))}
                  </div>
                )}

                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-amber-500 text-slate-950 font-medium'
                      : 'bg-slate-900 border border-slate-800 text-slate-100'
                  }`}
                >
                  {m.content || (isStreaming && idx === messages.length - 1 ? 'Thinking…' : '')}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-slate-800 bg-slate-900/60 flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Genie to find food, edit cart, or confirm an order..."
              className="flex-1 rounded-xl bg-slate-800 border border-slate-700 px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={isStreaming}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold flex items-center gap-1.5 text-sm"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </section>

        {/* Live Cart & Live Order Tracker Column */}
        <aside className="p-5 space-y-6 overflow-y-auto h-[calc(100vh-57px)] bg-slate-900/30">
          {/* Live Cart */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2 text-sm">
                <ShoppingBag className="w-4 h-4 text-amber-400" /> Live Cart
              </h3>
              {cart && cart.items.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-xs text-slate-400 hover:text-red-400 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </button>
              )}
            </div>

            {!cart || cart.items.length === 0 ? (
              <p className="text-xs text-slate-500">Your cart is empty.</p>
            ) : (
              <>
                <div className="text-xs text-slate-400 flex items-center justify-between">
                  <span className="font-medium text-slate-200">{cart.restaurant?.name}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {cart.eta_minutes} mins
                  </span>
                </div>
                <div className="space-y-2 border-t border-slate-800 pt-2">
                  {cart.items.map((item) => (
                    <div key={item.dish_id} className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-slate-200">{item.name}</p>
                        <p className="text-slate-500">₹{item.unit_price} each</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQty(item.dish_id, item.quantity - 1)}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          onClick={() => updateQty(item.dish_id, item.quantity + 1)}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="w-12 text-right font-semibold">₹{item.line_total}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {cart.requires_high_value_confirmation && (
                  <div className="text-xs p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">
                    High-value order (&gt; ₹2,000): explicit re-confirmation required.
                  </div>
                )}
                <div className="border-t border-slate-800 pt-2 flex justify-between text-sm font-bold">
                  <span>Total</span>
                  <span>₹{cart.total}</span>
                </div>
              </>
            )}
          </div>

          {/* Live Order Tracker (G3) */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
            <h3 className="font-semibold flex items-center gap-2 text-sm">
              <Truck className="w-4 h-4 text-emerald-400" /> Live Orders
            </h3>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500">No orders placed yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.slice(0, 5).map((o) => (
                  <div
                    key={o.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200">{o.restaurant.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono text-[10px]">
                        {o.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>₹{o.total_amount} · ETA {o.eta_minutes}m</span>
                      {!['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(o.status) && (
                        <button
                          onClick={() => cancelOrder(o.id)}
                          className="text-red-400 hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
