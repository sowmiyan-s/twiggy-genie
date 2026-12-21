# Twiggy Genie — Overview, Mission & Architecture

## 1. Mission & Goal
Build **Twiggy Genie**, an end-to-end AI food ordering platform across 6 Indian cities that exposes Twiggy's catalogue, cart, and order lifecycle over **Model Context Protocol (MCP)** so any MCP-capable assistant (Claude, ChatGPT, Gemini, Cursor) — as well as Twiggy's own **Genie** web agent — can safely and accurately order food from natural language.

Example target experience:
> *"Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian"*

The system must fulfill this accurately, enforce dietary/allergen/budget constraints in **code** (not just prompts), resist prompt injections embedded in restaurant data, and pass automated end-to-end evaluations.

---

## 2. Three-Piece Architecture

1. **Twiggy Commerce Backend (API + DB + Simulator)**
   - Manages users, profiles (address, diet, allergens, default budget), restaurants, menus, carts, orders, and an asynchronous order-status simulator.
   - Seeded from the official dataset (`1797832421911-twiggy_genie_v1.zip`: 120 restaurants, 3,000 dishes, 40 sample intents).
   - Exposes `POST /api/eval/token` for automated test provisioning.

2. **Twiggy MCP Server (Remote Streamable HTTP)**
   - Mounted at `/mcp` with per-user Bearer token authentication.
   - Exposes 8 typed MCP tools:
     - `search_restaurants`
     - `get_menu`
     - `add_to_cart`
     - `view_cart`
     - `preview_order` (returns a time-limited `confirmation_id`)
     - `place_order` (requires a valid, unexpired `confirmation_id`)
     - `track_order`
     - `cancel_order`
   - Enforces hard code-level guardrails (M5) on every mutation.

3. **Genie Web App (Frontend + Web Agent)**
   - Streaming chat interface with visible tool-call trace (G1) and a live cart panel.
   - Powered by an LLM agent that connects to the **same MCP tools** (M4).
   - Supports multi-turn refinement, single clarifying question on ambiguity, mandatory cart preview + explicit confirmation, preference memory (G2), and live order tracking updates via SSE/WebSocket (G3).

---

## 3. Suggested Tech Stack
| Layer | Options |
|---|---|
| **Frontend** | Next.js or React |
| **Backend API** | Node (Express / NestJS) or Python (FastAPI) |
| **Database** | Postgres (Neon / Supabase) or MongoDB |
| **MCP Server** | Official MCP TypeScript SDK or Python SDK (Streamable HTTP) |
| **Agent Framework** | Vercel AI SDK, LangGraph, OpenAI Agents SDK, or Mastra |
| **LLM** | Any tool-calling LLM (Gemini, Groq, OpenRouter) |

---

## 4. Required Automated Test Contract
Our implementation must strictly satisfy the evaluation contract:
- **Test Token Endpoint**: `POST /api/eval/token`
  - Request body:
    ```json
    {
      "diet": "veg | jain | eggetarian | nonveg",
      "allergens": ["..."],
      "city": "...",
      "budget": 500
    }
    ```
  - Behavior: Creates a fresh user with that profile and returns `{"token": "..."}`, usable directly as the MCP `Authorization: Bearer <token>` header.
- **MCP Endpoint**: `/mcp` (Streamable HTTP) authenticated per user via Bearer token.
- **Repository**: Public GitHub repository created after the brief unlocks, with README documenting how to obtain a test token and eval results.

---

## 5. Phase Roadmap
- **[Phase 1: Dataset & Commerce API](./phase-1-dataset-and-commerce-api.md)** — Dataset ingestion, DB schema, Auth & Profile (M1), Commerce API & Order Simulator (M2), `/api/eval/token`.
- **[Phase 2: MCP Server & Code Guardrails](./phase-2-mcp-server-and-guardrails.md)** — Remote Streamable HTTP `/mcp` server (M3), 8 typed tools, confirmation-id flow, hard code-level guardrails & prompt-injection defense (M5).
- **[Phase 3: Genie Agent & Web App](./phase-3-genie-web-agent-and-ui.md)** — Multi-turn Genie agent (M4), streaming chat + tool-call trace (G1) + live cart panel, preference memory (G2), live order tracking (G3).
- **[Phase 4: Evals, Documentation & Bonus](./phase-4-evals-polish-and-bonus.md)** — End-to-end eval harness for ≥25 intents (M6), README & repo polish, optional Bonus features.
