import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const generated = path.join(root, 'apps/server/generated');
fs.mkdirSync(generated, { recursive: true });
const rawArgs = process.argv.slice(2);
const useSupabase = rawArgs.includes('--supabase');
const filteredArgs = rawArgs.filter((a) => a !== '--supabase');

if (useSupabase) {
  const envFile = path.join(root, '.env');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([^#=]+?)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const key = match[1];
      let val = match[2];
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith('file:')) {
    console.error('Set a PostgreSQL DATABASE_URL (and DIRECT_URL) in .env to run with --supabase.');
    process.exit(1);
  }
  const pgSchemaPath = path.join(root, 'apps/server/prisma/schema.prisma');
  const env = { ...process.env, TWIGGY_LOCAL_TEST: '0', EVAL_BASE_URL: '' };
  const runPg = (file, args, cwd = root) => {
    const result = spawnSync(process.execPath, [file, ...args], { cwd, env, stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
  };
  const prismaCli = require.resolve('prisma/build/index.js');
  if (!fs.existsSync(path.join(generated, 'client/index.js'))) {
    runPg(prismaCli, ['generate', '--schema', pgSchemaPath]);
  }
  runPg(prismaCli, ['db', 'push', '--skip-generate', '--schema', pgSchemaPath]);
  const { PrismaClient } = require(path.join(generated, 'client'));
  const db = new PrismaClient();
  try {
    if (await db.restaurant.count() === 0) {
      const data = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data/twiggy_genie_v1', name), 'utf8'));
      await db.restaurant.createMany({ data: data('restaurants.json').map((r) => ({
        id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, description: r.description,
        lat: r.lat, lng: r.lng, rating: r.rating, openHours: r.open_hours, isOpen: r.is_open, priceBand: r.price_band,
      })) });
      const dishes = data('dishes.json');
      for (let i = 0; i < dishes.length; i += 250) {
        await db.dish.createMany({ data: dishes.slice(i, i + 250).map((d) => ({
          id: d.id, restaurantId: d.restaurant_id, name: d.name, vegType: d.veg_type,
          jainFriendly: d.jain_friendly, spiceLevel: d.spice_level, allergens: JSON.stringify(d.allergens ?? []),
          price: d.price, prepMinutes: d.prep_minutes, rating: d.rating,
        })) });
      }
    }
  } finally { await db.$disconnect(); }
  if (filteredArgs[0] === '--eval') runPg(require.resolve('tsx/cli'), ['evals/run-evals.ts', ...filteredArgs.slice(1)]);
  else runPg(require.resolve('vitest/vitest.mjs'), ['run', '--pool=threads', '--poolOptions.threads.singleThread', ...(filteredArgs.length ? filteredArgs : [
    'src/commerceDiscovery.test.ts', 'src/orderFlow.test.ts', 'src/orderConfirmation.test.ts',
    'src/foodCheckout.test.ts', 'src/orderInsights.test.ts', 'src/favoritesSupport.test.ts',
    'src/mcp.stress.test.ts',
  ])], path.join(root, 'apps/server'));
  process.exit(0);
}

const source = fs.readFileSync(path.join(root, 'apps/server/prisma/schema.prisma'), 'utf8');
const schema = source.replace(/provider\s*=\s*"postgresql"/, 'provider = "sqlite"')
  .replace(/output\s*=\s*"[^"]+"/, 'output = "./local-client"')
  .replace(/^\s*(binaryTargets|directUrl)\s*=.*$/gm, '');
const schemaPath = path.join(generated, 'local-schema.prisma');
const marker = path.join(generated, 'local-schema-source.txt');
const databaseName = `local-evaluation-${process.pid}-${Date.now()}.db`;
const env = { ...process.env, DATABASE_URL: `file:./${databaseName}`, TWIGGY_LOCAL_TEST: '1', EVAL_BASE_URL: '' };
const databaseFile = path.join(generated, databaseName);
if (!fs.existsSync(databaseFile)) fs.closeSync(fs.openSync(databaseFile, 'w'));
function run(file, args, cwd = root) {
  const result = spawnSync(process.execPath, [file, ...args], { cwd, env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const prismaCli = require.resolve('prisma/build/index.js');
if (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== schema ||
    !fs.existsSync(path.join(generated, 'local-client/index.js'))) {
  fs.writeFileSync(schemaPath, schema);
  run(prismaCli, ['generate', '--schema', schemaPath]);
  fs.writeFileSync(marker, schema);
}
run(prismaCli, ['db', 'push', '--skip-generate', '--schema', schemaPath]);
process.env.DATABASE_URL = env.DATABASE_URL;
const { PrismaClient } = require(path.join(generated, 'local-client'));
const db = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
try {
  if (await db.restaurant.count() === 0) {
    const data = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data/twiggy_genie_v1', name), 'utf8'));
    await db.restaurant.createMany({ data: data('restaurants.json').map((r) => ({
      id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, description: r.description,
      lat: r.lat, lng: r.lng, rating: r.rating, openHours: r.open_hours, isOpen: r.is_open, priceBand: r.price_band,
    })) });
    const dishes = data('dishes.json');
    for (let i = 0; i < dishes.length; i += 250) {
      await db.dish.createMany({ data: dishes.slice(i, i + 250).map((d) => ({
        id: d.id, restaurantId: d.restaurant_id, name: d.name, vegType: d.veg_type,
        jainFriendly: d.jain_friendly, spiceLevel: d.spice_level, allergens: JSON.stringify(d.allergens ?? []),
        price: d.price, prepMinutes: d.prep_minutes, rating: d.rating,
      })) });
    }
  }
} finally { await db.$disconnect(); }
const args = filteredArgs;
if (args[0] === '--eval') run(require.resolve('tsx/cli'), ['evals/run-evals.ts', ...args.slice(1)]);
else run(require.resolve('vitest/vitest.mjs'), ['run', '--pool=threads', '--poolOptions.threads.singleThread', ...(args.length ? args : [
  'src/commerceDiscovery.test.ts', 'src/orderFlow.test.ts', 'src/orderConfirmation.test.ts',
  'src/foodCheckout.test.ts', 'src/orderInsights.test.ts', 'src/favoritesSupport.test.ts',
  'src/mcp.stress.test.ts',
])], path.join(root, 'apps/server'));
