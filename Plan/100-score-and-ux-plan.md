# Plan: 100/100 Evaluation Score, Agent & MCP Improvements, In-Chat Cards, and App Efficiency

This plan addresses every gap found in the project audit (currently **83/100 core + ~22/30 bonus**) and lays out concrete improvements for **agent behavior**, **MCP usage**, **in-chat cards**, and **efficient app usage**.

---

## Part 1: Path to 100/100 on the Evaluation Checklist

### 1. Fix MCP `outputSchema` Validation Failure (MCP Server: 14 → 20/20)
- **Root cause:** `placeOrder()` in `apps/server/src/services/commerce.ts` returns `source`, `payment_method`, `payment_status`, and `transaction_id`, and `searchRestaurants()` returns `min_price`, but `apps/server/src/mcp/schemas.ts` omits them. `@modelcontextprotocol/sdk` rejects `structuredContent` with `-32602: data must NOT have additional properties`.
- **Action:**
  1. Update `restaurant` schema in `apps/server/src/mcp/schemas.ts` to include `min_price: z.number().nullable().optional()`.
  2. Update `order` schema in `apps/server/src/mcp/schemas.ts` to include optional `source`, `payment_method`, `payment_status`, and `transaction_id`.
  3. Re-run `node scripts/local-evaluation.mjs src/mcp.test.ts` and verify **all MCP tests pass**.
  4. Test live against Cursor / Claude Desktop / MCP Inspector via `POST /mcp` and document the verified client run.

### 2. Add `ARCHITECTURE.md` & Fix Remaining Local Test Failure (Engineering: 6.5 → 10/10)
- **Action:**
  1. Create `ARCHITECTURE.md` at the repo root covering:
     - System diagram (Next.js Web ↔ Express API + `/mcp` ↔ Prisma/PostgreSQL + SQLite eval harness).
     - Auth & per-user isolation (`twg_` bearer tokens, RBAC, `userId` scoping).
     - Code-level guardrails (`@twiggy/shared` diet, allergen aliases, budget caps, >₹2,000 confirmation, `sanitizeUntrustedText`).
     - Order lifecycle & ETA-paced simulator (`PLACED` → `DELIVERED` + SSE `/api/orders/stream`).
     - Eval pipeline (`scripts/local-evaluation.mjs` + `evals/run-evals.ts`).
  2. Fix `apps/server/src/simulator.test.ts` for fresh local SQLite DBs: seed or upsert `admin@gmail.com` (`role: 'ADMIN'`) inside the test's `beforeAll` (or in `scripts/local-evaluation.mjs`) instead of assuming it was pre-seeded.
  3. Verify `npm test --workspace=packages/shared`, `npm run test:local`, and all 13 server test files pass locally.

### 3. Complete Full 25+ Intent Eval Run (Evals: 7 → 10/10, Agent Quality: 16 → 20/20)
- **Action:**
  1. Ensure a reliable LLM provider key (`GEMINI_API_KEY` or `GROQ_API_KEY`) is configured in `.env`.
  2. Fix intent #2's `"No preview before confirmation"` failure (see Part 2 below).
  3. Run `npm run eval:local` (with `EVAL_LIMIT=25` or full 29+ eligible intents and `EVAL_INPUT_USD_PER_MILLION` / `EVAL_OUTPUT_USD_PER_MILLION` set).
  4. Confirm `evals/results/latest.json` reports `meetsMinimum: true`, `passed === attempted`, and `constraintViolations: 0`.
  5. Update the results table in `README.md` with the new numbers.

### 4. Verify Live Deployment (Auth: 9.5 → 10/10, Bonus: +22 → +30/30)
- **Action:**
  1. Deploy `apps/web` + `api/index.ts` (Vercel) or `apps/server` (Render) with `DATABASE_URL`, `DIRECT_URL`, and LLM keys.
  2. Run a smoke check on `/api/health`, `/mcp` (with Bearer token), `/`, `/orders`, `/transactions`, and `/admin`.
  3. Document the live URLs in `README.md`.

---

## Part 2: Improving Agent Behaviour & MCP Usage

### A. Agent Behaviour Improvements (`apps/server/src/agent/`)
1. **Fix "No preview before confirmation" on explicit order intents:**
   - Currently, `finishOrderPreview()` in `apps/server/src/agent/orderFlow.ts` uses regex heuristics on `latestRequest(messages)` to auto-add and call `preview_order` if the LLM didn't. If the user's phrasing doesn't match the regex (e.g., indirect phrasing), no preview is created.
   - **Improvement:** Strengthen the system prompt rule + add a post-step check: whenever `add_to_cart` or `update_cart_item` succeeds in a turn and the user hasn't asked to place yet, **always** ensure `preview_order` is called (even without relying solely on `finishOrderPreview` regexes).
2. **Eliminate redundant LLM tool loops & lower latency:**
   - Currently `latest.json` shows `averageLatencyMs: 58341` (~58s).
   - **Improvement:**
     - Trim `buildSystemPrompt()` in `apps/server/src/agent/genie.ts` by moving static examples out and keeping rules crisp so input tokens drop.
     - Pass compact dish summaries in `search_restaurants` tool results (top 3 restaurants × 3 dishes) to reduce context bloat on multi-turn conversations.
     - Return `confirmation_id` clearly in `preview_order` tool output so the model never invents or loses it across turns.
