// The Durable Object that owns the game server (deploy/cloudflare/src/worker.ts), with a made-up container and storage: a
// new server gets the rounds the one before played, also when it takes longer to answer than one request waits (issue #990).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import type { GamesSave } from '../../packages/protocol/src/games.ts';

// what Cloudflare gives the Worker
registerHooks({
  resolve: (s, ctx, next) => (s === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(s, ctx)),
});
const { MOVED_KEY } = await import('../../deploy/cloudflare/src/move.ts');
const { GameServer } = await import('../../deploy/cloudflare/src/worker.ts');

const save = (rounds: number): string => JSON.stringify({ v: 1, at: Date.now(), rounds: Array.from({ length: rounds }, () => ({ board: 'nine', host: 'p_a', hostName: 'Ann', hole: 2, turn: 'p_a', wind: null, shelter: 0.5, players: [] })) } satisfies GamesSave);

/** The object with a server that answers from its `slow`th /health on after each start. */
function town(slow: number, build = 'new') {
  const store = new Map<string, unknown>([[MOVED_KEY, { from: 'town', at: 0, keys: 0 }]]), orders: string[] = [];
  const s = { running: false, asked: 0, starts: 0, playing: 0, store, orders };
  const answer = async (url: string, init?: { headers?: Record<string, string>; body?: string }) => {
    const path = new URL(url).pathname;
    if (path === '/health') { if (++s.asked <= slow) throw new Error('not listening'); return new Response('{"ok":true}'); }
    if (path !== '/orders') return new Response('{"trains":[]}');
    if (s.asked <= slow) throw new Error('not listening');
    const order = Object.values(init!.headers!)[0]!, act = /"act":"(\w+)"/.exec(order)?.[1] ?? /"act":"(\w+)"/.exec(Buffer.from(order.split('.')[0]!, 'base64url').toString())?.[1] ?? '?';
    orders.push(act);
    if (act === 'games') return new Response(save(s.playing));
    if (act === 'restore') { s.playing = (JSON.parse(init!.body!) as GamesSave).rounds.length; return new Response(`{"ok":true,"rounds":${s.playing}}`); }
    return new Response('{}', { status: 404 });
  };
  const container = {
    get running() { return s.running; }, images: { base: 'image' },
    start() { s.running = true; s.asked = 0; s.starts++; s.playing = 0; },
    destroy: async () => { s.running = false; }, monitor: () => new Promise(() => {}), setInactivityTimeout: async () => {},
    getTcpPort: () => ({ fetch: (r: string | Request, init?: object) => answer(typeof r === 'string' ? r : r.url, init as never) }),
  };
  const storage = {
    get: async (k: string) => store.get(k), delete: async (k: string) => store.delete(k),
    put: async (k: string | Record<string, unknown>, v?: unknown) => { for (const [a, b] of typeof k === 'string' ? [[k, v] as const] : Object.entries(k)) store.set(a, b); },
    list: async () => new Map(), getAlarm: async () => null, setAlarm: async () => {}, deleteAlarm: async () => {},
  };
  /** The object as it is made anew: after a deploy its memory is gone, its storage and container aren't. */
  const wake = (b = build) => new (GameServer as unknown as new (ctx: object, env: object) => { fetch(r: Request): Promise<Response>; alarm(): Promise<void> })(
    { container, storage, waitUntil: () => {}, id: { jurisdiction: 'eu', name: 'town-eu' } },
    { DB: {}, JOIN_KEY: 'a-key-for-the-test', SERVER_BUILD: b, GAME: { getByName: () => ({}) } });
  return { s, wake };
}
const ask = (o: { fetch(r: Request): Promise<Response> }) => o.fetch(new Request('https://elmhood.com/trains')).then((r) => r.status);

test('the object and its server', async (t) => {
  // half a second between two looks at a server that starts: no need to wait it out here
  const real = globalThis.setTimeout;
  globalThis.setTimeout = ((f: () => void, ms?: number) => real(f, ms === 500 || ms === 250 ? 0 : ms)) as typeof setTimeout;
  t.after(() => { globalThis.setTimeout = real; });

  await t.test('a new build gets the rounds of the one before', async () => {
    const { s, wake } = town(3);
    assert.equal(await ask(wake('old')), 200);
    s.playing = 2;
    assert.equal(await ask(wake('new')), 200);
    assert.deepEqual([s.starts, s.playing], [2, 2]);
  });

  await t.test('also when it takes longer to answer than a request waits', async () => {
    const { s, wake } = town(0);
    assert.equal(await ask(wake('old')), 200);
    s.playing = 2;
    // the new image answers at its 100th question; one request asks 60 times
    const slow = town(100), store = slow.s.store;
    for (const [k, v] of s.store) store.set(k, v);
    slow.s.running = true; slow.s.asked = 1000; slow.s.playing = 2;
    const o = slow.wake('new');
    assert.equal(await ask(o), 503);
    assert.equal(await ask(o), 200);
    assert.deepEqual([slow.s.starts, slow.s.playing], [1, 2]);
    // once: what is played since isn't put back
    slow.s.playing = 1;
    assert.equal(await ask(slow.wake('new')), 200);
    assert.deepEqual([slow.s.starts, slow.s.playing], [1, 1]);
  });

  await t.test('from the last save when the old server went with the old object', async () => {
    const { s, wake } = town(0);
    s.store.set('games', save(2));
    assert.equal(await ask(wake()), 200);
    assert.deepEqual([s.starts, s.playing], [1, 2]);
  });

  await t.test('and when the object itself is made anew meanwhile', async () => {
    const { s, wake } = town(100);
    s.running = true; s.asked = 1000; s.playing = 3; s.store.set('keyFingerprint', 'of the build before');
    assert.equal(await ask(wake()), 503);
    assert.equal(await ask(wake()), 200);
    assert.deepEqual([s.starts, s.playing], [1, 3]);
  });
});
