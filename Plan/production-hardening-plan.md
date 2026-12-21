# Twiggy Genie — Production Hardening & Completion Plan

## 1. Current Baseline (Already Completed & Verified)
The core platform is built and verified on branch `feat/twiggy-genie`:
- **Database & Seed (`apps/server/prisma`):** 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`) seeded from `data/twiggy_genie_v1/`.
- **Commerce API & Auth (`apps/server/src/app.ts`, `services/commerce.ts`, `services/auth.ts`):** `POST /api/eval/token`, signup/login, profile management, ETA search, closed-restaurant blocking, and order simulator.
- **Remote MCP Server (`apps/server/src/mcp/server.ts`):** Stateless Streamable HTTP `/mcp` with per-user Bearer auth and all 8 typed tools.
- **Code-Level Guardrails (`packages/shared/src/index.ts`, `services/commerce.ts`):** Allergen blocking, strict diet enforcement (`veg`, `jain`, `eggetarian`, `nonveg`), `confirmation_id` gate, >₹2,000 re-confirmation, and prompt-injection sanitization.
- **Light-Theme Frontend (`apps/web/src`):** Modular React 19 + Next.js 15 + Tailwind v4 UI with `AuthScreen`, `ChatPanel`, `InChatDishCards`, `MarkdownText`, `ExploreDrawer`, `CartPanel`, `OrderTracker`, `ProfileModal`, and `McpConnectModal`.
- **Automated Tests:** `packages/shared` (5/5 passing) and `apps/server` (12/12 passing); full monorepo build green.

---

## 2. Remaining Issues & Implementation Phases

### Phase A — Agent, Workflow & MCP Parity (`apps/server`)
**Target Issues:** #6 (MCP parity), #7 (missing cart edit tool), #10 (duplicate prompt rule & M6 25-intent eval), #14 (LLM rate-limit & schema resilience)

- [ ] **A1. Add `update_cart_item` / `remove_from_cart` capability to Genie & MCP**
  - **Files:** `apps/server/src/agent/genie.ts`, `apps/server/src/mcp/server.ts`
  - **Change:** Register `update_cart_item` (`dish_id`, `quantity` where `0` removes the item) so multi-turn requests (*"make it two"*, *"remove the dosa"*, *"reduce to 1"*) work cleanly without workarounds.
  - **Acceptance:** Automated test verifies reducing quantity and removing items via Genie/MCP.

- [ ] **A2. Clean up System Prompt & Prevent Duplicate Markdown Tables**
  - **Files:** `apps/server/src/agent/genie.ts`
  - **Change:**
    - Fix duplicate `"3."` rule numbering in `buildSystemPrompt`.
    - Instruct Genie to give a concise 1–2 sentence summary when returning search/menu results (letting `InChatDishCards` display the structured dish cards rather than repeating a raw Markdown table).
    - Keep strict `max_price` / `max_eta_mins` rule for Intent #13.

- [ ] **A3. Route Genie Tool Execution via `/mcp` or Shared Schema Contract**
  - **Files:** `apps/server/src/agent/genie.ts`, `apps/server/src/mcp/server.ts`
  - **Change:** Unify tool Zod schemas in one shared module or connect Genie via an in-process/loopback MCP client so Genie exercises the exact `/mcp` tool definitions and serialization.

- [ ] **A4. Run M6 25-Intent Eval with 0 Violations**
  - **Files:** `evals/run-evals.ts`, `README.md`
  - **Change:** Run `npx tsx evals/run-evals.ts --limit=25` (with rate-limit backoff) and record the verified task success %, 0 constraint violations, avg tool calls, latency, and cost in `README.md`.

---

### Phase B — Customer UX, Real-Time Chat & Error Handling (`apps/web`)
**Target Issues:** #1 (duplicate dish table), #2 (cart switch warning), #3 (direct checkout), #4 (order items & reorder), #5 (voice feedback), #8 (G3 in-chat tracking), #9 (>₹2k confirmation card), #15 (silent error swallowing)

- [ ] **B1. In-Chat Live Order Tracking (`G3`)**
  - **Files:** `apps/web/src/app/page.tsx`, `apps/web/src/components/ChatPanel.tsx`
  - **Change:** When SSE (`/api/orders/stream`) emits an order transition (`ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`), push a compact live status update pill/message into the active chat thread in addition to updating `OrderTracker`.

- [ ] **B2. Distinct >₹2,000 High-Value Preview Card & Direct Cart Checkout**
  - **Files:** `apps/web/src/components/ChatPanel.tsx`, `apps/web/src/components/CartPanel.tsx`
  - **Change:**
    - When `preview_order` returns `requires_high_value_confirmation: true`, render a clear amber high-value confirmation banner above the **`Confirm High-Value Order (> ₹2,000)`** button.
    - Add a direct **`Place Order`** preview modal/flow in `CartPanel` so manual `ExploreDrawer` users can also check out without needing an LLM round-trip.

- [ ] **B3. Cart Switch Warning, Order Items/Reorder & Voice Feedback**
  - **Files:** `apps/web/src/components/OrderTracker.tsx`, `apps/web/src/components/ChatPanel.tsx`, `apps/web/src/app/page.tsx`
  - **Change:**
    - Show a non-blocking warning before switching restaurants in the cart.
    - Display ordered dish items inside `OrderTracker` cards with a 1-click **Reorder** button and a "Show all orders" toggle.
    - Show a clear toast/banner if `SpeechRecognition` is unsupported in the user's browser.
    - Surface connection/API errors from `getCart`, `getOrders`, and SSE `onerror` in the dismissible top banner with a **Retry** button.

---

### Phase C — Backend Scalability, Persistence & Repo Delivery
**Target Issues:** #11 (DB query filtering), #12 (expired token cleanup), #13 (resilient order simulator), Public GitHub Repo

- [ ] **C1. Optimize `searchRestaurants` Query & Token Hygiene**
  - **Files:** `apps/server/src/services/commerce.ts`, `apps/server/src/services/auth.ts`
  - **Change:** Filter `vegType` / `jainFriendly` / `price` at the Prisma query level before scoring/ETA sorting, and prune expired rows in `Token` / `OrderConfirmation` periodically.

- [ ] **C2. Restart-Resilient Order Simulator**
  - **Files:** `apps/server/src/services/simulator.ts`, `apps/server/src/index.ts`
  - **Change:** On server startup, resume any orders still in `PLACED`, `ACCEPTED`, `PREPARING`, or `OUT_FOR_DELIVERY` so in-flight orders never stall after a restart.

- [ ] **C3. Final Verification & Public GitHub Push**
  - **Commands:**
    - `npm run build` (must exit `0` across `packages/shared`, `apps/server`, `apps/web`)
    - `npm test --workspace=packages/shared` & `npm test --workspace=apps/server` (100% pass)
    - `npx tsx evals/run-evals.ts --limit=25` (0 constraint violations, table updated in `README.md`)
  - **Delivery:** Merge `feat/twiggy-genie` → `main` and push to a **public** GitHub repository.
