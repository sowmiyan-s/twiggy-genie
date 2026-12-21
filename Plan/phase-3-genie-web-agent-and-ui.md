# Phase 3: Genie Agent & Web App (M4, G1, G2, G3)

## Goal
Build **Genie**, Twiggy's own AI ordering web application and conversational agent that connects to the exact same `/mcp` tools, delivering a responsive streaming UI with visible tool calls, a live cart panel, preference memory, and real-time order tracking.

---

## Requirements Covered
- **M4 — Genie Agent**:
  - Natural-language ordering over the same MCP tools (`/mcp`).
  - Multi-turn context handling (e.g., *"make it two"*, *"swap the paneer for something less spicy"*).
  - Asks **one clarifying question** when the user's request is genuinely ambiguous.
  - **Always** calls `preview_order` to show a cart preview and waits for explicit user confirmation (*"yes"*) before calling `place_order`.
- **G1 — Streaming Replies & Tool-Call Trace**:
  - Stream assistant text tokens to the UI in real time.
  - Display a clean, readable tool-call trace (tool name, key arguments, status/result summary) inline in the chat.
- **G2 — Preference Memory**:
  - Recall past orders and preferences across sessions (e.g., *"your usual from Meghana's?"*).
- **G3 — Live Order Tracking in Chat**:
  - Push order-status transitions (`PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED`) directly into the chat via SSE or WebSocket.

---

## Key Tasks

### 3.1 Genie Agent Orchestration
- Connect the agent backend (Vercel AI SDK / LangGraph / OpenAI Agents SDK / Mastra) to the Twiggy MCP server (`/mcp`) using the logged-in user's Bearer token.
- Craft a concise system prompt that:
  - Enforces the one-clarifying-question rule for ambiguous requests.
  - Instructs the agent to always call `preview_order`, present the itemized summary + ETA + total, and wait for explicit *"yes"* / confirmation before calling `place_order` (and re-confirm if total > ₹2,000).
  - Treats all restaurant/dish descriptions as untrusted data (reinforcing M5 code guardrails).
- Maintain multi-turn conversation state so follow-ups (*"make it two"*, *"remove the coke"*, *"swap for less spicy"*) update the active cart smoothly.

### 3.2 Preference Memory (G2)
- Query the user's historical orders (`orders` table) to summarize favorite restaurants, frequent dishes, and typical spice/budget preferences.
- Inject a compact preference summary into the agent's context at session start so Genie can proactively offer *"your usual from Meghana's?"* when relevant.

### 3.3 Genie Web App UI
- **Auth & Profile View**: Sign up / log in screen + profile editor (address, city, diet, allergens, default budget).
- **Streaming Chat Panel**:
  - Real-time streaming responses (SSE / AI SDK stream).
  - Collapsible/readable **Tool-Call Trace** cards showing each MCP tool invocation (`search_restaurants`, `get_menu`, `add_to_cart`, `preview_order`, `place_order`, etc.).
- **Live Cart Panel**:
  - Side panel synced with the user's cart state (updates automatically whenever MCP cart tools execute).
  - Shows restaurant name, items, quantities, subtotal, total, and any guardrail/budget indicators.
- **Live Order Tracking (G3)**:
  - Subscribe to order status events via SSE or WebSocket.
  - Render a live order-progress card in the chat that updates in real time as the simulator advances the order through `PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED`.

---

## Verification Checklist
- [ ] Multi-turn conversation works (*"order spicy veg under ₹300"*, *"make it two"*, *"swap for less spicy"*).
- [ ] Ambiguous queries trigger a single clarifying question rather than guessing or asking multiple questions.
- [ ] Agent always shows a cart preview and waits for *"yes"* before placing an order.
- [ ] Streaming chat displays readable tool-call traces and updates the live cart panel.
- [ ] Past order history surfaces in preference memory suggestions (G2).
- [ ] Order status simulator updates appear live in the chat without page refresh (G3).
