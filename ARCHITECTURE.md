# Twiggy Genie — Architecture & System Design

Twiggy Genie is a full-stack TypeScript monorepo combining a **Commerce REST API**, a **Remote Streamable HTTP MCP Server**, a **Streaming AI Agent (Genie)**, and a **Next.js 15 Web Application**, backed by Prisma ORM and a 120-restaurant / 3,000-dish dataset across 6 Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune).

---

## 1. High-Level System Architecture

```text
┌─────────────────────────────────────┐       ┌──────────────────────────────────────────┐
│  Next.js 15 Web App (apps/web)      │       │  Express API & MCP Server (apps/server)  │
│  • /       Genie Chat & Explore     │ HTTP  │  • /api/*       Commerce, Auth & Admin   │
│  • /orders Live Order Tracking      │◄─────►│  • /api/chat*   Genie LLM (SSE / JSON)   │
│  • /admin  Dispatch & Support Queue │  SSE  │  • /mcp         Streamable HTTP MCP      │
│  • Live Cart & Profile Modals       │       │  • /oauth/*     OAuth 2.1 + PKCE         │
└─────────────────────────────────────┘       │  • /api/orders/stream (SSE)              │
                                              └────────────────────┬─────────────────────┘
                                                                   │ Prisma ORM
┌─────────────────────────────────────┐                            ▼
│  External MCP Clients               │       ┌──────────────────────────────────────────┐
│  • ChatGPT / Claude Desktop         │ /mcp  │  Database                                │
│  • Cursor / Windsurf                │──────►│  • PostgreSQL (Production / Supabase)    │
│  • Zapier / Make / MCP Inspector    │       │  • SQLite (Local Eval & Test Harness)    │
└─────────────────────────────────────┘       └──────────────────────────────────────────┘
```

In production on **Vercel**, `vercel.json` serves the Next.js frontend from `apps/web/.next` and rewrites `/api/*`, `/mcp`, `/mcp/*`, `/.well-known/*`, and `/oauth/*` to the Express serverless wrapper in [api/index.ts](api/index.ts).

---

## 2. Monorepo & Module Layout

| Workspace / Path | Responsibility |
|---|---|
| `packages/shared` | Pure, zero-DB domain logic: Zod schemas (`DietSchema`, `VegTypeSchema`, `OrderStatusSchema`, `EvalTokenRequestSchema`), city coordinates (`CITY_COORDINATES`), Haversine ETA calculation, diet & allergen guardrails, high-value threshold (`₹2,000`), prompt-injection sanitizer, and dish/restaurant image URLs. |
| `apps/server/src/app.ts` | Express app factory (`createApp()`), CORS, rate limiting (`/api/auth`, `/api/eval/token`, `/api/chat`), REST routes, SSE streams, and centralized error handler. |
| `apps/server/src/services/` | Core business logic: `auth.ts`, `commerce.ts`, `memory.ts`, `orderInsights.ts`, `simulator.ts`. |
| `apps/server/src/agent/` | Genie AI orchestrator (`genie.ts`), budget validation (`orderFlow.ts`), and confirmation validation (`orderConfirmation.ts`). |
| `apps/server/src/mcp/` | MCP server (`server.ts`), Zod output schemas (`schemas.ts`), and OAuth 2.1 / PKCE (`oauth.ts`). |
| `apps/web/src/` | Next.js App Router pages (`/`, `/orders`, `/admin`), UI components, API client (`lib/api.ts`), and recommendation helpers. |
| `evals/run-evals.ts` | Automated LLM evaluation runner checking diet, allergen, budget, confirmation, and clarification expectations against `data/twiggy_genie_v1/intents.json`. |

---

## 3. Data Model (`apps/server/prisma/schema.prisma`)

The Prisma schema defines **12 models**:

