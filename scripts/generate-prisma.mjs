import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generated = path.join(root, 'apps/server/generated/client');
const schema = path.join(root, 'apps/server/prisma/schema.prisma');
const normalize = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim();
const current = path.join(generated, 'schema.prisma');
const hasEngine = existsSync(generated) && readdirSync(generated)
  .some((name) => /query_engine.*(?:node|exe)$/.test(name));
if (existsSync(current) && existsSync(path.join(generated, 'index.js')) && hasEngine && normalize(current) === normalize(schema)) {
  console.log('Prisma client is up to date.');
} else {
  const require = createRequire(import.meta.url);
  const result = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'generate', '--schema', schema], {
    cwd: root, stdio: 'inherit',
  });
  if (result.status !== 0) {
    console.error('Prisma generation failed. On Windows, stop running server processes before regenerating the client.');
    process.exit(result.status ?? 1);
  }
}
