# Twiggy Genie — Forward Deployed Engineer (FDE) Master Redesign Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Twiggy Genie from a working prototype into a flagship, production-ready AI food-ordering product with a modular, appetizing UI, interactive in-chat commerce cards, 0-violation 25+/40-intent evals, and 1-click cloud hosting.

**Architecture:** Split the monolithic `apps/web/src/app/page.tsx` into focused UI modules (Navigation/Profile, Genie Chat with Rich Tool & Dish Cards, Interactive Browse/Cart Drawer, Live 5-Step Order Tracker, and MCP Developer Connect Modal), harden the backend agent & M6 evals to 0 constraint violations, and add deployment manifests for Render/Railway + Vercel + Neon.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS v4, Lucide React, Express + `@modelcontextprotocol/sdk` (Streamable HTTP `/mcp`), Vercel AI SDK (`ai`), Prisma (SQLite dev / PostgreSQL prod), Vitest.

---

## Global Constraints
- Preserve all dataset IDs (`R001`–`R120`, `D0001`–`D3000`) and the `POST /api/eval/token` + `/mcp` bearer-token contract.
- Keep all M5 guardrails enforced in backend code (`guardrails` / `commerce.ts`), never only in prompts.
- Every UI component must stay focused (<200 lines per file) with zero duplicate API/fetch logic.

## Review Focus
1. **Intent #13 & 40-Intent Eval Edge Cases:** Ensure 0 constraint violations across all 40 dataset intents (especially budget, >₹2,000 confirmation, Jain/eggetarian/allergen edge cases, and prompt-injection descriptions).
2. **Mobile & Narrow Viewport Layout:** Chat, Live Cart, and Order Tracker must remain usable on mobile/tablet via tab/drawer switching without overflowing.
3. **Stream Interruption & Auth Expiry:** Expired Bearer tokens or mid-stream LLM errors must surface a clear recovery action (re-auth / retry) instead of silent failure.
4. **High-Value (>₹2,000) & Closed Restaurant UX:** Visual warning banners and disabled/blocked states must match backend enforcement.
5. **External MCP Client Onboarding:** Judges/users must be able to copy their Bearer token and `/mcp` config for Claude Desktop / Cursor / MCP Inspector in one click from the UI.

---

## Workstream 1: UI/UX Complete Redesign (`apps/web`)

### Visual Direction: "Warm Culinary + Crisp AI Studio"
- Replace the generic dark-slate monolith with a high-craft culinary-tech palette:
  - **Surface:** Deep warm charcoal (`#0F0E0D`) & elevated card surfaces (`#181614`) with subtle warm borders (`#2A2622`), OR crisp light/warm-cream mode toggle.
  - **Brand Accent:** Twiggy Saffron-Orange (`#FF6B2C`) for primary actions, Fresh Mint (`#22C55E`) for veg/safe indicators, Crimson (`#EF4444`) for allergens/errors, and Gold (`#F59E0B`) for ratings & >₹2,000 alerts.
  - **Dietary Badges:** Authentic Indian food-app symbols (green square-dot for `veg`, yellow/brown for `egg`, red for `nonveg`, lotus/leaf badge for `Jain`).

### Modular Component Architecture (`apps/web/src/`)
- [ ] **Task 1.1: Shared API Client & Types (`src/lib/api.ts`, `src/types/twiggy.ts`)**
  - Centralize all `fetch` calls, Bearer token headers, and TypeScript interfaces (`UserProfile`, `CartState`, `OrderState`, `ToolCallTrace`, `Restaurant`, `Dish`).
- [ ] **Task 1.2: Auth & Onboarding Screen (`src/components/AuthScreen.tsx`)**
  - Split-screen hero: left side showcases Twiggy Genie's 6-city MCP capabilities & sample prompts; right side offers Quick Test Profile, Sign In, and Sign Up.
- [ ] **Task 1.3: Top Bar, Profile Editor & MCP Connect Modal (`src/components/Header.tsx`, `src/components/ProfileModal.tsx`, `src/components/McpConnectModal.tsx`)**
  - `ProfileModal`: Edit city, delivery address, diet, allergens (chip picker), and default budget via `PUT /api/profile`.
  - `McpConnectModal`: Displays live `/mcp` endpoint URL, copyable Bearer token, and ready-to-paste JSON config for Cursor / Claude Desktop / MCP Inspector.
- [ ] **Task 1.4: Rich Genie Chat & Human-Readable Tool Trace (`src/components/ChatPanel.tsx`, `src/components/ToolTraceCard.tsx`)**
  - Replace raw JSON tool logs with human-readable status pills (e.g., *"Searched Bengaluru · found 5 veg spots under ₹300"*, *"Added Mysore Masala Dosa ×1"*) with an expandable raw-JSON toggle.
  - Render **interactive quick-action chips** after `preview_order` (e.g., `[Yes, Place Order]` / `[Cancel]`) so users can confirm with one click or by typing `"yes"`.
  - Add **Voice Input (Bonus)** mic button using browser Web Speech API (`SpeechRecognition`) and Hinglish starter chips.
- [ ] **Task 1.5: Live Cart & 5-Step Order Tracker (`src/components/CartPanel.tsx`, `src/components/OrderTracker.tsx`)**
  - `CartPanel`: Restaurant header, ETA pill, item +/- controls, >₹2,000 confirmation alert, and a 1-click **"Preview Order"** button.
  - `OrderTracker`: Visual 5-step progress bar (`PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED`) updated live via SSE (`GET /api/orders/stream`), with Cancel button while cancellable.
- [ ] **Task 1.6: Restaurant Explorer Tab (`src/components/ExploreDrawer.tsx`)**
  - Allow users to also browse restaurants & menus visually (filtered automatically by their diet/allergen profile) and add dishes directly to the same cart Genie uses.

---

## Workstream 2: Agent & Guardrail Hardening (`apps/server` & `evals`)

- [ ] **Task 2.1: Diagnose & Fix Intent #13 + Run Full 40-Intent Eval (`M6`)**
  - Inspect why Intent #13 triggered a constraint violation in `evals/run-evals.ts`, fix the root cause (system prompt or eval assertion), and run `--limit=40` to achieve **0 constraint violations**.
- [ ] **Task 2.2: Prompt-Injection Red-Team Test (`M5`)**
  - Add an automated test in `apps/server/src/` that queries the actual prompt-injected restaurants in `data/twiggy_genie_v1/restaurants.json` and verifies `sanitizeUntrustedText` + code guardrails prevent unauthorized actions.
- [ ] **Task 2.3: Time-of-Day Context & Hinglish Support (Bonus)**
  - Pass local IST mealtime context (breakfast / lunch / evening snacks / dinner / late-night) into `buildSystemPrompt` in `genie.ts` and support Hinglish queries seamlessly.

---

## Workstream 3: Production Hosting & Deployment

- [ ] **Task 3.1: Dual-DB Ready Prisma Config & Deployment Manifests**
  - Add `render.yaml` (for `apps/server` persistent Node service hosting `/api/*`, `/mcp`, SSE, and the order simulator) and `apps/web/vercel.json` (for Next.js frontend).
  - Document exact Neon Postgres + Render + Vercel deployment steps in `README.md`.
- [ ] **Task 3.2: Final Verification & M6 Table Update**
  - Run `npm test`, `npm run build`, and `npx tsx evals/run-evals.ts --limit=25` (or `40`), and publish the final 0-violation metrics table in `README.md`.
