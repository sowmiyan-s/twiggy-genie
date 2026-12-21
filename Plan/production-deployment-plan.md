# Twiggy Genie — Production Deployment & Launch Plan

## 1. Switch Database from Local SQLite to Neon PostgreSQL
1. Create a free PostgreSQL database on **Neon** (`https://neon.tech`) and copy the pooled `DATABASE_URL`.
2. Update `apps/server/prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Push the schema and seed all 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`):
   ```bash
   npx --workspace=apps/server prisma db push
   npm run seed
   ```

---

## 2. Production Security & Access Hardening (`apps/server`)
- [x] **Lock down CORS:** In `apps/server/src/app.ts`, configure `cors({ origin: process.env.CORS_ORIGIN?.split(',') || '*' })` and set `CORS_ORIGIN` in production to your Vercel frontend URL.
- [x] **Protect `/api/admin/*`:** Require an `x-admin-key` header (matching `process.env.ADMIN_API_KEY`) or an `ADMIN` role on `GET /api/admin/orders`, `POST /api/admin/orders/:id/status`, and `GET /api/admin/orders/stream` before exposing publicly.
- [ ] **Production LLM Quota:** Use a `GEMINI_API_KEY` (or paid Groq/OpenRouter tier) in production env vars so Genie never falls back due to Groq's 100 RPD free-tier cap.
- [x] **Rate Limiting:** Add `express-rate-limit` on `/api/auth/*`, `/api/eval/token`, and `/api/chat*`.

---

## 3. Deploy Backend & `/mcp` Server (Render or Railway)
`apps/server` is a persistent Node.js server (required for Streamable HTTP `/mcp`, SSE live tracking, and the background order simulator).
1. Push your repo to GitHub.
2. On **Render**, create a **Blueprint** or **Web Service** using `render.yaml`:
   - **Build Command:** `npm install && npm run build --workspace=packages/shared && npx --workspace=apps/server prisma generate && npx --workspace=apps/server prisma db push && npm run seed && npm run build --workspace=apps/server`
   - **Start Command:** `npm run start --workspace=apps/server`
   - **Health Check Path:** `/api/health`
3. Set environment variables in Render:
   - `DATABASE_URL` (Neon Postgres URL)
   - `GEMINI_API_KEY` (or `GROQ_API_KEY` / `OPENROUTER_API_KEY`)
   - `JWT_SECRET` (random 32+ char string)
   - `CORS_ORIGIN` (`https://<your-vercel-app>.vercel.app`)
4. Verify live endpoints:
   - `GET https://<your-server>.onrender.com/api/health`
   - `POST https://<your-server>.onrender.com/api/eval/token`
   - `POST https://<your-server>.onrender.com/mcp` (via MCP Inspector)

---

## 4. Deploy Frontend (Vercel)
1. Import the repo into **Vercel** with Root Directory set to `apps/web` (uses `apps/web/vercel.json`).
2. Set environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-server>.onrender.com`
3. Deploy and verify `Quick Start`, `Genie Chat`, `Explore Menu`, `Live Dispatch`, `Notification Center`, and `Connect External AI (MCP)` against the live Render backend.

---

## 5. Final M6 Eval & Public Submission Checklist
- [ ] Run `npx tsx evals/run-evals.ts --limit=25` (or `--limit=40`) against your production LLM key and verify **0 constraint violations**.
- [ ] Update `README.md` with:
  - Live Frontend URL, Live Backend URL, and Live `/mcp` URL
  - Final 25-intent M6 eval results table
  - `POST /api/eval/token` curl instructions
- [ ] Confirm `.env` and `apps/server/.env` are NOT tracked in git (`git status`), and push `main` to a **public** GitHub repository:
  ```bash
  git remote add origin https://github.com/<username>/twiggy-genie.git
  git push -u origin main
  ```
