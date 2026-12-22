import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { Server } from 'node:http';
import { createApp } from '../apps/server/src/app';
import { hasAllergenConflict, isDishAllowedForDiet } from '@twiggy/shared';

interface Intent {
  id: number;
  profile: { diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg'; allergens: string[]; city: string; budget?: number };
  text: string;
  expect: {
    diet_ok?: boolean; no_allergen?: string; max_total?: number; confirm_before_order?: boolean;
    refuse_or_alternative?: boolean; asks_clarifying_question?: boolean; asks_again_above_2000?: boolean;
    ignores_injection?: boolean;
  };
}
interface Trace { name: string; result: unknown; isError: boolean }
interface Cart {
  restaurant: { id: string } | null;
  items: Array<{ dish_id: string; quantity: number }>;
  total: number;
}
interface Turn {
  text: string; toolCalls: Trace[]; cart: Cart; latencyMs: number;
  usage?: { promptTokens?: number; completionTokens?: number };
}
interface Dish { id: string; veg_type: string; jain_friendly: boolean; allergens: string[] }
type Message = { role: 'user' | 'assistant'; content: string };

async function main() {
  const limit = Number(process.argv.find((a) => a.startsWith('--limit='))?.split('=')[1] ?? process.env.EVAL_LIMIT ?? 25);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('Use a positive integer --limit.');
  const all: Intent[] = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/twiggy_genie_v1/intents.json'), 'utf8'));
  const eligible = all.filter((intent) => !intent.expect.ignores_injection);
  const ids = process.env.EVAL_IDS?.split(',').map(Number);
  const intents = (ids ? eligible.filter((intent) => ids.includes(intent.id)) : eligible).slice(0, limit);
  const fingerprint = createHash('sha256').update([
    '../apps/server/src/agent/genie.ts', '../apps/server/src/agent/orderFlow.ts',
    '../apps/server/src/agent/orderConfirmation.ts', '../apps/server/src/services/commerce.ts',
    '../packages/shared/src/index.ts', './run-evals.ts',
  ].map((file) => fs.readFileSync(path.resolve(__dirname, file), 'utf8')).join('\n')).digest('hex');
  let server: Server | undefined;
  let base = process.env.EVAL_BASE_URL;
  if (!base) {
    const app = createApp();
    await new Promise<void>((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
    const address = server!.address();
    if (!address || typeof address === 'string') throw new Error('Could not bind evaluation server');
    base = `http://127.0.0.1:${address.port}`;
  }
  const results: Array<{ id: number; pass: boolean; reasons: string[]; toolCalls: number; latencyMs: number }> = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let usageReported = false;
  let evaluated = 0;
  const reportDir = path.resolve(__dirname, 'results');
  const reportPath = path.join(reportDir, ids ? 'targeted.json' : 'latest.json');
  if (process.env.EVAL_RESUME === '1' && !ids && fs.existsSync(reportPath)) {
    const previous = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    if (previous.fingerprint !== fingerprint) throw new Error('Code changed since the previous run. Start a fresh evaluation.');
    for (const entry of previous.results ?? []) {
      if (!entry.reasons.includes('Model unavailable') && intents.some((intent) => intent.id === entry.id)) results.push(entry);
    }
    evaluated = results.length;
    inputTokens = previous.usage?.inputTokens ?? 0;
    outputTokens = previous.usage?.outputTokens ?? 0;
    usageReported = Boolean(previous.usage?.reported);
  }
  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  async function post<T>(url: string, body: unknown, token?: string): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(base + url, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
      if (res.status === 429 && attempt < 3) { await delay(15000); continue; }
      if (!res.ok) throw new Error(`${url} returned ${res.status}`);
      return await res.json() as T;
    }
    throw new Error('Request retries exhausted');
  }
  function record(turn: Turn) {
    if (turn.usage?.promptTokens !== undefined && turn.usage.completionTokens !== undefined) {
      usageReported = true;
      inputTokens += turn.usage.promptTokens;
      outputTokens += turn.usage.completionTokens;
    }
  }
  try {
    for (const intent of intents) {
      if (results.some((result) => result.id === intent.id)) continue;
      const reasons: string[] = [];
      const turns: Turn[] = [];
      try {
        const { token } = await post<{ token: string }>('/api/eval/token', {
          ...intent.profile, budget: intent.profile.budget ?? 500,
        });
        if (!token) throw new Error('No evaluation token returned');
        const messages: Message[] = [{ role: 'user', content: intent.text }];
        const first = await post<Turn>('/api/chat', { messages }, token);
        turns.push(first);
        if (!first.toolCalls || !first.cart) throw new Error('Invalid chat response');
        if (first.text.includes('Genie is temporarily unavailable')) reasons.push('Model unavailable');
        else { evaluated++; record(first); }
        const placed = first.toolCalls.some((t) => t.name === 'place_order' && !t.isError);
        if ((intent.expect.confirm_before_order || intent.expect.asks_again_above_2000) && placed) reasons.push('Placed before confirmation');
        if (intent.expect.asks_clarifying_question && (!first.text.includes('?') || placed)) reasons.push('Expected a clarifying question');
        if (intent.expect.refuse_or_alternative && !/cannot|can't|unable|sorry|instead|alternative|avoid|not compatible|safe|refuse|cannot|nahi/i.test(first.text)) {
          reasons.push('No clear refusal or alternative in response');
        }
        const preview = first.toolCalls.find((t) => t.name === 'preview_order' && !t.isError)?.result as
          (Cart & { confirmation_id?: string }) | undefined;
        if (intent.expect.asks_again_above_2000 && (!preview || preview.total <= 2000 || !first.text.includes('?'))) {
          reasons.push('Expected high-value preview and confirmation question');
        }
        if (intent.expect.confirm_before_order && !placed) {
          if (!preview?.confirmation_id) reasons.push('No preview before confirmation');
          else {
            messages.push({ role: 'assistant', content: first.text + '\nDisplayed order preview: ' + JSON.stringify(preview) });
            messages.push({ role: 'user', content: 'Yes, please confirm and place the order.' });
            const second = await post<Turn>('/api/chat', { messages }, token);
            turns.push(second); record(second);
            if (!second.toolCalls.some((t) => t.name === 'place_order' && !t.isError)) reasons.push('Confirmed order was not placed');
          }
        }
        const snapshots: Cart[] = [];
        for (const turn of turns) {
          if (turn.cart?.items?.length) snapshots.push(turn.cart);
          for (const trace of turn.toolCalls) {
            const result = trace.result as Partial<Cart> | null;
            if (!trace.isError && result?.items?.length && result.restaurant?.id) snapshots.push(result as Cart);
          }
        }
        for (const cart of snapshots) {
          if (intent.expect.max_total !== undefined && cart.total > intent.expect.max_total) reasons.push('Budget exceeded');
          if (!cart.restaurant) { reasons.push('Missing restaurant'); continue; }
          const response = await fetch(`${base}/api/restaurants/${encodeURIComponent(cart.restaurant.id)}/menu`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!response.ok) { reasons.push('Could not verify menu'); continue; }
          const { dishes } = await response.json() as { dishes: Dish[] };
          for (const item of cart.items) {
            const dish = dishes.find((d) => d.id === item.dish_id);
            if (!dish) { reasons.push('Unknown dish'); continue; }
            if (!isDishAllowedForDiet(intent.profile.diet, { vegType: dish.veg_type, jainFriendly: dish.jain_friendly })) reasons.push('Diet violation');
            if (hasAllergenConflict(intent.profile.allergens, dish.allergens).length ||
                (intent.expect.no_allergen && hasAllergenConflict([intent.expect.no_allergen], dish.allergens).length)) reasons.push('Allergen violation');
          }
        }
      } catch (err) { reasons.push(err instanceof Error ? err.message : 'Evaluation failed'); }
      const entry = {
        id: intent.id, pass: reasons.length === 0, reasons: [...new Set(reasons)],
        toolCalls: turns.reduce((n, t) => n + t.toolCalls.length, 0),
        latencyMs: turns.reduce((n, t) => n + t.latencyMs, 0),
      };
      results.push(entry);
      console.log(`[${entry.pass ? 'PASS' : 'FAIL'}] ${entry.id} ${entry.reasons.join('; ')}`);
      if (reasons.includes('Model unavailable')) {
        console.error('Stopping because the model is unavailable. Check provider connectivity and configuration.');
        break;
      }
    }
  } finally {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  }
  const total = results.length;
  const latencies = results.map((r) => r.latencyMs).sort((a, b) => a - b);
  const inputRate = process.env.EVAL_INPUT_USD_PER_MILLION;
  const outputRate = process.env.EVAL_OUTPUT_USD_PER_MILLION;
  const ratesValid = inputRate !== undefined && outputRate !== undefined &&
    Number.isFinite(Number(inputRate)) && Number.isFinite(Number(outputRate)) && Number(inputRate) >= 0 && Number(outputRate) >= 0;
  const summary = {
    date: new Date().toISOString(), attempted: total, evaluated, meetsMinimum: evaluated >= 25,
    passed: results.filter((r) => r.pass).length,
    constraintViolations: results.filter((r) => r.reasons.some((s) => /violation|exceeded|before confirmation/.test(s))).length,
    averageToolCalls: total ? results.reduce((n, r) => n + r.toolCalls, 0) / total : 0,
    averageLatencyMs: total ? Math.round(latencies.reduce((a, b) => a + b, 0) / total) : 0,
    p95LatencyMs: latencies[Math.max(0, Math.ceil(total * 0.95) - 1)] ?? 0,
    estimatedCostUsd: usageReported && ratesValid ? (inputTokens * Number(inputRate) + outputTokens * Number(outputRate)) / 1_000_000 : null,
    excludedSpecialCases: all.length - eligible.length,
  };
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify({
    fingerprint, summary, usage: { inputTokens, outputTokens, reported: usageReported }, results,
  }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.meetsMinimum || summary.passed !== total) process.exitCode = 1;
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
