# Twiggy Genie — Phase 2 Improvement Plan (Light Theme & Business-Ready Polish)

**Objective:** Upgrade Twiggy Genie to a clean, high-contrast **light-themed**, accessible, error-free, business-ready application with zero dummy data, 0-violation evals, and production-grade reliability.

---

## 1. Light Theme Design System (`apps/web/src/app/globals.css`)
- **Canvas & Surfaces:**
  - App background: `#F8F7F4` (warm off-white)
  - Card / Panel surface: `#FFFFFF`
  - Subtle elevated / input surface: `#F3F2EE`
  - Borders: `#E5E2DC`
- **Typography & Contrast (WCAG AA+):**
  - Primary text: `#18181B`
  - Secondary text: `#52525B`
  - Muted metadata: `#71717A`
- **Brand & Semantic Tokens:**
  - Primary CTA: `#EA580C` (hover `#DC4C07`, text `#FFFFFF`)
  - Veg / Safe / Delivered: `#15803D` on `#DCFCE7`
  - Egg / High-Value Warning: `#B45309` on `#FEF3C7`
  - Allergen / Error / Closed: `#B91C1C` on `#FEE2E2`
- **Accessibility & Motion:**
  - Global `focus-visible` ring (`2px solid #EA580C`, `outline-offset: 2px`).
  - `@media (prefers-reduced-motion: reduce)` disabling pulse/scroll animations.
  - Native `<dialog>` backdrop (`rgba(24, 24, 27, 0.45)` + `backdrop-filter: blur(4px)`) with `overscroll-behavior: contain`.

---

## 2. Clean, Business-Ready UI Conversion (`apps/web/src/components/`)
Convert all components to the light-theme palette, remove any filler copy, and ensure real-data-only rendering:
- [ ] **`AuthScreen.tsx`**:
  - Clean light split-screen layout with real dataset metrics (120 restaurants, 3,000 dishes, 6 cities, 8 MCP tools).
  - Remove any placeholder/demo-only wording; clearly label **Instant Profile (Eval/Test Token)**, **Sign In**, and **Create Account**.
- [ ] **`Header.tsx`**:
  - White top bar (`#FFFFFF`) with crisp `#E5E2DC` bottom border, clickable City/Diet/Allergen/Budget summary pill, **Explore Menus**, **MCP Connect**, **Profile**, and **Sign Out** actions.
- [ ] **`ChatPanel.tsx` & `ToolCallCard.tsx`**:
  - Light message bubbles (user: `#EA580C` with white text; Genie: `#FFFFFF` with `#E5E2DC` border).
  - Clean human-readable `ToolCallCard` rows with emerald/red status pills and expandable raw Input/Output JSON.
  - Actionable starter prompts + 1-click **`Yes, Place Order`** button after `preview_order` + Voice Input mic button.
  - Add a dismissible **Connection / Error Banner** if streaming fails or token expires.
- [ ] **`CartPanel.tsx` & `OrderTracker.tsx`**:
  - Crisp white cards with clear itemized totals, ETA, `+/-` quantity controls, >₹2,000 high-value confirmation banner, and 5-stage live SSE order stepper (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`).
- [ ] **`ExploreDrawer.tsx`**:
  - Visual restaurant & menu browser with live search, city/diet/allergen compatibility indicators, and disabled states for closed restaurants or incompatible dishes.
- [ ] **`ProfileModal.tsx` & `McpConnectModal.tsx`**:
  - Light native `<dialog>` modals with accessible labels, keyboard `Esc` / backdrop dismissal, and 1-click copy for `/mcp` URL, Bearer token, and Cursor/Claude Desktop JSON config.

---

## 3. Zero-Error & Zero-Violation Backend Hardening (`apps/server` & `evals`)
- [ ] **Fix Intent #13 & Run Full 25–40 Intent Eval (`M6`)**:
  - Inspect why Intent #13 failed in the 20-intent run, resolve the root cause, and run `npx tsx evals/run-evals.ts --limit=25` with **0 constraint violations**.
- [ ] **Prompt-Injection Red-Team Test (`M5`)**:
  - Add an automated test verifying that poisoned restaurant descriptions in `data/twiggy_genie_v1/restaurants.json` are sanitized and cannot trigger unauthorized tool calls.
- [ ] **Update `README.md`**:
  - Record the final 0-violation M6 eval table and verify zero TypeScript, build, or test errors.

---

## 4. Verification Gate
1. `npm run build` across `packages/shared`, `apps/server`, and `apps/web` → exit `0`.
2. `npm test --workspace=packages/shared` and `npm test --workspace=apps/server` → all tests pass.
3. `npx tsx evals/run-evals.ts --limit=25` → 0 constraint violations.
