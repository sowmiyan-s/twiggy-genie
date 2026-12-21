# Twiggy Genie — Customer UX & Logic Fixes Plan

This plan addresses all user-facing workflow, cart safety, mobile navigation, profile, and error-handling flaws identified during the end-to-end app audit.

---

## Phase 1: Safe Cart, Checkout & Reorder Flows
**Goal:** Eliminate accidental cart wipes, unnecessary AI round-trips, and silent API failures.

### 1.1 Direct Checkout from Chat Preview (`ChatPanel.tsx`, `page.tsx`)
- **Problem:** Clicking **"Yes, Place Order"** / **"Yes, Confirm High-Value Order"** in [ChatPanel.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/components/ChatPanel.tsx#L210-L227) sends a text prompt back through the LLM instead of placing the order directly.
- **Fix:**
  - Extract `confirmation_id` and `requires_high_value_confirmation` directly from `previewTrace.result`.
  - Pass an `onConfirmPreviewOrder(confirmationId: string, highValueConfirmed: boolean)` callback from [page.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/app/page.tsx) to `ChatPanel`.
  - Call `twiggyApi.placeOrder(...)` directly, update `orders` and `cart`, push a confirmation message + notification, and persist the thread.

### 1.2 Back-Out Control on Cart Checkout (`CartPanel.tsx`)
- **Problem:** Clicking **Place Order** in [CartPanel.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/components/CartPanel.tsx#L26-L42) enters `confirming` mode with no way to cancel without clearing the cart.
- **Fix:**
  - When `confirming` is `true`, render a **Back / Cancel** button alongside **Confirm Order** that resets `confirming` and `highValueAck` to `false`.

### 1.3 Restaurant-Switch Warning on In-Chat Dish Cards (`page.tsx`, `ChatPanel.tsx`)
- **Problem:** Adding a dish from `InChatDishCards` in [page.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/app/page.tsx#L381-L391) silently clears an existing cart from another restaurant on the server.
- **Fix:**
  - Track `pendingSwitchDish` (dish ID + restaurant name) in `page.tsx` (or `ChatPanel`), matching the pattern in `ExploreDrawer.tsx`.
  - Before calling `addCartItem`, check if `cart?.items.length > 0` and the dish's restaurant differs from `cart.restaurant.id`; if so, show an inline confirmation banner (*"Replace cart from X with Y?"* -> **Keep** / **Replace**).

### 1.4 Safe Reorder Without Destroying Current Cart (`page.tsx`, `OrderTracker.tsx`)
- **Problem:** Clicking **Reorder** in [page.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/app/page.tsx#L478-L488) calls `clearCart` before validating whether the restaurant is open or dishes still match the user's current diet/allergens.
- **Fix:**
  - Fetch `twiggyApi.getMenu(token, order.restaurant.id)` first to verify `restaurant.is_open` and check `compatible_with_profile` for each item in `order.items`.
  - If blocked, show `bannerError` without clearing the existing cart.
  - If `cart.items.length > 0` and from a different restaurant, prompt before replacing.

### 1.5 Error Handling on Cart & Order Actions (`page.tsx`, `OrderTracker.tsx`)
- **Problem:** `onUpdateQty`, `onClear`, and `onCancel` in [page.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/app/page.tsx#L432-L433) lack `.catch()` handlers.
- **Fix:**
  - Wrap all three in `try/catch` (or `.catch()`), surfacing errors in `bannerError` and `pushNotification(..., 'alert')`.
  - Add a two-step inline confirmation on **Cancel** in [OrderTracker.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/components/OrderTracker.tsx#L118-L125) (*"Cancel order?"* -> **Yes** / **No**) to prevent accidental 1-click cancellations.

---

## Phase 2: Multi-Thread Chat, SSE Updates & Mobile Navigation
**Goal:** Make multi-thread chat work seamlessly on mobile and prevent SSE updates from leaking into unrelated threads.

### 2.1 Mobile Chat Thread Switcher (`ChatPanel.tsx`, `ChatThreadsSidebar.tsx`, `page.tsx`)
- **Problem:** [ChatThreadsSidebar.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/components/ChatThreadsSidebar.tsx#L23-L25) is `hidden md:flex`, leaving mobile users unable to switch or delete threads.
- **Fix:**
  - Add a compact thread selector dropdown / slide-over drawer button in the `ChatPanel` top bar on `< md` viewports so mobile users can switch, create, and delete threads.

### 2.2 Clean SSE Order Update Routing (`page.tsx`)
- **Problem:** [page.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/app/page.tsx#L116-L118) appends `**Order Update:** ...` to whichever thread is currently open and never persists it.
- **Fix:**
  - Persist the `Order Update` message to the active thread via `persistThread` *or* track `orderThreadMap` (`orderId -> threadId`) so updates append to and persist in the thread where the order was placed (falling back to notifications + `OrderTracker` if placed via Explore/direct checkout).

---

## Phase 3: Explore Menu & Dish Card Usability
**Goal:** Reduce clicks and explain blocked items clearly.

### 3.1 Sort Controls & Dish Compatibility Reasons (`ExploreDrawer.tsx`)
- **Problem:** `ExploreDrawer` has no sorting, shows no reason when a dish's `Add` button is disabled, and lets users browse a `CLOSED` restaurant's full menu before seeing all buttons disabled.
- **Fix:**
  - Add a sort selector (`Recommended`, `Fastest ETA`, `Highest Rating`).
  - On `CLOSED` restaurant detail views, display a prominent top banner: *"This restaurant is currently closed and not accepting orders."*
  - On incompatible dishes (`compatible_with_profile === false`), display a clear badge/label explaining why (e.g., `Contains allergen` or `Outside your diet`) instead of a silent greyed-out button.

### 3.2 Quick Quantity Controls on Dish Cards (`InChatDishCards.tsx`, `ExploreDrawer.tsx`)
- **Problem:** Adding multiple units of a dish requires repeated `Add` clicks or switching to the Cart panel.
- **Fix:**
  - Pass current `cart` items to `InChatDishCards` and `ExploreDrawer` so any dish already in the cart renders an inline `- qty +` stepper right on the dish card.

---

## Phase 4: Profile, Allergens, Delivery City & Error Recovery
**Goal:** Keep profile settings, delivery city, and error recovery consistent and realistic.

### 4.1 Custom Allergens & Cart Validation in Profile (`ProfileModal.tsx`, `page.tsx`)
- **Problem:** [ProfileModal.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/components/ProfileModal.tsx#L10) only supports 7 hardcoded allergen pills, hiding or blocking custom allergens entered during Quick Start/Signup; changing diet/allergens also leaves incompatible items in the cart.
- **Fix:**
  - Render any custom allergens currently on `profile.allergens` as removable chips, plus a text input + **Add** button for custom allergens.
  - After saving profile changes, re-fetch `twiggyApi.getCart(token)` (and if the user changed `diet` or added `allergens`, warn if existing cart items may now conflict or offer a 1-click **Clear incompatible cart** action).

### 4.2 Clarify "All India" vs Delivery City (`AuthScreen.tsx`, `ProfileModal.tsx`)
- **Problem:** Selecting `All India` makes the UI claim *"Delivering to All India"* and allows cross-city orders with unrealistic ETAs.
- **Fix:**
  - Keep `All India` as an **Explore / Search filter** option in `ExploreDrawer` (or label it `All Cities (Browse)`), while requiring a real delivery city (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`) in `AuthScreen` and `ProfileModal`.

### 4.3 Retryable Error Banner & Order Timestamps (`page.tsx`, `OrderTracker.tsx`)
- **Problem:** `bannerError` in [page.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/app/page.tsx#L296-L312) only has `Dismiss` (no `Retry`), and `OrderTracker` shows a static ETA without an order timestamp.
- **Fix:**
  - Store an optional `retryAction` alongside `bannerError` so failed `getCart`, `getOrders`, or SSE reconnects show a **Retry** button next to **Dismiss**.
  - Display formatted `createdAt` time (e.g., `Placed at 6:45 PM`) on each card in [OrderTracker.tsx](file:///d:/PROJECTS/TWILL/apps/web/src/components/OrderTracker.tsx).

---

## Verification Checklist
- [ ] `npm test --workspace=packages/shared` passes (all guardrail tests green)
- [ ] `npm test --workspace=apps/server` passes (all API & MCP tests green)
- [ ] `npm run build` succeeds across `packages/shared`, `apps/server`, and `apps/web`
- [ ] Manual smoke test:
  1. Direct checkout from `ChatPanel` preview button & `CartPanel` cancel-confirm flow
  2. Restaurant-switch warning on both `InChatDishCards` and `ExploreDrawer`
  3. Safe `Reorder` when a restaurant is closed or diet changed
  4. Mobile viewport thread switching + custom allergen add/remove in `ProfileModal`