3. **Better Clarifying Questions vs. Direct Action:**
   - Only ask a clarifying question when **both** dish/cuisine AND budget/preference are missing (e.g., `"I'm hungry"` or `"I need biryani"` with no budget/spice). If the user already gave 2+ constraints (e.g., `"spicy paneer under 400"`), search immediately instead of asking another question.
4. **Cross-Turn Constraint Memory:**
   - Persist extracted constraints (city override, max budget, spice preference) in a lightweight structured block or conversation state so follow-ups like `"make it cheaper"` or `"something faster"` don't drop earlier filters.

### B. MCP Server & Client Usage Improvements (`apps/server/src/mcp/`)
1. **Schema Parity & Strict Validation:**
   - Keep `apps/server/src/mcp/schemas.ts` in sync with `apps/server/src/services/commerce.ts` via shared TypeScript types or unit tests that validate every tool's live output against `toolOutputSchemas`.
2. **Add MCP Tool Annotations & Missing Helpful Tools:**
   - Add MCP `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`) on all tools (`search_restaurants`, `get_menu`, `view_cart`, `track_order` as `readOnlyHint: true`; `cancel_order` as `destructiveHint: true`).
   - Expose `list_orders` and `clear_cart` on `/mcp` as well (currently only in `genie.ts`, not in `mcp/server.ts`) so external MCP clients like Cursor/Claude Desktop can inspect recent orders without knowing an `order_id`.
3. **Expose User Profile as an MCP Resource:**
   - Register `twiggy://profile` as an MCP resource in `createUserMcpServer()` so MCP clients can read the user's `city`, `diet`, `allergens`, and `defaultBudget` upfront before making search calls.

---

## Part 3: Show of Cards in Chat (`apps/web/src/components/`)

Currently, `ChatPanel.tsx` renders `ToolCallCard` (1-line status pill), `InChatDishCards` (dish grid), and `InChatOrderCard` (live order tracker). To make the chat truly card-driven and interactive:

1. **Interactive Order Preview & Confirmation Card (`InChatPreviewCard`):**
   - When `preview_order` runs, render a dedicated **Order Preview Card** inline in chat showing:
     - Restaurant name, ETA, itemized list with quantities & prices, total, high-value warning badge if `> ₹2,000`, and expiry countdown.
     - Direct **"Confirm & Place Order"** button (triggers `onConfirmPreviewOrder(confirmationId, highValueConfirmed)`) and **"Edit Cart"** button—so the user doesn't even have to type `"yes"` if they prefer 1-click confirmation.
2. **Order Insights / Analytics Card (`InChatInsightsCard`):**
   - When `order_insights` runs (e.g., `"how much did I spend last month?"`), render a compact summary card in chat with total orders, total spend (`₹`), delivered vs. cancelled breakdown, and top favorite dishes with 1-click **Reorder**.
3. **Cart Summary / Diff Card:**
   - When `add_to_cart` or `update_cart_item` runs without `search_restaurants` (e.g., `"make it two"`), show a compact inline **Cart Updated Card** with the updated quantity, line total, and a **"Preview Order"** button.
4. **Tighter Dish Card Alignment:**
   - Ensure `extractDishesFromTraces` in `apps/web/src/lib/dishRecommendations.ts` caps displayed cards to the exact 3 dishes Genie mentions (or highlights the matched ones first) and shows a **"View Full Menu"** button on the card to open `ExploreDrawer` for that restaurant.

---

## Part 4: Efficient Way of Using the App

### For End Users (Web App)
1. **3-Step Express Order Flow:**
   - **One-shot prompt:** Give dish + budget + ETA in one message (e.g., `"Order spicy paneer under ₹350 within 35 mins"`) → Genie searches, adds the best match, and opens the preview card in a single turn.
   - **Click cards instead of typing:** Use `+` / `-` and **Add** directly on `InChatDishCards`, then click **Review cart → Confirm & Pay**.
   - **Quick Reorder:** Use the **Frequently Ordered** chips on the empty chat screen or `/transactions` **Reorder** button to skip search completely.
2. **Voice & Hinglish Support:**
   - Tap the microphone icon in `ChatPanel` (`en-IN` speech recognition) and speak naturally in English or Hinglish (`"ek butter naan aur add kar do"`, `"cancel kar do"`).
3. **Explore Drawer + AI Hybrid:**
   - Use **Explore** (`ExploreDrawer.tsx`) to browse all 120 restaurants by city/rating/price/ETA, favorite dishes with the heart icon, and let Genie handle cart edits, diet/allergen checks, and live tracking.
4. **Keyboard & Thread Management:**
   - Use `ChatThreadsSidebar` to keep separate threads (e.g., lunch vs. dinner orders) and switch without losing context.

### For Developers / MCP Clients (Cursor, Claude Desktop, Evals)
1. **One-Click MCP Connection:**
   - Click **Connect MCP** in the header (`McpConnectModal.tsx`) and copy the **Cursor** or **Claude Desktop (`mcp-remote`)** config—your profile's diet, allergens, and city are automatically enforced on every MCP tool call.
2. **Fast Isolated Testing:**
   - Use `npm run test:local` (SQLite, ~6s, no cloud DB needed) during development instead of `npm test` (which hits Supabase PostgreSQL).
   - Use `EVAL_IDS=1,2,5 npm run eval:local` for fast targeted agent debugging before running the full 25+ intent suite.