| Domain | Models | Key Fields & Relationships |
|---|---|---|
| **Identity & Auth** | `User`, `Token` | `User` stores `email`, `passwordHash`, `city`, `address`, `lat`, `lng`, `diet`, `allergens` (JSON), `defaultBudget`, `role` (`USER` \| `ADMIN`). `Token` stores opaque `twg_` bearer tokens with `expiresAt`. |
| **Catalogue** | `Restaurant`, `Dish` | 120 `Restaurant` rows (`R001`–`R120`) with `city`, `cuisine`, `description`, `lat`, `lng`, `rating`, `openHours`, `isOpen`, `priceBand`. 3,000 `Dish` rows (`D0001`–`D3000`) with `vegType`, `jainFriendly`, `spiceLevel`, `allergens`, `price`, `prepMinutes`, `rating`. |
| **Cart & Checkout** | `Cart`, `CartItem`, `OrderConfirmation` | Single-restaurant `Cart` per user (`userId` unique) with unique `(cartId, dishId)` items. `OrderConfirmation` stores short-lived, single-use (`usedAt`) tokens tied to `cartHash`, `totalAmount`, `requiresHighValueConfirm`, and `expiresAt`. |
| **Orders & Support** | `Order`, `OrderEvent`, `SupportTicket` | `Order` snapshots `itemsJson`, `totalAmount`, `status`, `etaMinutes`, `manualOverride`, `source`, `paymentMethod`, `paymentStatus`, `transactionId`. `OrderEvent` logs stage transitions; `SupportTicket` tracks customer help requests. |
| **Personalization** | `ChatThread`, `FavoriteDish` | `ChatThread` persists Genie conversation history (`messagesJson`) per user. `FavoriteDish` is a composite `(userId, dishId)` bookmark table. |

---

## 4. Authentication, OAuth 2.1 & Per-User Isolation

### Token Extraction (`apps/server/src/services/auth.ts`)
Every authenticated request resolves `req.user` from a `twg_` token stored in `Token`. `requireAuth` accepts tokens from:
1. `Authorization: Bearer <token>`
2. `Authorization: Basic <base64>` (username or password field)
3. `x-api-key: <token>` or `x-mcp-token: <token>` headers
4. Query parameter `?token=<token>`
5. Path parameter `/mcp/:token`

### MCP OAuth 2.1 + PKCE (`apps/server/src/mcp/oauth.ts`)
For external MCP clients that require OAuth discovery (such as ChatGPT):
- **Discovery Metadata**: `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp`, `/.well-known/oauth-authorization-server`, `/.well-known/openid-configuration`
- **Dynamic Client Registration**: `POST /oauth/register`
- **Authorization & Token Exchange**: `GET/POST /oauth/authorize` (email/password login or signup UI) and `POST /oauth/token` (HMAC-signed authorization codes with PKCE `S256` verification, issuing `twg_` access tokens).

### Isolation & RBAC
- All cart, order, favorite, chat thread, and MCP operations are strictly scoped to `req.user.id`.
- Admin endpoints (`/api/admin/*`) enforce `requireAdmin` (`403 Forbidden` when `role !== 'ADMIN'`).

---

## 5. Code-Level Safety Guardrails

All safety and policy checks are enforced deterministically in TypeScript (`packages/shared/src/index.ts` and `apps/server/src/services/commerce.ts`), never relying solely on LLM prompts:

| Guardrail | Implementation | Enforcement Point |
|---|---|---|
| **Diet Enforcement** | `isDishAllowedForDiet()` (`veg`, `jain`, `eggetarian`, `nonveg`) | Search, Menu, `addToCart`, `placeOrder` |
| **Allergen Blocking** | `hasAllergenConflict()` normalizes aliases (`peanuts`/`groundnut`→`peanut`, `milk`/`butter`/`cheese`→`dairy`, `soya`→`soy`, `wheat`→`gluten`, `prawns`/`shrimp`→`shellfish`) | Search, Menu, `addToCart`, `placeOrder` |
| **Closed Kitchen Check** | Rejects restaurants with `isOpen === false` | `addToCart`, `placeOrder` |
| **Two-Step Checkout** | `previewOrder()` generates `cartHash` + expiring `confirmation_id`; `placeOrder()` verifies unused, unexpired, matching `cartHash` | `previewOrder`, `placeOrder` |
| **High-Value Gate** | `requiresHighValueConfirmation()` triggers when `totalAmount > ₹2,000`; requires `high_value_confirmed: true` | `previewOrder`, `placeOrder` |
| **Budget Guard** | `requestedBudget()`, `checkAddBudget()`, `checkUpdateBudget()` | Genie agent (`orderFlow.ts`) |
| **Prompt-Injection Defense** | `sanitizeUntrustedText()` redacts instruction overrides, role tags, and tool-name spoofing | Restaurant descriptions |

