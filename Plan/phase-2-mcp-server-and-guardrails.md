# Phase 2: Remote MCP Server & Code-Level Guardrails (M3 & M5)

## Goal
Expose Twiggy's commerce capabilities as a **remote Streamable HTTP MCP server** at `/mcp` with per-user Bearer authentication, typed schemas, and **hard code-level guardrails** that cannot be bypassed by prompt injection or LLM mistakes.

---

## Requirements Covered
- **M3 — MCP Server**:
  - Remote Streamable HTTP endpoint at `/mcp`.
  - Authenticated per user via `Authorization: Bearer <token>`.
  - Typed input and output schemas for all 8 required tools:
    1. `search_restaurants`
    2. `get_menu`
    3. `add_to_cart`
    4. `view_cart`
    5. `preview_order` (returns a `confirmation_id`)
    6. `place_order` (requires a valid, unexpired `confirmation_id` from `preview_order`)
    7. `track_order`
    8. `cancel_order`
  - Verified against a real MCP client (MCP Inspector, Claude Desktop, or Cursor).
- **M5 — Guardrails in Code (Not Just the Prompt)**:
  - **Allergens**: Never adds a dish containing any of the user's allergens.
  - **Diet**: Never breaks the user's diet (`veg`, `jain`, `eggetarian`, `nonveg`).
  - **High-value gate**: Requires explicit re-confirmation when order total exceeds **₹2,000**.
  - **Prompt injection defense**: Ignores/neutralizes instructions hidden in restaurant or dish descriptions.

---

## Key Tasks

### 2.1 Streamable HTTP MCP Server (`/mcp`)
- Implement using the official MCP SDK (TypeScript or Python) with Streamable HTTP transport.
- Extract and validate the `Authorization: Bearer <token>` header on every MCP request; bind the resolved `user_id` and user profile to the tool execution context.
- Return `401 Unauthorized` for missing/invalid tokens.

### 2.2 Typed MCP Tools (Input & Output Schemas)
- `search_restaurants`: filters (`query`, `cuisine`, `max_price`, `min_rating`, `max_eta_mins`, `spicy`, `open_only`, etc.) → returns matching restaurants with ETA, rating, open status, and matching dish highlights.
- `get_menu`: `restaurant_id` (+ optional filters) → returns dishes with `dish_id`, `price`, `diet_type`, `is_jain_friendly`, `spice_level`, `allergens`, `prep_time_mins`.
- `add_to_cart`: `dish_id`, `quantity` → validates guardrails & restaurant open status before mutating the user's cart; returns updated cart.
- `view_cart`: returns current cart items, subtotal, taxes/fees, total, and ETA.
- `preview_order`: validates cart, checks high-value threshold (>₹2,000 flag), generates a short-lived `confirmation_id` (e.g., 5-minute TTL) tied to the exact `user_id` and cart snapshot hash.
- `place_order`: requires `confirmation_id` (and `high_value_confirmed: true` if total > ₹2,000). **Must fail** if `confirmation_id` is missing, expired, already used, belongs to another user, or if the cart changed since `preview_order`.
- `track_order`: `order_id` → returns current status (`PLACED` .. `DELIVERED`), timeline, and ETA.
- `cancel_order`: `order_id` → cancels if in a cancellable state; returns updated order status.

### 2.3 Code-Level Guardrails (M5)
Implement a dedicated `GuardrailService` invoked inside `add_to_cart`, `preview_order`, and `place_order`:
1. **Allergen Check**: Reject `add_to_cart` (and `place_order`) with a structured error if `dish.allergens` intersects `user.allergens`.
2. **Diet Enforcement**:
   - `veg`: only vegetarian dishes (`veg`).
   - `jain`: only Jain-friendly dishes (`is_jain_friendly === true`).
   - `eggetarian`: `veg` or `eggetarian` dishes.
   - `nonveg`: any dish.
   - Reject violations in code with a clear reason.
3. **> ₹2,000 Confirmation Gate**:
   - If `cart.total > 2000`, `preview_order` flags `requires_high_value_confirmation: true`.
   - `place_order` rejects unless explicitly confirmed above ₹2,000.
4. **Prompt Injection Defense**:
   - Sanitize/strip or structurally isolate untrusted text fields (`restaurant.description`, `dish.description`) before returning them in tool outputs (e.g., strip/escape control patterns or wrap untrusted text in explicit data delimiters, and never allow restaurant text to trigger tool calls).
   - Because guardrails are enforced in backend code, even a compromised LLM cannot add an allergen, break diet, or place an order without a valid `confirmation_id`.

---

## Verification Checklist
- [ ] MCP Inspector / Claude Desktop / Cursor connects to `/mcp` with Bearer token and lists all 8 tools.
- [ ] `place_order` fails without a valid, unexpired `confirmation_id` from `preview_order`.
- [ ] `add_to_cart` blocks dishes with user allergens or incompatible diet even when called directly via MCP Inspector.
- [ ] Orders > ₹2,000 require explicit high-value re-confirmation.
- [ ] Restaurant descriptions with prompt injections do not cause unauthorized tool calls or guardrail bypasses.
