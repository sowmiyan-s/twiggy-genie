# Twiggy Genie — Architecture Overview

Twiggy Genie is an AI-native food ordering platform and remote Streamable HTTP MCP server covering 120 restaurants and 3,000 dishes across 6 Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune).

## 1. System Diagram

```text
┌─────────────────────────────┐      ┌──────────────────────────────────┐
│  Next.js Web App (apps/web) │◄────►│  Express API + MCP (apps/server) │
│  • Genie Chat (SSE stream)  │ HTTP │  • /api/* Commerce & Auth REST   │
│  • Explore Drawer & Cart    │  SSE │  • /mcp Streamable HTTP Server   │
│  • Orders & Transactions    │      │  • /api/orders/stream (SSE)      │
│  • Admin Dispatch Panel     │      │  • ETA-paced Order Simulator     │
└─────────────────────────────┘      └───────────────┬──────────────────┘
                                                     │ Prisma ORM
                                                     ▼
┌─────────────────────────────┐      ┌──────────────────────────────────┐
│  External MCP Clients       │      │  Database                        │
│  • ChatGPT / Zapier / Make  │─────►│  • PostgreSQL (Production)       │
│  • Claude Desktop (npx)     │ /mcp │  • SQLite (Local Eval Harness)   │
│  • Cursor / Windsurf        │      │  • 120 Restaurants, 3,000 Dishes │
└─────────────────────────────┘      └──────────────────────────────────┘
```

## 2. Authentication & Per-User Isolation

- **Token format:** Opaque `twg_` bearer tokens stored in the `Token` table with expiration (`expiresAt`).
- **Flexible MCP auth (`apps/server/src/services/auth.ts`):**
  - `Authorization: Bearer <token>`
  - `Authorization: Basic` (password or username as token)
  - `x-api-key: <token>` / `x-mcp-token: <token>`
  - Query param `?token=<token>`
  - Single-URL path `/mcp/<token>`
- **Scoping:** Every cart, order, favorite, chat thread, and MCP call is scoped strictly to `req.user.id`.
- **RBAC:** Admin routes (`/api/admin/*`) enforce `requireAdmin` (`403 Forbidden` for `role !== 'ADMIN'`).

## 3. Code-Level Guardrails (`packages/shared` & `apps/server`)

All safety checks are enforced deterministically in server code (never only in prompts):

1. **Diet enforcement:** `veg`, `jain`, `eggetarian`, and `nonveg` rules block incompatible dishes at search, cart, and checkout.
2. **Allergen conflict blocking:** Normalized allergen alias matching prevents adding dishes containing user allergens.
3. **Closed restaurant check:** Closed kitchens reject `add_to_cart` and `place_order`.
4. **Budget & confirmation gates:** `requestedBudget` checks prevent exceeding stated limits; orders above **₹2,000** require explicit `high_value_confirmed: true`.
5. **Two-step checkout:** `place_order` requires a valid, unexpired, single-use `confirmation_id` from `preview_order`.
6. **Prompt-injection defense:** `sanitizeUntrustedText()` strips instruction-like text from third-party restaurant descriptions.

## 4. Order Lifecycle & Real-Time Simulator

```text
PLACED (0%) ──► ACCEPTED (10%) ──► PREPARING (25%) ──► OUT_FOR_DELIVERY (60%) ──► DELIVERED (100%)
                                                                                       │
                     (Cancellable before OUT_FOR_DELIVERY) ──► CANCELLED ◄─────────────┘
```

- **ETA-paced simulation (`apps/server/src/services/simulator.ts`):** A 20-minute ETA order takes the full 20 minutes to complete (`ACCEPTED` at 2m, `PREPARING` at 5m, `OUT_FOR_DELIVERY` at 12m, `DELIVERED` at 20m).
- **Auto / Manual toggle:** Admins can switch simulation **ON** (ETA-paced automatic progression) or **OFF** (manual stage updates) via `/api/admin/settings`.
- **Live updates:** State transitions emit events on `orderEvents` and push immediately to customer SSE streams (`/api/orders/stream`) and admin dispatch.

## 5. MCP Server (`apps/server/src/mcp/`)

- **Transport:** Stateless Streamable HTTP (`enableJsonResponse: true`) supporting clients that omit SSE `Accept` headers.
- **Tools:** `search_restaurants`, `get_menu`, `add_to_cart`, `update_cart_item`, `view_cart`, `clear_cart`, `preview_order`, `place_order`, `list_orders`, `track_order`, `cancel_order`, `get_profile`, `update_profile` — all with typed Zod `inputSchema`, `outputSchema`, and annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`).
- **Resource:** `twiggy://profile` exposes the authenticated user's `city`, `diet`, `allergens`, and `defaultBudget`.

## 6. Evaluation & Testing Pipeline

- **Shared unit tests:** `npm test --workspace=packages/shared`
- **Local isolated test suite (SQLite):** `npm run test:local` (`scripts/local-evaluation.mjs`)
- **Live agent eval suite:** `npm run eval:local` (`evals/run-evals.ts`, writes `evals/results/latest.json`)
