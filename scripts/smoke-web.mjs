import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const port = await new Promise((resolve, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const address = server.address();
    server.close(() => resolve(address.port));
  });
});
const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '-p', String(port)], {
  cwd: path.join(root, 'apps/web'), stdio: 'pipe', env: { ...process.env, TWIGGY_NEXT_DIST_DIR: '.next' },
});
let logs = '';
child.stdout.on('data', (data) => { logs += data; });
child.stderr.on('data', (data) => { logs += data; });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
try {
  const base = `http://127.0.0.1:${port}`;
  let response;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null) throw new Error('Next.js exited early');
    try { response = await fetch(base); break; } catch { await delay(500); }
  }
  if (!response?.ok) throw new Error(`Page failed: ${response?.status ?? 'timeout'}`);
  const html = await response.text();
  if (!html.includes('Twiggy Genie')) throw new Error('Page content missing');
  const scripts = [...html.matchAll(/src="([^"]+[.]js(?:[?][^"]*)?)"/g)].map((match) => match[1]);
  if (!scripts.length) throw new Error('No JavaScript assets found');
  for (const script of scripts) {
    const asset = await fetch(new URL(script, base));
    if (!asset.ok) throw new Error(`Asset failed: ${asset.status} ${script}`);
  }
  console.log(`Production page and ${scripts.length} JavaScript assets responded successfully.`);
} catch (error) {
  console.error(error.message, logs);
  process.exitCode = 1;
} finally {
  child.kill();
}
