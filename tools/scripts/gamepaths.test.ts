// The game server's HTTP paths must reach it everywhere: the Cloudflare Worker's GAME_PATHS,
// wrangler's run_worker_first (otherwise Cloudflare serves the client's index.html for them) and
// the Vite dev/preview proxy. A path added to the server but not to the deploy works in `pnpm dev`
// and silently fails on elmhood.com.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gamePaths } from './gamepaths.ts';

const root = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');

test('every game server path is routed by the worker, wrangler and the Vite proxy', () => {
  const p = gamePaths({
    server: read('server/src/server.velt'),
    worker: read('deploy/cloudflare/src/worker.ts'),
    wrangler: read('deploy/cloudflare/wrangler.jsonc'),
    vite: read('apps/client/vite.config.ts'),
  });
  assert.ok(p.server.includes('/ws') && p.server.includes('/health'), `server paths not found: ${p.server}`);
  assert.deepEqual(p.worker, p.server, 'deploy/cloudflare/src/worker.ts GAME_PATHS');
  const all = [...p.server, ...p.workerOwn].sort();
  assert.deepEqual(p.wrangler, all, 'deploy/cloudflare/wrangler.jsonc assets.run_worker_first');
  // the Worker's own paths are answered in dev by a Vite middleware (apps/client/vite.config.ts), not proxied
  assert.deepEqual(p.vite, p.server, 'apps/client/vite.config.ts proxy');
});

test('orders to the game server (the admin page\'s) come only from the Worker itself', () => {
  assert.match(read('server/src/server.velt'), /ORDERS: string = "\/orders"/);
  for (const p of ['deploy/cloudflare/wrangler.jsonc', 'apps/client/vite.config.ts', 'deploy/cloudflare/src/worker.ts']) assert.ok(!/['"]\/orders['"]/.test(read(p)), p);
});

test('a path missing from the deploy is caught', () => {
  const p = gamePaths({
    server: 'if (path === "/ws") {}\nif (path === "/planes") {}',
    worker: "const GAME_PATHS = new Set(['/ws']);",
    wrangler: '"run_worker_first": ["/ws"]',
    vite: "const proxy = {\n    '/ws': {},\n    '/planes': {},\n};",
  });
  assert.deepEqual(p.server, ['/planes', '/ws']);
  assert.notDeepEqual(p.worker, p.server);
  assert.notDeepEqual(p.wrangler, p.server);
  assert.deepEqual(p.vite, p.server);
});
