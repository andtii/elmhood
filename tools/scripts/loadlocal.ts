// A load test against a game server on this computer (docs/design/load-test.md): the leader and the
// groups in this process. For `pnpm load` (load.ts) and the dev server's admin page
// (apps/client/vite.config.ts); on elmhood.com Durable Objects do the same (deploy/cloudflare/src/loadTest.ts).
import { BEAT, GroupHost, Leader, placeOf, type Opened, type TownFile } from '../../packages/load/src/index.ts';
import { ORDER_HEADER, ORDERS_PATH, signOrder } from '../../packages/protocol/src/jointoken.ts';
import type { ServerStats } from '../../packages/protocol/src/serverStats.ts';

/** Nothing but this computer. `players`: the port the test players use, when it isn't the server's own. */
export function localLeader(o: { port: number; players?: number; key: string; town(): TownFile }): Leader {
    const origin = `127.0.0.1:${o.port}`, kept = new Map<string, string>(), hosts = new Map<number, GroupHost>();
    let timer: ReturnType<typeof setInterval> | undefined;
    const open = (to: Opened) => new Promise<{ send(t: string): void; close(): void }>((ok, no) => {
        const ws = new WebSocket(`ws://127.0.0.1:${o.players ?? o.port}/ws`);
        ws.onopen = () => ok({ send: (t) => ws.send(t), close: () => ws.close() });
        ws.onerror = () => no(new Error('no connection'));
        ws.onmessage = (e) => to.text(String(e.data));
        ws.onclose = () => to.over();
    });
    const host = { open, key: o.key, now: () => performance.timeOrigin + performance.now(), town: async () => o.town() };
    const of = (i: number) => hosts.get(i) ?? (hosts.set(i, new GroupHost(host)), hosts.get(i)!);
    const leader: Leader = new Leader({
        now: () => Date.now(),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
        wake: async () => { if (!(await fetch(`http://${origin}/health`)).ok) throw new Error('servern svarar inte'); },
        stats: async () => {
            const r = await fetch(`http://${origin}${ORDERS_PATH}`, { method: 'POST', headers: { [ORDER_HEADER]: await signOrder({ act: 'stats', since: Date.now(), steps: true }, o.key, Math.floor(Date.now() / 1000)) }, signal: AbortSignal.timeout(BEAT) });
            return r.ok ? await r.json() as ServerStats : null;
        },
        start: (i, s) => of(i).start(s),
        beat: async (i, run) => of(i).beat(run),
        stop: async (i) => of(i).stop(),
        place: (run, pid) => placeOf(host, run, pid),
        beats: async (on) => { clearInterval(timer); if (on) timer = setInterval(() => void leader.beat(), BEAT); },
        get: async (k) => (kept.has(k) ? JSON.parse(kept.get(k)!) : undefined),
        put: async (k, v) => { kept.set(k, JSON.stringify(v)); },
        remove: async (k) => { kept.delete(k); },
    });
    return leader;
}
