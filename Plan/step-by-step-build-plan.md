# Twiggy Genie — Step-by-Step JS Build Plan (Complete Product)

## 1. Chosen JavaScript/TypeScript Stack (Optimized for Easy Hosting)
Using a unified **JavaScript/TypeScript** stack keeps everything in one language, shares types/schemas across backend, MCP, and frontend, and deploys cleanly on free/low-cost platforms.

| Component | Technology | Why |
|---|---|---|
| **Language** | TypeScript / Node.js (v20+) | Shared Zod schemas across API, MCP tools, and UI |
| **Database** | **PostgreSQL (Neon)** + **Prisma** (or Drizzle) | Free cloud Postgres, zero ops, fast local & prod setup |
| **Backend + MCP Server** | **Express.js** + `@modelcontextprotocol/sdk` (Streamable HTTP) | Persistent Node server handles `/api/*`, `/mcp`, SSE (`G3`), and the order-status simulator (`M2`) reliably without serverless timeout issues |
| **Frontend (Genie UI)** | **Next.js (App Router)** + **Tailwind CSS** | Fast UI with streaming chat, tool-call trace (`G1`), and live cart panel |
| **AI / Agent** | **Vercel AI SDK (`ai`)** + Gemini / Groq / OpenRouter | Built-in streaming, multi-step tool calling, and easy model switching |
| **Hosting** | **Backend/MCP**: Render or Railway (single Node service)<br>**Frontend**: Vercel (or served together)<br>**DB**: Neon Postgres | Simple git-push deployment; public HTTPS URL for `/mcp` and `/api/eval/token` |

---

## 2. Repository Structure
```text
twiggy-genie/
├── package.json              # Workspace root (npm/pnpm workspaces)
├── .env.example              # DB URL, LLM API key, JWT/token secret, ports
├── README.md                 # Setup, /api/eval/token docs, MCP setup, M6 eval table
├── data/                     # Extracted dataset (restaurants, dishes, 40 intents)
├── packages/
│   └── shared/               # Shared Zod schemas, diet/allergen types, ETA & guardrail helpers
├── apps/
│   ├── server/               # Express API + /mcp Streamable HTTP + Order Simulator + SSE
│   │   ├── prisma/           # schema.prisma + seed.ts
│   │   └── src/
│   │       ├── routes/       # auth, profile, eval/token, restaurants, cart, orders, sse
│   │       ├── mcp/          # /mcp Streamable HTTP transport + 8 typed tools
│   │       ├── services/     # guardrails.ts (M5), eta.ts, simulator.ts, memory.ts (G2)
│   │       └── agent/        # Genie multi-turn agent endpoint (Vercel AI SDK + MCP client)
│   └── web/                  # Next.js App Router frontend
│       └── src/
│           ├── app/          # Login/Signup, Profile, Genie Chat + Live Cart UI
│           └── components/   # ChatStream, ToolCallTrace, LiveCartPanel, OrderTracker
└── evals/
    └── run-evals.ts          # M6 end-to-end eval script (>=25 intents)
```

---

## 3. Step-by-Step Build Sequence

### Step 0: Initialize Workspace & Download Dataset
1. Initialize git repo (public GitHub repo) and Node workspace (`apps/server`, `apps/web`, `packages/shared`, `evals`).
2. Download and extract `1797832421911-twiggy_genie_v1.zip` into `data/`.
3. Inspect the dataset `README` and JSON/CSV schemas (120 restaurants, 3,000 dishes, 40 sample intents).
4. Set up Neon Postgres (or local Postgres for dev) and configure `.env`.

### Step 1: Database Schema & Seeding (`M1`, `M2`)
1. Define Prisma schema: `User`, `Token`, `Restaurant`, `Dish`, `Cart`, `CartItem`, `OrderConfirmation`, `Order`, `OrderEvent`.
2. Write `prisma/seed.ts` to load all 120 restaurants and 3,000 dishes idempotently.
3. Verify seed counts and inspect sample prompt-injection strings in restaurant descriptions.