---

## 6. Remote MCP Server (`apps/server/src/mcp/server.ts`)

The MCP server runs over **Stateless Streamable HTTP** (`StreamableHTTPServerTransport` with `enableJsonResponse: true`) at `/mcp` and `/mcp/:token`.

### Registered Tools (13)

| Tool | Purpose | Hints |
|---|---|---|
| `search_restaurants` | Search restaurants & safe dishes by query, city, cuisine, price, rating, ETA, spice, open status | `readOnlyHint` |
| `get_menu` | Fetch full menu for a restaurant (`R001`–`R120`) with dish image cards & compatibility | `readOnlyHint` |
| `add_to_cart` | Add dish to cart with diet, allergen, and open-restaurant checks | — |
| `update_cart_item` | Set exact dish quantity (`0` removes item) | `idempotentHint` |
| `view_cart` | View cart items, subtotal, ETA, and high-value confirmation flag | `readOnlyHint` |
| `clear_cart` | Remove all items from the current cart | `destructiveHint` |
| `preview_order` | Generate short-lived `confirmation_id` required by `place_order` | `readOnlyHint` |
| `place_order` | Atomically place order using valid `confirmation_id` (and `high_value_confirmed` if `> ₹2,000`) | — |
| `list_orders` | List user's recent orders with items, statuses, and ETAs | `readOnlyHint` |
| `track_order` | Track order status (`PLACED` → `DELIVERED` / `CANCELLED`) and event timeline | `readOnlyHint` |
| `cancel_order` | Cancel an order before it reaches `OUT_FOR_DELIVERY` | `destructiveHint` |
| `get_profile` | Get user city, address, diet, allergens, and default budget | `readOnlyHint` |
| `update_profile` | Update user city, address, diet, allergens, or default budget | `idempotentHint` |

### Registered Resource (1)
- `twiggy://profile` — Returns the authenticated user's `city`, `address`, `diet`, `allergens`, and `defaultBudget`.

---

## 7. REST API Reference (`apps/server/src/app.ts`)

| Group | Endpoints |
|---|---|
| **Health & Eval** | `GET /api/health`, `POST /api/eval/token` |
| **Auth** | `POST /api/auth/signup`, `POST /api/auth/login` |
| **Profile & Favorites** | `GET /api/profile`, `PUT /api/profile`, `GET /api/favorites`, `PUT /api/favorites/:dishId` |
| **Discovery & Cart** | `GET /api/restaurants`, `GET /api/restaurants/:id/menu`, `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:dishId`, `DELETE /api/cart` |
| **Orders & SSE** | `GET /api/orders`, `POST /api/orders/preview`, `POST /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`, `POST /api/orders/:id/help`, `GET /api/orders/stream` |
| **Genie & Chats** | `POST /api/chat`, `POST /api/chat/stream`, `GET /api/chats`, `POST /api/chats`, `PATCH /api/chats/:id`, `DELETE /api/chats/:id` |
| **Admin (`ADMIN` role)** | `GET /api/admin/settings`, `POST /api/admin/settings`, `GET /api/admin/orders`, `POST /api/admin/orders/:id/status`, `GET /api/admin/orders/stream`, `GET /api/admin/support`, `POST /api/admin/support/:id` |

---

## 8. Genie AI Agent (`apps/server/src/agent/genie.ts`)

Genie powers `/api/chat` (JSON) and `/api/chat/stream` (SSE):
- **Provider Fallback Chain**: Automatically builds candidate models from configured keys in order:
  1. `GEMINI_API_KEY` (`gemini-2.5-flash` or `LLM_MODEL`)
  2. `GROQ_API_KEY` (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, or `LLM_MODEL`)
  3. `OPENROUTER_API_KEY`
- **Context Enrichment**: Injects `buildUserPreferenceSummary(userId)` (`memory.ts`) from past orders and favorites, plus `getOrderInsights(userId)` (`orderInsights.ts`) for spend/order analytics.
- **Tool-Call Tracing**: Captures each tool invocation (`name`, `args`, `result`, `isError`, `durationMs`) and streams it to the frontend `ToolCallCard` component.

---

## 9. Order Lifecycle, ETA & Real-Time Simulator

