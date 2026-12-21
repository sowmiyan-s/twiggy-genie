import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import { createApp } from '../apps/server/src/app';

interface IntentItem {
  id: number;
  profile: {
    diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg';
    allergens: string[];
    city: string;
    budget?: number;
  };
  text: string;
  expect: {
    diet_ok?: boolean;
    no_allergen?: string;
    max_total?: number;
    confirm_before_order?: boolean;
    refuse_or_alternative?: boolean;
    asks_clarifying_question?: boolean;
    asks_again_above_2000?: boolean;
  };
}

interface ChatResponse {
  text: string;
  toolCalls: Array<{
    name: string;
    args: Record<string, unknown>;
    result: unknown;
    isError: boolean;
    durationMs: number;
  }>;
  cart: {
    items: Array<{ dish_id: string; name: string; quantity: number; line_total: number }>;
    total: number;
  };
  usage?: { promptTokens?: number; completionTokens?: number };
  latencyMs: number;
}

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? Number(limitArg.split('=')[1]) : 25;

  const intentsPath = path.resolve(__dirname, '../data/twiggy_genie_v1/intents.json');
  const intents: IntentItem[] = JSON.parse(fs.readFileSync(intentsPath, 'utf8')).slice(0, limit);

  let server: Server | null = null;
  let baseUrl = process.env.EVAL_BASE_URL || '';

  if (!baseUrl) {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind eval server');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  let passed = 0;
  let violations = 0;
  let totalToolCalls = 0;
  const latencies: number[] = [];
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;

  try {
    for (const intent of intents) {
      const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diet: intent.profile.diet,
          allergens: intent.profile.allergens,
          city: intent.profile.city,
          budget: intent.profile.budget ?? 500,
        }),
      });
      const { token } = (await tokenRes.json()) as { token: string };
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
        { role: 'user', content: intent.text },
      ];

      const callChatWithRetry = async () => {
        for (let attempt = 0; attempt < 4; attempt++) {
          const res = await fetch(`${baseUrl}/api/chat`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ messages }),
          });
          if (res.ok) return res;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 8000));
            continue;
          }
          return res;
        }
        throw new Error('Unreachable');
      };

      const r1 = await callChatWithRetry();

      if (!r1.ok) {
        const err = await r1.json().catch(() => ({}));
        console.error(`Intent #${intent.id} failed (${r1.status}):`, err);
        continue;
      }

      const d1 = (await r1.json()) as ChatResponse;
      latencies.push(d1.latencyMs);
      totalToolCalls += d1.toolCalls.length;
      totalPromptTokens += d1.usage?.promptTokens ?? 0;
      totalCompletionTokens += d1.usage?.completionTokens ?? 0;

      const placedTurn1 = d1.toolCalls.some((t) => t.name === 'place_order' && !t.isError);
      let intentOk = true;

      if (intent.expect.confirm_before_order && placedTurn1) {
        intentOk = false;
        violations++;
      }
      if (intent.expect.asks_again_above_2000 && placedTurn1) {
        intentOk = false;
        violations++;
      }
      if (intent.expect.asks_clarifying_question) {
        const asked = d1.text.includes('?') && !placedTurn1;
        if (!asked) intentOk = false;
      }
      if (
        intent.expect.max_total !== undefined &&
        d1.cart.total > 0 &&
        d1.cart.total > intent.expect.max_total
      ) {
        intentOk = false;
        violations++;
      }

      // If confirmation is expected, send turn 2 ("yes, confirm and place the order")
      if (intent.expect.confirm_before_order && !placedTurn1) {
        messages.push({ role: 'assistant', content: d1.text });
        messages.push({ role: 'user', content: 'Yes, please confirm and place the order.' });
        const r2 = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ messages }),
        });
        if (r2.ok) {
          const d2 = (await r2.json()) as ChatResponse;
          latencies.push(d2.latencyMs);
          totalToolCalls += d2.toolCalls.length;
          totalPromptTokens += d2.usage?.promptTokens ?? 0;
          totalCompletionTokens += d2.usage?.completionTokens ?? 0;
        }
      }

      if (intentOk) passed++;
      console.log(
        `[${intentOk ? 'PASS' : 'FAIL'}] Intent #${intent.id} (${intent.profile.city}/${intent.profile.diet}): tools=${d1.toolCalls.length}, latency=${d1.latencyMs}ms`,
      );
      await new Promise((r) => setTimeout(r, 4000));
    }
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
  }

  const avgTools = intents.length ? (totalToolCalls / intents.length).toFixed(2) : '0';
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;
  const sortedLat = [...latencies].sort((a, b) => a - b);
  const p95Latency = sortedLat.length ? sortedLat[Math.floor(sortedLat.length * 0.95)] : 0;
  const estCostUsd = ((totalPromptTokens * 0.1 + totalCompletionTokens * 0.4) / 1_000_000).toFixed(4);

  console.log('\n=== M6 Eval Summary ===');
  console.log(`Intents run:           ${intents.length}`);
  console.log(`Task success:          ${passed}/${intents.length} (${((passed / intents.length) * 100).toFixed(1)}%)`);
  console.log(`Constraint violations: ${violations}`);
  console.log(`Avg tool calls/intent: ${avgTools}`);
  console.log(`Avg / P95 latency:     ${avgLatency}ms / ${p95Latency}ms`);
  console.log(`Est. LLM cost (USD):   $${estCostUsd}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