### Step 2: Auth, Profile & Eval Token Contract (`M1`, Required Contract)
1. Implement `POST /api/auth/signup`, `POST /api/auth/login`, and `GET/PUT /api/profile` (address, city, lat/lng, diet, allergens, default_budget).
2. Implement Bearer token middleware attaching `req.user`.
3. Implement `POST /api/eval/token`:
   - Input: `{"diet": "veg" | "jain" | "eggetarian" | "nonveg", "allergens": [...], "city": "...", "budget": 500}`
   - Creates a fresh user with default city coordinates and returns `{"token": "..."}`.

### Step 3: Commerce API & Order-Status Simulator (`M2`)
1. Implement Haversine distance + prep time ETA calculation (`eta = prep_time + travel_time`).
2. Build REST endpoints:
   - `GET /api/restaurants` (filters: `city`, `cuisine`, `diet`, `max_price`, `min_rating`, `max_eta`, `open_only`, `q`)
   - `GET /api/restaurants/:id/menu`
   - `GET/POST/PATCH/DELETE /api/cart`
   - `POST /api/orders/preview` & `POST /api/orders` (blocks closed restaurants)
   - `GET /api/orders/:id` & `POST /api/orders/:id/cancel`
3. Build `simulator.ts` to advance orders `PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED` and emit events for SSE (`G3`).

### Step 4: Guardrails Module in Code (`M5`)
1. Create `services/guardrails.ts` used by **both** Commerce API and MCP tools:
   - **Allergen block**: reject if any `dish.allergens` matches `user.allergens`.
   - **Diet enforcement**: enforce `veg`, `jain`, `eggetarian`, `nonveg` strictly in code.
   - **> ₹2,000 gate**: flag orders above ₹2,000 as requiring explicit `high_value_confirmed: true`.
   - **Prompt injection defense**: sanitize/isolate untrusted `restaurant.description` and `dish.description` strings before returning them to any LLM.

### Step 5: Remote Streamable HTTP MCP Server (`M3`)
1. Mount Streamable HTTP MCP transport at `POST/GET/DELETE /mcp` using `@modelcontextprotocol/sdk`.
2. Authenticate every `/mcp` request via `Authorization: Bearer <token>`.
3. Register all 8 typed tools with Zod schemas:
   - `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
4. Enforce `confirmation_id` (unexpired, single-use, user-bound, cart-hash-verified) on `place_order`.
5. Test `/mcp` using **MCP Inspector** (and/or Cursor / Claude Desktop) with a token from `POST /api/eval/token`.

### Step 6: Genie Agent & Preference Memory (`M4`, `G2`)
1. Build the Genie chat endpoint (`POST /api/chat`) using **Vercel AI SDK** connected to the `/mcp` tools as the authenticated user.
2. Add system prompt rules:
   - Ask at most **one** clarifying question on ambiguous requests.
   - Handle multi-turn edits (*"make it two"*, *"swap for less spicy"*).
   - Always call `preview_order` and wait for explicit *"yes"* before calling `place_order`.
3. Add **Preference Memory (`G2`)**: summarize past orders for the user and include in context so Genie can suggest *"your usual from..."*.

### Step 7: Genie Web App UI (`G1`, `G3`)
1. Build Next.js pages:
   - Login / Signup & Profile Settings (diet, allergens, city, address, budget).
   - Main Genie Workspace:
     - **Streaming Chat** with inline **Tool-Call Trace** cards (`G1`).
     - **Live Cart Panel** synced with cart state.
     - **Live Order Tracker** subscribed to `GET /api/orders/stream` via SSE (`G3`).

### Step 8: Evals, README & Hosting (`M6`)
1. Write `evals/run-evals.ts` to run ≥25 (or all 40) sample intents end-to-end via `/api/eval/token` + Genie agent.
2. Measure and log: task success rate, constraint violations (target: 0), avg tool calls, avg/p95 latency, and LLM cost.
3. Deploy `apps/server` (Render/Railway), `apps/web` (Vercel), and DB (Neon).
4. Update `README.md` with live URLs, `/api/eval/token` curl instructions, `/mcp` client setup, and M6 eval results.
5. (Optional Bonus): Add Hinglish support, time/weather suggestions, group order links, or voice ordering.