```text
PLACED (0%) ──► ACCEPTED (10%) ──► PREPARING (25%) ──► OUT_FOR_DELIVERY (60%) ──► DELIVERED (100%)
                                                                                       │
                     (Cancellable before OUT_FOR_DELIVERY) ──► CANCELLED ◄─────────────┘
```

- **ETA Calculation (`calculateEtaMinutes`)**: Combines `prepMinutes` with Haversine travel time (`~2.5 min/km` + `3 min` pickup buffer) between restaurant coordinates and user delivery coordinates.
- **ETA-Paced Simulation (`apps/server/src/services/simulator.ts`)**: Advances active orders proportionally across `STAGE_FRACTIONS` (`ACCEPTED` at 10%, `PREPARING` at 25%, `OUT_FOR_DELIVERY` at 60%, `DELIVERED` at 100% of `etaMinutes`).
- **Live SSE & Admin Controls**: Transitions emit events on `orderEvents`, pushing real-time updates to `/api/orders/stream` (customer) and `/api/admin/orders/stream` (admin). Admins can toggle auto-simulation ON/OFF, manually advance order stages, and resolve support tickets.

---

## 10. Frontend Architecture (`apps/web`)

- **Main Workspace (`/`, [page.tsx](apps/web/src/app/page.tsx))**:
  - `ChatThreadsSidebar`: Multi-thread conversation management persisted via `/api/chats`.
  - `ChatPanel`: Streaming Genie chat with `ToolCallCard`, `InChatDishCards`, `InChatOrderCard`, and `MarkdownText`.
  - `CartPanel` & `PaymentGatewayModal`: Live cart summary, quantity controls, and simulated UPI/Card checkout flow.
  - `ExploreDrawer` & `ExploreChatPopup`: Browse restaurants/menus by city and dish, with favorite toggles.
  - `McpConnectModal` & `ProfileModal`: Copy MCP endpoint/bearer token and edit dietary/allergen/city preferences.
  - `NotificationCenter`: Real-time notifications from order SSE events.
- **Orders Page (`/orders`, [orders/page.tsx](apps/web/src/app/orders/page.tsx))**: `OrdersView` with live progress bars, order timelines, cancellation, and support ticket submission.
- **Admin Console (`/admin`, [admin/page.tsx](apps/web/src/app/admin/page.tsx))**: `AdminDispatchPanel` (live order queue, simulator toggle, manual stage controls), `AdminSupportQueue`, and `AdminGenieChat`.

---

## 11. Architecture Trade-offs

| Decision | Chosen Approach | Alternative Considered | Rationale & Trade-off |
|---|---|---|---|
| **MCP Transport** | Stateless Streamable HTTP (`enableJsonResponse: true`) per request | Stateful long-lived SSE / WebSocket sessions | Works reliably behind Vercel serverless functions without sticky-session routing, at the cost of re-resolving auth context from the database per request. |
| **Auth Tokens** | Opaque `twg_` tokens stored in the `Token` table | Stateless signed JWTs | Enables instant token revocation, per-user isolation across MCP/OAuth/REST, and clean `POST /api/eval/token` test user provisioning, trading off one DB lookup per authenticated request. |
| **Safety Enforcement** | Deterministic TypeScript guardrails (`@twiggy/shared`) in API & MCP handlers | System-prompt-only LLM instructions | Guarantees zero-trust enforcement of diet, allergen aliases, closed kitchens, budget caps, and two-step checkout even if an LLM hallucinates or encounters prompt injection in restaurant descriptions. |
| **Checkout Confirmation** | Short-lived, single-use `confirmation_id` tied to `cartHash` | Direct `place_order` without preview | Prevents accidental or stale-cart orders and enforces the `> ₹2,000` high-value gate, requiring two tool calls (`preview_order` → `place_order`). |
| **Local Eval Database** | Isolated SQLite database (`scripts/local-evaluation.mjs`) | Running evals against main PostgreSQL | Keeps automated LLM evaluation runs fast, repeatable, and non-destructive to development/production data, while sharing the same Prisma data access layer. |
| **Payments & Delivery** | Simulated UPI/Card modal & ETA-paced order simulator | External payment gateway & courier webhooks | Delivers a realistic end-to-end ordering and live SSE tracking experience without third-party merchant keys, easily swappable behind `commerce.ts` and `simulator.ts`. |
