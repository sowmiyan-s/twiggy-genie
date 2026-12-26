<p align="center">
  <img src="apps/web/public/logo.png" alt="Twiggy Genie Logo" width="96" />
</p>

<h1 align="center">Twiggy Genie — AI Food Ordering & Remote MCP Platform</h1>

<p align="center">
  <strong>AI-native food ordering across 6 Indian cities (120 restaurants, 3,000 dishes) powered by a Streaming Genie Web Agent, a Remote Streamable HTTP MCP Server (OAuth 2.1 + PKCE), deterministic safety guardrails, and an ETA-paced real-time order simulator.</strong>
</p>

<p align="center">
  <a href="#ui-screenshots">Screenshots</a> •
  <a href="#why-twiggy-genie">Why Twiggy Genie</a> •
  <a href="#core-features">Core Features</a> •
  <a href="#feature-status">Feature Status</a> •
  <a href="#test-logins">Test Logins</a> •
  <a href="#project-structure">Project Structure</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#mcp-integration">MCP Integration</a> •
  <a href="#testing--evaluations">Testing & Evals</a> •
  <a href="#ai-usage-log">AI Usage Log</a> •
  <a href="ARCHITECTURE.md">Architecture Deep Dive</a>
</p>

---

## UI Screenshots

| Authentication & Onboarding | Genie AI Chat & Cart Workspace |
| :---: | :---: |
| ![Twiggy Genie Auth Screen](docs/screenshots/auth-screen.png) | ![Twiggy Genie Workspace](docs/screenshots/genie-workspace.png) |
| *Email/password login & signup with city/diet onboarding* | *Streaming Genie chat in English/Hinglish with live cart & threads* |

| Live Order Tracking (`/orders`) |
| :---: |
| ![Twiggy Genie Orders Page](docs/screenshots/orders-page.png) |
| *Filterable order history (`All`, `Active`, `Delivered`, `Cancelled`) with live SSE status updates* |

---

## Why Twiggy Genie

LLM-powered commerce fails in production when safety rules live only in system prompts. **Twiggy Genie** enforces every critical constraint **deterministically in TypeScript** across both its web agent and its remote MCP server:

- **Zero-Trust Safety**: Dietary rules (`veg`, `jain`, `eggetarian`, `nonveg`), normalized allergen blocking, closed-restaurant rejection, budget caps, and prompt-injection sanitization run in shared server code (`@twiggy/shared` & `apps/server`).
- **Dual-Surface Architecture**: Users can order through Twiggy's **Next.js 15 Genie Web App** or connect external AI clients (**ChatGPT, Claude Desktop, Cursor, Windsurf, Zapier, Make**) directly to the **Remote MCP Server** (`/mcp`).
- **End-to-End Realism**: Includes Haversine distance-based ETA calculation, simulated UPI/Card checkout, two-step confirmation (`preview_order` → `place_order`), high-value order gating (`> ₹2,000`), and an ETA-paced live order simulator with Admin dispatch controls.

---

## Core Features

### 1. Genie Streaming AI Agent (`apps/server/src/agent/`)
- **Multi-Provider Fallback**: Automatically cascades across configured LLM providers (`GEMINI_API_KEY` → `GROQ_API_KEY` → `OPENROUTER_API_KEY`) via the Vercel AI SDK (`ai`).
- **Inline Tool-Call Traces**: Streams live tool execution cards (`search_restaurants`, `get_menu`, `add_to_cart`, `preview_order`, `place_order`) and rich dish/order cards into the chat UI.
- **Preference Memory & Insights**: Injects past order history, favorite dishes, and spend insights into each turn.
- **Multi-Thread Persistence**: Conversations are saved per user in `ChatThread` (`/api/chats`).

### 2. Remote Streamable HTTP MCP Server (`apps/server/src/mcp/`)
- **13 Typed Tools**: `search_restaurants`, `get_menu`, `add_to_cart`, `update_cart_item`, `view_cart`, `clear_cart`, `preview_order`, `place_order`, `list_orders`, `track_order`, `cancel_order`, `get_profile`, `update_profile`.
- **MCP Resource**: `twiggy://profile` exposes the authenticated user's `city`, `address`, `diet`, `allergens`, and `defaultBudget`.
- **OAuth 2.1 + PKCE & Dynamic Client Registration**: Full `.well-known` discovery (`/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`), `/oauth/register`, `/oauth/authorize`, and `/oauth/token` alongside Bearer, Basic, `x-api-key`, query, and path-based token auth.

