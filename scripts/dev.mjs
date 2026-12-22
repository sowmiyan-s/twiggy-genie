import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiPort = Number(process.env.PORT || 4000);
const webPort = Number(process.env.WEB_PORT || 3000);

function available(port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error) => error.code === 'EADDRINUSE' ? resolve(false) : reject(error));
    server.listen(port, () => server.close(() => resolve(true)));
  });
}

if (![apiPort, webPort].every((p) => Number.isInteger(p) && p > 0 && p < 65536) || apiPort === webPort) {
  console.error('Set distinct valid PORT and WEB_PORT values.');
  process.exit(1);
}

const occupied = [];
for (const port of [apiPort, webPort]) if (!(await available(port))) occupied.push(port);
if (occupied.length) {
  console.error(`Port(s) ${occupied.join(', ')} already in use. Use the running app or choose different ports.`);
  console.error('PowerShell example: $env:PORT="4001"; $env:WEB_PORT="3001"; npm run dev');
  process.exit(1);
}

const children = [];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
function launch(args, cwd, env) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit' });
  children.push(child);
  child.on('error', (error) => { console.error(error.message); stop(1); });
  child.on('exit', (code) => { if (!stopping) stop(code ?? 1); });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
console.log(`Starting Twiggy Genie at http://localhost:${webPort} (API ${apiPort})`);
launch([require.resolve('tsx/cli'), 'watch', 'src/index.ts'], path.join(root, 'apps/server'), { PORT: String(apiPort) });
launch([require.resolve('next/dist/bin/next'), 'dev', '-p', String(webPort)], path.join(root, 'apps/web'), {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || `http://localhost:${apiPort}`,
  TWIGGY_NEXT_DIST_DIR: `.next-dev-${webPort}`,
});
