// Load tests started from the admin page (docs/design/load-test.md), in Durable Objects of their own:
// one leads (packages/load/src/leader.ts) and keeps the setups and results, the others have some of
// the players each, with real connections to the game through the town's object, as everybody's.
// Only the Worker's admin API and the town's object reach these; with no test under way there is no
// alarm, no connection and nothing running.
import { DurableObject } from 'cloudflare:workers';
import { BEAT, GroupHost, KEPT, Leader, loadApi, loadReport, placeOf, type GroupSpec, type HostIo, type Opened, type Part, type TownFile } from '../../../packages/load/src/index.ts';
import type { LoadAct } from '../../../packages/protocol/src/admin.ts';
import type { ServerStats } from '../../../packages/protocol/src/serverStats.ts';
import { ensureSchema, keepRun } from './players.ts';

/** On a test player's way in: the town's object lets it in only while the server runs, so that a test
 *  never wakes a server that has gone. (Sent by anybody else it does no more than that.) */
export const LOAD_HEADER = 'x-load-test';
/** The town as test players know it, a file of the client build (apps/client/vite.config.ts loadTown). */
export const LOAD_TOWN = '/load-town.json';

/** What a load test needs of the Worker's environment. */
export type LoadEnv = { LOAD?: DurableObjectNamespace<LoadTest>; ASSETS: Fetcher; DB?: D1Database; JOIN_KEY?: string; COMMIT?: string };
/** The town's object, as far as a load test goes. Given by worker.ts, which knows where it stands. */
export type LoadTown = { fetch(r: Request): Promise<Response>; stats(): Promise<ServerStats | null> };
let townOf: (env: LoadEnv) => LoadTown;
export const testsTown = (f: typeof townOf) => { townOf = f; };

const object = (env: LoadEnv, name: string) => env.LOAD!.jurisdiction('eu').getByName(name, { locationHint: 'weur' });
export const loadLeader = (env: LoadEnv) => object(env, 'leader');
const group = (env: LoadEnv, i: number) => object(env, `group-${i}`);

const ORIGIN = 'https://elmhood.com';

export class LoadTest extends DurableObject<LoadEnv> {
    private io: HostIo = {
        key: this.env.JOIN_KEY ?? '',
        now: () => Date.now(),
        town: async () => {
            const r = await this.env.ASSETS.fetch(ORIGIN + LOAD_TOWN);
            if (!r.ok) throw new Error(`${LOAD_TOWN}: ${r.status}`);
            return await r.json<TownFile>();
        },
        open: async (to: Opened) => {
            const r = await townOf(this.env).fetch(new Request(`${ORIGIN}/ws`, { headers: { upgrade: 'websocket', [LOAD_HEADER]: '1' } }));
            const ws = r.webSocket;
            if (!ws) throw new Error(`no connection: ${r.status}`);
            ws.addEventListener('message', (e) => { if (typeof e.data === 'string') to.text(e.data); });
            ws.addEventListener('close', () => to.over());
            ws.addEventListener('error', () => to.over());
            ws.accept();
            return { send: (t) => ws.send(t), close: () => ws.close(1000) };
        },
    };
    private host = new GroupHost(this.io);
    private leader = new Leader({
        now: () => Date.now(),
        sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
        wake: async () => { if (!(await townOf(this.env).fetch(new Request(`${ORIGIN}/health`))).ok) throw new Error('servern svarar inte'); },
        stats: () => townOf(this.env).stats(),
        start: (i, s) => group(this.env, i).startGroup(s),
        beat: (i, run) => group(this.env, i).beatGroup(run),
        stop: (i) => group(this.env, i).stopGroup(),
        place: (run, pid) => placeOf(this.io, run, pid),
        beats: async (on) => { if (on) await this.ctx.storage.setAlarm(Date.now() + BEAT); else await this.ctx.storage.deleteAlarm(); },
        get: (k) => this.ctx.storage.get(k),
        put: (k, v) => this.ctx.storage.put(k, v),
        remove: async (k) => { await this.ctx.storage.delete(k); },
        over: async (run) => {
            const db = this.env.DB;
            if (!db) return;
            await ensureSchema(db);
            await keepRun(db, run.id, run.started, loadReport([run]), KEPT.runs);
        },
    });
    private api = loadApi(this.leader, this.env.COMMIT ?? '');

    // The leader's side: the admin API (worker.ts), and the town's object before it stops the server.

    async view(run?: string): Promise<string> { return JSON.stringify(await this.api.view(run)); }
    act(what: LoadAct, body: Record<string, unknown>) { return this.api.act(what, body); }
    /** The server is about to be stopped: every test player leaves first. */
    halt(): Promise<void> { return this.leader.end('deploy', 'Servern startades om, oftast för en ny version av spelet.'); }

    /** A beat of the test under way. An alarm, so that it goes on also when this object is made anew. */
    override async alarm(): Promise<void> {
        const from = Date.now();
        await this.leader.beat();
        if (await this.leader.active()) await this.ctx.storage.setAlarm(Math.max(Date.now() + 100, from + BEAT));
    }

    // A group's side: the leader alone.

    startGroup(s: GroupSpec): Promise<void> { return this.host.start(s); }
    async beatGroup(run: string): Promise<Part | null> { return this.host.beat(run); }
    async stopGroup(): Promise<void> { this.host.stop(); }
}