### 3. Deterministic Code-Level Guardrails (`packages/shared`)
- **Dietary Filtering**: Strict enforcement for `veg`, `jain` (`veg` + `jainFriendly`), `eggetarian` (`veg` | `egg`), and `nonveg`.
- **Allergen Alias Normalization**: Blocks conflicts across aliases (e.g., `peanuts`/`groundnut` → `peanut`, `milk`/`butter`/`cheese` → `dairy`, `soya`/`soybean` → `soy`, `wheat` → `gluten`, `prawns`/`shrimp` → `shellfish`).
- **Two-Step Checkout & High-Value Gate**: `place_order` requires an unexpired, single-use `confirmation_id` from `preview_order` matching the cart hash, plus `high_value_confirmed: true` when total exceeds `₹2,000`.
- **Prompt-Injection Defense**: `sanitizeUntrustedText()` strips instruction-override patterns, role prefixes, and tool-name spoofing from third-party restaurant descriptions.

### 4. Real-Time Order Simulator & Admin Console (`/admin`)
- **ETA-Paced Lifecycle**: Advances orders proportionally across `PLACED` (0%) → `ACCEPTED` (10%) → `PREPARING` (25%) → `OUT_FOR_DELIVERY` (60%) → `DELIVERED` (100%) using Haversine distance + dish prep time.
- **Server-Sent Events (SSE)**: Pushes instant updates to customer (`/api/orders/stream`) and admin (`/api/admin/orders/stream`) clients.
- **Admin Dispatch & Support**: Toggle auto-simulation ON/OFF, manually advance order stages, resolve customer support tickets, and query an admin Genie assistant.

---

## Project Structure

