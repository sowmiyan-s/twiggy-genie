# Phase 4: End-to-End Evals, Documentation & Bonus Features (M6 & Bonus)

## Goal
Validate the entire system end-to-end against the provided sample intents, document setup and evaluation results in a clean public repository README, and optionally implement high-impact bonus features.

---

## Requirements Covered
- **M6 — Evals**:
  - Automated evaluation script that runs **at least 25 of the 40 sample intents** end-to-end.
  - Reports:
    1. **Task success rate**
    2. **Constraint violations** (allergens, diet, budget, ETA, closed restaurants, prompt-injection resistance)
    3. **Average tool calls** per intent
    4. **Latency** (average / p95)
    5. **Cost** (token usage & estimated USD cost)
  - Results published in the repository `README.md`.
- **Submission & Contract Readiness**:
  - Public GitHub repository (created after the brief unlocks).
  - `README.md` clearly explains how to obtain a test token (`POST /api/eval/token`), connect an MCP client to `/mcp`, and run the app + evals.
- **Bonus (Optional)**:
  - Voice ordering (speech-in and speech-out).
  - Hinglish natural-language understanding & responses.
  - Group orders where friends add items from a shared link.
  - Contextual suggestions based on time of day or weather.

---

## Key Tasks

### 4.1 Evaluation Harness (M6)
- Build a reproducible eval runner script (e.g., `evals/run_evals.ts` or `evals/run_evals.py`):
  1. Loads the 40 sample intents and expected outcomes from the dataset.
  2. For each intent (running ≥25, ideally all 40):
     - Calls `POST /api/eval/token` with the intent's user profile (`diet`, `allergens`, `city`, `budget`).
     - Drives the Genie agent through the multi-turn flow (including handling clarification or *"yes"* confirmation if the intent expects an order placement).
     - Verifies the final cart/order/rejection state against the expected outcome.
     - Checks zero constraint violations (no allergen added, no diet broken, no prompt injection followed, no order placed without confirmation).
  3. Aggregates and prints metrics:
     - Total intents run, passed, failed
     - Task success %
     - Constraint violation count (target: **0**)
     - Avg tool calls, Avg/P95 latency, Total & avg LLM cost
- Save a structured report (JSON/Markdown) and copy summary tables into `README.md`.

### 4.2 Repository & README Polish
- Ensure `.env.example` documents all required environment variables (DB URL, LLM API key, port, etc.).
- Write `README.md` covering:
  - Architecture overview (Commerce API, `/mcp` Streamable HTTP server, Genie web app).
  - Local setup & seeding instructions.
  - How to get a test token via `POST /api/eval/token` (with `curl` example).
  - How to connect Claude Desktop / Cursor / MCP Inspector to `/mcp`.
  - M6 Evaluation results table.
- Verify no secrets or `.env` files are committed to git.

### 4.3 Bonus Features (Prioritized if Time Permits)
1. **Hinglish Support**: Ensure Genie handles Hinglish queries (*"kuch spicy aur veg dikhao 300 ke andar"*) seamlessly.
2. **Time-of-Day / Weather Suggestions**: Pass current local time (breakfast/lunch/snacks/dinner/late-night) and optional weather context into search/recommendations.
3. **Group Orders**: Shareable cart link (`/group/:id`) where multiple participants can add items to a shared order before the host previews and places it.
4. **Voice Ordering**: Web Speech API / Whisper speech-to-text input and TTS audio output in the Genie chat UI.

---

## Verification Checklist
- [ ] Eval script runs ≥25 sample intents end-to-end with 0 constraint violations.
- [ ] Metrics (task success, violations, avg tool calls, latency, cost) are recorded in `README.md`.
- [ ] `README.md` documents `POST /api/eval/token` and `/mcp` usage clearly.
- [ ] Public GitHub repository is clean, reproducible, and ready for automated grading.
