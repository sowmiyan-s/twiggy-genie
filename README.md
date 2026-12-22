# Twiggy Genie — AI Food Ordering over MCP

Twiggy Genie is a full-stack JavaScript/TypeScript food ordering platform across 6 Indian cities (**Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune**), exposing Twiggy's catalogue, cart, and order lifecycle over **Model Context Protocol (MCP)** alongside **Genie**, Twiggy's own streaming AI web agent.

---

## Architecture

1. **Twiggy Commerce API (`apps/server`)** — Express + Prisma (SQLite locally / PostgreSQL in production), seeded with 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`). Includes an asynchronous order-status simulator (`PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED`) and SSE live tracking (`/api/orders/stream`).
2. **Remote Streamable HTTP MCP Server (`/mcp`)** — Built with `@modelcontextprotocol/sdk`, authenticated per user via `Authorization: Bearer <token>`, exposing 8 typed tools:
   - `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`
   - Enforces **code-level guardrails (M5)**: allergen blocking, strict diet enforcement (`veg`, `jain`, `eggetarian`, `nonveg`), closed-restaurant rejection, unexpired `confirmation_id` from `preview_order`, >₹2,000 high-value re-confirmation, and prompt-injection sanitization.
3. **Genie Web App (`apps/web`)** — Next.js App Router + Tailwind CSS + Vercel AI SDK (`ai`), featuring streaming chat, inline **Tool-Call Trace (`G1`)**, a **Live Cart Panel**, **Preference Memory (`G2`)**, and **Live Order Tracking (`G3`)**.

---

## Quick Start (Local)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
cp .env.example apps/server/.env
# Add GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in .env

# 3. Apply the additive schema and import historical support requests
npm run db:setup
# Seed the catalogue for a new database
npm run seed

# 4. Run tests
npm test --workspace=packages/shared
npm test --workspace=apps/server

# 5. Start backend (port 4000) and frontend (port 3000)
npm run dev
```

For an existing database, stop the app and run `npm run db:setup` before starting the updated app. Skip seeding to preserve existing catalogue data. If the default ports are occupied, set `PORT` and `WEB_PORT` before running `npm run dev`. Development and production builds use separate output directories. After `npm run build`, run `npm run smoke:web` to check the production page and its JavaScript assets.

---

## Automated Test Token & MCP Setup

### Get a Test Bearer Token (`POST /api/eval/token`)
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

### Connect an MCP Client (`/mcp`)
Point MCP Inspector, Cursor, or Claude Desktop (Streamable HTTP) to:
- **URL:** `http://localhost:4000/mcp`
- **Header:** `Authorization: Bearer <token>`

---

## Running Evals (M6)
Set `GEMINI_API_KEY` (or `GROQ_API_KEY` / `OPENROUTER_API_KEY`) in `.env`, then run the isolated evaluation:
```bash
npm run eval:local
```

The local runner uses a separate SQLite database seeded from the supplied catalogue. It calls the configured model provider and may incur charges. It leaves the application database untouched. Reports are written to `evals/results/latest.json`. The default run targets 25 eligible intents. Set `EVAL_LIMIT` to change the count or `EVAL_IDS` to a comma-separated list for a targeted run. A targeted report is written to `evals/results/targeted.json`.

To continue an interrupted run with unchanged code, set `EVAL_RESUME=1` and run the same command. Set `EVAL_INPUT_USD_PER_MILLION` and `EVAL_OUTPUT_USD_PER_MILLION` to the provider's applicable rates to estimate cost. Without rates, cost is reported as unavailable. The runner exits unsuccessfully if fewer than 25 intents were evaluated or any checks fail.

For local functional tests, run `npm run test:local`. The isolated runner requires no model calls for these tests.

### Historical results (20 intents, Groq `openai/gpt-oss-20b`)
| Metric | Result |
|---|---|
| Intents Run | 20 |
| Task Success | 19/20 (95.0%) |
| Constraint Violations | 1 (Intent #13) |
| Avg Tool Calls / Intent | 0.85 |
| Avg / P95 Latency | 5,357 ms / 13,202 ms |
| Est. LLM Cost | \$0.0070 |