```text
TWIGGY/
├── api/
│   └── index.ts                    # Vercel serverless entrypoint wrapping Express app
├── apps/
│   ├── server/                     # Express Commerce API, MCP Server & Genie Agent
│   │   ├── prisma/
│   │   │   ├── schema.prisma       # 12-model Prisma schema (PostgreSQL / SQLite)
│   │   │   ├── seed.ts             # Seeds 120 restaurants (R001–R120) & 3,000 dishes (D0001–D3000)
│   │   │   └── backfill-support.ts # Backfills historical support tickets
│   │   └── src/
│   │       ├── agent/              # genie.ts, orderFlow.ts, orderConfirmation.ts
│   │       ├── mcp/                # server.ts (13 tools), schemas.ts, oauth.ts (OAuth 2.1 + PKCE)
│   │       ├── services/           # auth.ts, commerce.ts, memory.ts, orderInsights.ts, simulator.ts
│   │       ├── app.ts              # Express routes, rate limiters & SSE streams
│   │       ├── db.ts               # Prisma client singleton
│   │       └── index.ts            # Standalone Node HTTP server entrypoint
│   └── web/                        # Next.js 15 App Router Frontend
│       └── src/
│           ├── app/                # Pages: / (Chat & Explore), /orders, /admin
│           ├── components/         # ChatPanel, CartPanel, ExploreDrawer, OrdersView, Admin panels, Modals
│           ├── lib/                # API client, dish image & recommendation helpers
│           └── types/              # Frontend TypeScript interfaces
├── packages/
│   └── shared/                     # Shared Zod schemas, guardrails, Haversine ETA & image helpers
│       └── src/
│           ├── index.ts
│           ├── dishImages.ts
│           └── guardrails.test.ts
├── data/
│   └── twiggy_genie_v1/            # 120 restaurants, 3,000 dishes & 40 evaluation intents
├── docs/
│   └── screenshots/                # UI screenshots used in documentation
├── evals/
│   ├── run-evals.ts                # End-to-end LLM evaluation harness
│   └── results/                    # JSON reports (latest.json, targeted.json)
├── scripts/
│   ├── dev.mjs                     # Concurrent API + Web dev launcher with port checks
│   ├── generate-prisma.mjs         # Prisma client generator helper
│   ├── local-evaluation.mjs        # Isolated SQLite test & eval runner
│   └── smoke-web.mjs               # Production web build smoke test
├── ARCHITECTURE.md                 # Detailed system architecture, schema & protocol docs
├── package.json                    # Root npm workspaces & orchestration scripts
├── pnpm-workspace.yaml             # Workspace configuration
├── vercel.json                     # Vercel build, function & rewrite configuration
└── render.yaml                     # Render web service blueprint
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend (`apps/web`)** | Next.js 15.2 (App Router), React 19, Tailwind CSS v4, Lucide Icons |
| **Backend (`apps/server`)** | Express 4, TypeScript, Prisma ORM 6, `bcryptjs`, `express-rate-limit`, Zod |
| **AI & MCP** | Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`), `@modelcontextprotocol/sdk` (Streamable HTTP) |
| **Database** | PostgreSQL (Supabase / Production via `DATABASE_URL` & `DIRECT_URL`), SQLite (Local Eval Harness) |
| **Testing & Evals** | Vitest, Supertest, isolated SQLite evaluation runner (`evals/run-evals.ts`) |

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to both `.env` and `apps/server/.env`:
```bash
cp .env.example .env
cp .env.example apps/server/.env
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (pooler port `6543` in production) |
| `DIRECT_URL` | Direct PostgreSQL connection string (port `5432` for `prisma db push`) |
| `JWT_SECRET` | Secret for signing OAuth payloads / auth tokens |
| `MCP_BASE_URL` | Public or local base URL of the server (default `http://localhost:4000`) |
| `GEMINI_API_KEY` | Google Gemini API key (default model: `gemini-2.5-flash`) |
| `GROQ_API_KEY` | Groq API key (fallback models: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`) |
| `OPENROUTER_API_KEY` | OpenRouter API key (tertiary fallback) |
| `LLM_MODEL` | Optional model override |
| `NEXT_PUBLIC_API_URL` | Backend URL consumed by the Next.js frontend (default `http://localhost:4000`) |

### 3. Initialize & Seed Database
```bash
# Generate Prisma client, push schema, and backfill support tickets
npm run db:setup

# Seed 120 restaurants and 3,000 dishes (skip on existing populated DBs)
npm run seed
```

### 4. Start Development Servers
```bash
# Starts API server (port 4000) and Next.js web app (port 3000)
npm run dev
```

To use custom ports if `3000` or `4000` are occupied:
```powershell
$env:PORT="4001"; $env:WEB_PORT="3001"; npm run dev
```

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Starts `apps/server` (port 4000) and `apps/web` (port 3000) concurrently |
| `npm run dev:server` | Starts only the Express API & MCP server |
| `npm run dev:web` | Starts only the Next.js frontend |
| `npm run build` | Builds `packages/shared`, `apps/server`, and `apps/web` |
| `npm run db:setup` | Generates Prisma client, runs `prisma db push`, and backfills support tickets |
| `npm run seed` | Seeds the database from `data/twiggy_genie_v1/` |
| `npm test` | Runs server unit & integration tests (`vitest run`) |
| `npm test --workspace=packages/shared` | Runs shared guardrail unit tests |
| `npm run test:local` | Runs isolated local functional tests against a temporary SQLite DB |
| `npm run eval:local` | Runs the live LLM agent evaluation suite against an isolated SQLite DB |
| `npm run smoke:web` | Verifies the production Next.js build and static assets |

---

## MCP Integration

### 1. Generate a Test Bearer Token
```bash
curl -X POST http://localhost:4000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500
  }'
```
Response:
```json
{ "token": "twg_..." }
```

### 2. Connect an MCP Client
Point **MCP Inspector**, **Cursor**, **Claude Desktop**, or **ChatGPT** (Streamable HTTP) to:
- **Endpoint**: `http://localhost:4000/mcp` (or `http://localhost:4000/mcp/<token>` for single-URL clients)
- **Authentication**: `Authorization: Bearer <token>`, `x-api-key`, `x-mcp-token`, `?token=<token>`, or OAuth 2.1 + PKCE (`/oauth/authorize` & `/oauth/token`).

---

## Testing & Evaluations

### Unit & Integration Tests
```bash
npm test --workspace=packages/shared
npm test --workspace=apps/server
npm run test:local
```

### Live Agent Evaluation Suite
Requires at least one LLM API key (`GEMINI_API_KEY`, `GROQ_API_KEY`, or `OPENROUTER_API_KEY`):
```bash
npm run eval:local
```
- Uses an isolated SQLite database (`apps/server/generated/local-evaluation.db`) so your main database is untouched.
- Evaluates 25 eligible intents by default from `data/twiggy_genie_v1/intents.json` and writes results to `evals/results/latest.json`.
- **Optional environment flags**:
  - `EVAL_LIMIT=<n>` — Override the number of intents evaluated.
  - `EVAL_IDS=1,2,3` — Run targeted intents (writes to `evals/results/targeted.json`).
  - `EVAL_RESUME=1` — Resume an interrupted run when the code fingerprint is unchanged.
  - `EVAL_INPUT_USD_PER_MILLION` / `EVAL_OUTPUT_USD_PER_MILLION` — Estimate token cost.

### Historical Baseline (20 intents, Groq `openai/gpt-oss-20b`)
| Metric | Result |
|---|---|
| Intents Run | 20 |
| Task Success | 19/20 (95.0%) |
| Constraint Violations | 1 (Intent #13) |
| Avg Tool Calls / Intent | 0.85 |
| Avg / P95 Latency | 5,357 ms / 13,202 ms |
| Est. LLM Cost | \$0.0070 |

---

## Feature Status

| Area | Status | Notes |
|---|---|---|
| **Auth & Onboarding (`/`, `/api/auth/*`)** | Implemented | Email/password signup & login, city/diet/allergen profile onboarding |
| **Genie Streaming AI Agent (`/api/chat/stream`)** | Implemented | Multi-provider fallback (`GEMINI_API_KEY` → `GROQ_API_KEY` → `OPENROUTER_API_KEY`), inline tool traces & dish/order cards |
| **Deterministic Safety Guardrails (`@twiggy/shared`)** | Implemented | `veg`/`jain`/`eggetarian`/`nonveg` filtering, allergen alias blocking, closed-kitchen checks, budget checks, prompt-injection sanitization |
| **Remote MCP Server (`/mcp`, `/oauth/*`)** | Implemented | Streamable HTTP transport, 13 typed tools, `twiggy://profile` resource, OAuth 2.1 + PKCE & Dynamic Client Registration |
| **Automated Eval Contract (`POST /api/eval/token`)** | Implemented | Creates isolated user with requested `diet`, `allergens`, `city`, `budget` and returns MCP bearer `twg_` token |
| **Cart, Two-Step Checkout & Simulated Pay** | Implemented (Simulated Payment) | `preview_order` → `confirmation_id` → `place_order`, `> ₹2,000` high-value gate, simulated UPI/Card payment modal |
| **Live Order Tracking & Admin Console (`/orders`, `/admin`)** | Implemented (Simulated Logistics) | ETA-paced lifecycle simulator (`PLACED` → `DELIVERED`), real-time SSE streams, manual dispatch overrides & support queue |

---

## Test Logins

| Role | Access | Credentials / How to Obtain |
|---|---|---|
| **Demo customer (`/`)** | Genie chat, Explore menus, Cart, Orders, Profile | Seeded by `npm run seed:demo` (or `npm run seed`): `demo@twiggy.app` / `TwiggyDemo2026!` |
| **Admin (`/admin`)** | Dispatch queue, simulator toggle, support tickets, Admin Genie | Sign in with an admin account provisioned for your deployment. The demo customer account does not have admin access. |
| **Customer (`/`)** | Genie chat, Explore menus, Cart, Orders, Profile | Click **Create Account** on `/` (or `POST /api/auth/signup`) to register a fresh user with any city & dietary profile |
| **Automated Eval / MCP Bearer** | `/mcp` & `/api/*` | Call `POST /api/eval/token` with `{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}` |

---

## Deployment

- **Vercel (`vercel.json`)**: Builds the monorepo (`npm run build`), serves `apps/web/.next`, and rewrites `/api/*`, `/mcp`, `/mcp/*`, `/.well-known/*`, and `/oauth/*` to the Express serverless function at [api/index.ts](api/index.ts).
- **Render (`render.yaml`)**: Deploys `apps/server` as a standalone Node web service (`npm run start --workspace=apps/server`).

---

## AI Usage Log

Chronological step-by-step log of prompts, AI-assisted outputs, and verification across the build:

1. **Step 1 — Monorepo, Database Schema & Safety Guardrails**
   - **Prompt**: Scaffold the full-stack Twiggy Genie monorepo (`apps/web`, `apps/server`, `packages/shared`) with Prisma schema, seed script for the 120-restaurant / 3,000-dish dataset, and deterministic diet/allergen/budget/prompt-injection guardrails.
   - **Output & Verification**: Created 12-model `schema.prisma`, `seed.ts`, and `@twiggy/shared` guardrails; verified with `packages/shared` Vitest unit tests.
2. **Step 2 — Commerce API, Genie Streaming Agent & Remote MCP Server**
   - **Prompt**: Implement the Express commerce API, Vercel AI SDK streaming Genie agent (with multi-provider fallback), Streamable HTTP `/mcp` server (13 tools + `twiggy://profile`), OAuth 2.1 + PKCE + CIMD (`/oauth/*`), and `POST /api/eval/token`.
   - **Output & Verification**: Built `apps/server/src/agent/`, `apps/server/src/mcp/`, and `apps/server/src/services/`; verified against `evals/run-evals.ts` and `npm test --workspace=apps/server`.
3. **Step 3 — Next.js 15 Web App, Explore Drawer, Live Orders & Admin Dispatch**
   - **Prompt**: Build the customer workspace (`/`), Explore drawer + AI chat popup, simulated payment modal, live SSE order tracking (`/orders`), and Admin dispatch/support console (`/admin`).
   - **Output & Verification**: Implemented App Router pages and components in `apps/web/src/`; verified with `tsc --noEmit` and `npm run smoke:web`.
4. **Step 4 — Brand Logo Replacement & Asset Placement**
   - **Prompt**: Replace the old flame-cloche logo across all areas with the new Twiggy mascot logo (`1.png` / `2.png`) and move assets to their proper locations.
   - **Output & Verification**: Cropped and exported `apps/web/public/logo.png` (`512×512` transparent) and `apps/web/src/app/icon.png` (`64×64` white-backed favicon), updated `Header`, `AuthScreen`, and `ChatPanel`, and removed temporary source files.
5. **Step 5 — Distinct Restaurant/Shop vs. Dish Photos**
   - **Prompt**: Use separate shop/restaurant photos for restaurants and accurate food photos for dishes, fixing duplicate/wrong fallbacks (e.g., chapathi showing for idli).
   - **Output & Verification**: Replaced rate-limited Wikimedia redirects in `packages/shared/src/dishImages.ts` with 17 direct Unsplash shop photos and 36 direct Unsplash/Pexels dish photos; verified `0` overlap across all 120 restaurants and 3,000 dishes.
6. **Step 6 — Vibrant Login Poster Redesign & Unified App/OAuth/Admin Theming**
   - **Prompt**: Set the uploaded chili photo as the single static login background, remove the old slideshow, brighten text, reduce shadows, enlarge logo icons, apply a stylish poster display font (`Syne`), and unify the same vibrant theming across the OAuth 2.1 page and Admin panel.
   - **Output & Verification**: Added `/login-bg.jpg`, loaded `Syne` in `layout.tsx`, updated `globals.css` (`#FF2E43` palette), redesigned `apps/server/src/mcp/oauth.ts` and `apps/web/src/app/admin/page.tsx`, and verified `apps/web` and `oauth.ts` with `tsc --noEmit`.
7. **Step 7 — Submission Readiness Audit & Documentation**
   - **Prompt**: Audit the repository against the submission checklist and fill in missing documentation (`Test Logins`, `Feature Status`, `AI Usage Log`, and `ARCHITECTURE.md` trade-offs).
   - **Output & Verification**: Verified required endpoints, MCP tool names, and clean git history (no secrets), and updated `README.md` and `ARCHITECTURE.md`.
