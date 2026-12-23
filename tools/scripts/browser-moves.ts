// What happens while one moves through the town (browser-round.ts stands still): a page that runs along the pavements,
// cycles out of town, drives a taxi, runs into a village, rides a bus and a train and plays a match, and every time its main thread is held longer than 50 ms:
// how long, where, and by which of our functions. All the page complains of is noted as on the round. By hand, never in CI.
//
//   pnpm browser:moves [--no-build] [--only run,bike,car,village,bus,train,jumps,match,walls] [--minutes 5] [--slow 1] [--times 1] [--json <file>]
//
// What it says and what not: the picture's draw calls are skipped, so three.js' own work is in it and the graphics card's is
// not (software WebGL says nothing about a real one). The page's processor is held back `--slow` times (1: this machine's own
// speed; a cloud machine's core is slow by itself, and with 2 an ordinary picture nears 50 ms there), its workers are not. A hold is the thread's own processor time, so a busy machine changes it
// little; what it stood waiting for (the graphics process, a shader) is told apart. Compare runs on one machine only.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { CDPSession, Page } from 'playwright-core';
import { opt } from './args.ts';
import { tell, type Complaints } from './complaints.ts';
import { LocalTown, SLOT, sleep, until } from './localTown.ts';
import { cut, heaviest, inside, linesOf, sourceIn, type Profile, type TraceEvent } from './perf-read.ts';
import { SOFTWARE_GL } from './softwareGl.ts';
import { enterTown, listen } from './townPage.ts';
import { buildWalkNet, readTown, type Roads, type XZ } from './walknet.ts';
import { prepNet, Router } from '../../packages/walk/src/net.ts';
import { withLinks, type LinkFile } from '../../packages/traffic/src/links.ts';

const ROOT = resolve(import.meta.dirname, '..', '..'), OUT = resolve(opt('out') ?? join(ROOT, 'browser-check-out'));
const argv = process.argv.slice(2), ONLY = (opt('only') ?? 'run,bike,car,village,bus,train,jumps,match').split(',');
const SLOW = Number(opt('slow') ?? 1), TIMES = Number(opt('times') ?? 1), MINUTES = Number(opt('minutes') ?? 5), HELD = 50;
const read = <T>(f: string) => JSON.parse(readFileSync(join(ROOT, f), 'utf8')) as T;

type Hold = { trip: string; time: number; /** its own processor time, and how long by the clock (ms) */ cpu: number; clock: number; x: number; z: number; by: string[]; most: [string, number][] };
type P3 = { x: number; y: number; z: number; yaw: number };
type Bus = { ride: { key: string; seat: number }; ui: { main: string; seat: string }; solid: { key: string; x: number; z: number; yaw: number; width: number; doors: [number, number][] }[] };
type Probe = {
    state(): { travelling: boolean; tilesLoaded: number; lightShown: number }; player(): P3 | null;
    go(x: number, z: number, yaw: number): void; turn(yaw: number): void; busSkipTo(s: number): number; bus(): Bus;
    bikes(): { prompt: string; mine: number; slots: number[][] }; taxi(): { mine: { on: boolean }; ui: { prompt: string; road: boolean }; all: { x: number; z: number }[] }; play(a: string, board?: string): void;
    trainRide(press?: boolean): { ride: { id: string }; ui: { main: string; note: string }; stops: unknown[] }; trainDoors(): { id: string; x: number; z: number }[]; addTrain(q: string): void; trains(): (string | number)[][];
};
const ev = <T, A>(page: Page, fn: (e: Probe, a: A) => T, a?: A): Promise<T> =>
    page.evaluate(([src, x]) => (0, eval)(`(${src})`)((window as unknown as { __elmhood: unknown }).__elmhood, x), [fn.toString(), a] as const) as Promise<T>;

const t0 = Date.now(), log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s] ${s}`);
const said: Complaints = new Map(), holds: Hold[] = [], notes: string[] = [];
const spent = new Map<string, number>();
const src = sourceIn((f) => { const map = join(ROOT, 'apps/client/dist/assets', `${f}.map`); return existsSync(map) ? linesOf(JSON.parse(readFileSync(map, 'utf8'))) : null; });

// ---------------------------------------------------------------- the ways

/** Along the pavements and crossings from place to place, as the townsfolk walk. */
function onFoot(places: XZ[]): XZ[] {
    const { roads, tiles, places: shops, opts } = readTown(ROOT), net = prepNet(buildWalkNet(roads, tiles, shops, opts)), router = new Router(net);
    const near = ([x, z]: XZ) => { let b = 0, d = Infinity; for (let i = 0; i < net.n; i++) { const q = Math.hypot(net.x[i]! - x, net.z[i]! - z); if (q < d && net.first[i + 1]! > net.first[i]! + 1) { d = q; b = i; } } return b; };
    return places.slice(1).flatMap((p, i) => { router.begin(near(places[i]!), near(p)); const r = router.go(Infinity, Infinity); if (!r) throw new Error(`no way on foot to ${p}`); return r.map((v): XZ => [net.x[v]!, net.z[v]!]); });
}

/** Along the streets of Älmhult and its links, the shortest way; `town`: another town's (its key). */
function onRoads(from: XZ, to: XZ, town = ''): XZ[] {
    const roads = withLinks(read<Roads>(town ? `town/areas/${town}/roads.gen.json` : 'town/roads.gen.json') as never, town, read<LinkFile>('town/links.gen.json')) as unknown as Roads;
    const at = new Map(roads.nodes.map((n) => [n.id, [n.x, n.z] as XZ])), out = new Map<string, [string, XZ[], number][]>();
    for (const e of roads.edges) if (e.drivable) {
        const len = e.pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - e.pts[i - 1]![0], p[1] - e.pts[i - 1]![1]) : 0), 0);
        for (const [a, b, pts] of [[e.from, e.to, e.pts], [e.to, e.from, [...e.pts].reverse()]] as const) (out.get(a) ?? out.set(a, []).get(a)!).push([b, pts as XZ[], len]);
    }
    const near = (p: XZ) => [...out.keys()].reduce((a, b) => (Math.hypot(at.get(b)![0] - p[0], at.get(b)![1] - p[1]) < Math.hypot(at.get(a)![0] - p[0], at.get(a)![1] - p[1]) ? b : a));
    const a = near(from), goal = near(to), d = new Map([[a, 0]]), came = new Map<string, [string, XZ[]]>(), open = new Set([a]), done = new Set<string>();
    while (open.size) {
        const u = [...open].reduce((p, q) => (d.get(q)! < d.get(p)! ? q : p));
        if (u === goal) break;
        open.delete(u); done.add(u);
        for (const [v, pts, len] of out.get(u)!) if (!done.has(v) && d.get(u)! + len < (d.get(v) ?? Infinity)) { d.set(v, d.get(u)! + len); came.set(v, [u, pts]); open.add(v); }
    }
    const way: XZ[] = [];
    for (let v = goal; v !== a;) { const c = came.get(v); if (!c) throw new Error(`no road to ${to}`); way.unshift(...c[1]); v = c[0]; }
    return way;
}

/** `way` as one drives it: so far to the right of the middle of the road (m). */
const toTheRight = (way: XZ[], m: number): XZ[] => way.map((p, i) => {
    const a = way[Math.max(0, i - 1)]!, b = way[Math.min(way.length - 1, i + 1)]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / d) * m, p[1] + ((b[0] - a[0]) / d) * m];
});

// ---------------------------------------------------------------- measuring

/** Runs `during` with the page's holds noted. */
async function watched(page: Page, browser: CDPSession, cdp: CDPSession, trip: string, during: () => Promise<void>) {
    const events: TraceEvent[] = [], where: [number, number, number][] = [];
    const take = (m: { value: unknown[] }) => { for (const e of m.value as TraceEvent[]) if (e.name === 'thread_name' || (e.name === 'RunTask' && (e.dur ?? 0) > 20_000)) events.push(e); };
    browser.on('Tracing.dataCollected', take);
    await cdp.send('Performance.enable');
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
    await browser.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', '__metadata'], excludedCategories: ['*'] } });
    let on = true;
    const began = Date.now();
    const follow = (async () => {
        while (on) {
            const p = await ev(page, (e) => e.player()).catch(() => null), m = await cdp.send('Performance.getMetrics').catch(() => null);
            if (p && m) where.push([m.metrics.find((x) => x.name === 'Timestamp')!.value * 1e6, p.x, p.z]);
            await sleep(500);
        }
    })();
    try { await during(); } catch (e) { notes.push(`${trip}: ${(e as Error).message.split('\n')[0]}`); log(`${trip}: ${(e as Error).message.split('\n')[0]}`); }
    on = false; await follow;
    const done = new Promise<void>((r) => browser.once('Tracing.tracingComplete', () => r()));
    await browser.send('Tracing.end'); await done; browser.off('Tracing.dataCollected', take);
    const { profile } = await cdp.send('Profiler.stop') as unknown as { profile: Profile & { startTime: number } };
    const seconds = (Date.now() - began) / 1000, far = where.slice(1).reduce((s, p, i) => s + Math.min(100, Math.hypot(p[1] - where[i]![1], p[2] - where[i]![2])), 0);
    spent.set(trip, (spent.get(trip) ?? 0) + seconds);
    // the page's own main thread: the one the profile is of has the most long tasks (one page is open)
    const mains = new Set(events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`)), first = where[0]?.[0] ?? 0, last = where.at(-1)?.[0] ?? Infinity;
    const mine = events.filter((e) => e.name === 'RunTask' && mains.has(`${e.pid}:${e.tid}`) && e.ts > first && e.ts < last && e.dur! > HELD * 1000);
    for (const e of mine) {
        const part = cut(profile, e.ts, e.ts + e.dur!), p = where.reduce((a, b) => (Math.abs(b[0] - e.ts) < Math.abs(a[0] - e.ts) ? b : a));
        holds.push({ trip, time: (e.ts - first) / 1e6, cpu: (e.tdur ?? e.dur!) / 1000, clock: e.dur! / 1000, x: p[1], z: p[2], by: heaviest(part, src), most: inside(part, src).slice(0, 60) });
    }
    if (opt('json')) writeFileSync(opt('json')!, JSON.stringify({ slow: SLOW, spent: [...spent], holds, notes }));
    log(`${trip}: ${seconds.toFixed(0)} s, ${(far / 1000).toFixed(1)} km, ${mine.length} holds over ${HELD} ms, the longest ${Math.max(0, ...mine.map((e) => e.dur! / 1000)).toFixed(0)} ms`);
}

// ---------------------------------------------------------------- moving

/** Follows `way` with `keys` held, for `minutes` at most: a point is reached `reach` metres off. Where something stands in
 *  the way for `patience` looks it jumps on past it, or does what `stuck` does. */
async function follow(page: Page, trip: string, way: XZ[], keys: string[], minutes: number, { reach = 3, patience = 25, stuck }: { reach?: number; patience?: number; stuck?: () => Promise<void> } = {}) {
    for (const k of keys) await page.keyboard.down(k);
    const end = Date.now() + minutes * 60_000;
    let i = 0, still = 0, last: P3 | null = null, jumps = 0;
    try {
        while (i < way.length && Date.now() < end) {
            const p = await ev(page, (e) => e.player());
            if (p) {
                // on to the farthest point close by, so a corner is cut a little and none is gone back to
                for (let k = i; k < Math.min(way.length, i + 12); k++) if (Math.hypot(way[k]![0] - p.x, way[k]![1] - p.z) < reach) i = k + 1;
                if (i >= way.length) break;
                still = last && Math.hypot(p.x - last.x, p.z - last.z) < 0.15 ? still + 1 : 0;
                last = p;
                if (still > patience && stuck) { still = 0; jumps++; await stuck(); continue; }
                if (still > patience) {
                    i = Math.min(way.length - 1, i + 3); still = 0; jumps++;
                    await ev(page, (e, q) => e.go(q[0]!, q[1]!, q[2]!), [way[i]![0], way[i]![1], p.yaw]);
                    await sleep(2500);
                    continue;
                }
                await ev(page, (e, y) => e.turn(y), Math.atan2(-(way[i]![0] - p.x), -(way[i]![1] - p.z)));
            }
            await sleep(120);
        }
    } finally { for (const k of keys) await page.keyboard.up(k); }
    if (jumps) notes.push(`${trip}: something stood in the way ${jumps} times, and it ${stuck ? 'got out of there' : 'jumped on past it'}`);
}

const jump = async (page: Page, x: number, z: number, yaw = 0) => {
    await sleep(1300);
    await ev(page, (e, q) => e.go(q[0]!, q[1]!, q[2]!), [x, z, yaw]);
    await until(`the player at ${x.toFixed(0)}, ${z.toFixed(0)}`, 60_000, () => ev(page, (e, q) => { const p = e.player(); return !e.state().travelling && !!p && Math.hypot(p.x - q[0]!, p.z - q[1]!) < 40; }, [x, z]));
};
/** Until nothing more comes, and then the while the rest takes (the townsfolk's network, the lists). */
async function calm(page: Page, ms = 9000) {
    let last = '', same = 0;
    await until('the ground', 120_000, async () => { const n = await ev(page, (e) => { const s = e.state(); return `${s.tilesLoaded} ${s.lightShown}`; }); same = n === last ? same + 1 : 0; last = n; return same >= 4; }, 700);
    await sleep(ms);
}

const HOME: XZ = [69.2, -51.8];
/** Where each trip begins, what is asked of the page's address, and the trip: `ready` isn't measured. */
type Trip = { at: XZ; query?: Record<string, string>; ready?: (page: Page) => Promise<void>; go: (page: Page) => Promise<void> };
const TRIPS: Record<string, () => Trip> = {
    // the square, Norra Esplanaden, the villas north-east, and over the footbridge's side to Klöxhult
    run: () => { const way = onFoot([HOME, [279, -308], [602, -452], [128, -48], [-1296, 145], [-1625, 1375]]); return { at: way[0]!, go: (p) => follow(p, 'run', way, ['KeyW', 'ShiftLeft'], MINUTES) }; },
    // a short one for before and after: from the square past the pubs to Folkets Hus, where most pictures are painted
    walls: () => { const way = onFoot([HOME, [279, -308], [389, -660], [330, -600]]); return { at: way[0]!, go: (p) => follow(p, 'walls', way, ['KeyW', 'ShiftLeft'], MINUTES) }; },
    // from the station out on the road to Diö
    bike: () => {
        const way = onRoads(HOME, [2840, -6368]);
        return { at: HOME, ready: async (p) => {
            const s = await ev(p, (e) => { const me = e.player()!; return e.bikes().slots.sort((a, b) => Math.hypot(a[1]! - me.x, a[3]! - me.z) - Math.hypot(b[1]! - me.x, b[3]! - me.z))[0]!; });
            await jump(p, s[1]! + 1, s[3]! + 1);
            await until('"Cykla"', 15_000, () => ev(p, (e) => e.bikes().prompt === 'take'));
            await p.keyboard.press('KeyX');
            await until('to be on a bicycle', 10_000, () => ev(p, (e) => e.bikes().mine > 0));
        }, go: (p) => follow(p, 'bike', way, ['KeyW', 'ShiftLeft'], MINUTES) };
    },
    // a taxi from the station past Norra Esplanaden to the villas north-east, and out on the road to Diö
    car: () => {
        const stops: XZ[] = [HOME, [602, -452], [2840, -6368]], way = toTheRight(stops.slice(1).flatMap((to, i) => onRoads(stops[i]!, to)), 1.7);
        return { at: HOME, ready: async (p) => {
            const t = await until('a taxi in the rank', 15_000, () => ev(p, (e) => e.taxi().all[0]));
            await jump(p, t.x + 1.8, t.z + 1.8);
            await until('"Kör taxi"', 15_000, () => ev(p, (e) => e.taxi().ui.prompt === 'in'));
            await p.keyboard.press('KeyX');
            await until('to be in it', 10_000, () => ev(p, (e) => e.taxi().mine.on));
        // (it waits for people and trains: ten seconds of that is no fault)
        }, go: (p) => follow(p, 'car', way, ['KeyW'], MINUTES, { reach: 7, patience: 85, stuck: async () => { if (await ev(p, (e) => e.taxi().ui.road)) await p.keyboard.press('KeyR'); else { await p.keyboard.up('KeyW'); await p.keyboard.down('KeyS'); await sleep(1500); await p.keyboard.up('KeyS'); await p.keyboard.down('KeyW'); } } }) };
    },
    // from the light ground south of Hallaryd into the village and on through it
    village: () => { const way = [...onRoads([-15291, 5930], [-15600, 7078], 'hallaryd'), ...onRoads([-15600, 7078], [-14784, 7709], 'hallaryd')]; return { at: way[0]!, go: (p) => follow(p, 'village', way, ['KeyW', 'ShiftLeft'], MINUTES) }; },
    // the first bus of a morning after eleven from Älmhult station to Eneryda, as far as the minutes go
    bus: () => {
        const l = read<{ stops: { name: string; x: number; z: number }[]; trips: { svc: number; c: number[] }[] }>('town/bus-lines/123-157.json');
        const s = l.trips.filter((q) => q.svc === 0 && q.c[0]! >= 0 && l.stops[q.c[0]!]!.name === 'Älmhult station' && q.c[2]! > 11 * 3600).sort((q, r) => q.c[2]! - r.c[2]!)[0]!, b = { ...l.stops[s.c[0]!]!, dep: s.c[2]! };
        return { at: [b.x + 4, b.z + 4], query: { buses: ((b.dep - 75) / 3600).toFixed(5) }, ready: async (p) => {
            const mine = await until('the bus at its stop, solid', 90_000, () => ev(p, (e, q) => e.bus().solid.filter((o) => Math.hypot(o.x - q[0]!, o.z - q[1]!) < 20)[0], [b.x, b.z]));
            const c = Math.cos(mine.yaw), sn = Math.sin(mine.yaw), dz = (mine.doors[0]![0] + mine.doors[0]![1]) / 2, dx = mine.width / 2 + 1;
            await jump(p, mine.x + dx * c + dz * sn, mine.z - dx * sn + dz * c, mine.yaw - Math.PI / 2);
            await until('"Stig på"', 20_000, () => ev(p, (e) => e.bus().ui.main === 'on'));
            await p.keyboard.press('KeyX');
            await until('to be in it', 10_000, () => ev(p, (e) => !!e.bus().ride.key));
            await until('"Sätt dig"', 10_000, () => ev(p, (e) => e.bus().ui.seat === 'sit'));
            await p.keyboard.press('KeyZ');
        }, go: async (p) => { const end = Date.now() + MINUTES * 60_000; await until('the bus to arrive', MINUTES * 60_000 + 5000, async () => Date.now() > end || !(await ev(p, (e) => e.bus().ride.key)), 1000); } };
    },
    // a train that goes on to another town with ground: the sample's timetable (protocol trainSample.ts) has one to Diö every
    // other hour, five past an odd one by winter time, so it is ridden only when that is near
    train: () => ({ at: [6.9, 5.3], ready: async (p) => {
        const two = 2 * 3600_000, wait = ((5 * 60_000 - Date.now()) % two + two) % two / 60_000;
        if (wait > 40) throw new Error(`the next train to Diö comes in ${wait.toFixed(0)} min: try again then`);
        log(`waiting ${wait.toFixed(0)} min for the train to Diö`);
        const tried = new Set<string>();
        await until('a train to ride', 40 * 60_000, async () => {
            const door = (await ev(p, (e) => e.trainDoors())).find((q) => !tried.has(q.id));
            if (!door) return false;
            tried.add(door.id);
            await jump(p, door.x, door.z);
            for (let i = 0; i < 8; i++) { if (await ev(p, (e) => e.trainRide().ui.main === 'on')) { await ev(p, (e) => { e.trainRide(true); }); await sleep(2000); break; } await sleep(500); }
            const r = await ev(p, (e) => ({ id: e.trainRide().ride.id, stops: e.trainRide().stops.length, note: e.trainRide().ui.note }));
            log(`train ${door.id}: ${r.id ? `aboard, ${r.stops} stops` : 'not to ride'} ${r.note}`);
            return !!r.id && r.stops > 1;
        }, 1000);
    }, go: async (p) => { const end = Date.now() + MINUTES * 60_000; await until('the train to arrive', MINUTES * 60_000 + 5000, async () => Date.now() > end || !(await ev(p, (e) => e.trainRide().ride.id)), 1000); } }),
    // from town to town by the map
    jumps: () => ({ at: HOME, go: async (p) => { for (const [x, z] of [[4760, -9160], [7920, -12490], [12550, -16878], [-11200, 150], [19600, 2510], HOME, [602, -452], [-1625, 1375], HOME] as XZ[]) { await jump(p, x, z); await calm(p, 3000); } } }),
    // a football match against the computer
    match: () => ({ at: [1048, 25], go: async (p) => {
        await ev(p, (e) => e.play('play', 'haganas-fotboll'));
        const end = Date.now() + Math.min(3, MINUTES) * 60_000, keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
        for (let i = 0; Date.now() < end; i++) { const k = keys[i % 4]!; await p.keyboard.down(k); await sleep(900); await p.keyboard.press('Space'); await p.keyboard.up(k); }
        await ev(p, (e) => e.play('leave'));
        await sleep(3000);
    } }),
};

const town = new LocalTown({ client: 6780 + SLOT, server: 9680 + SLOT }, OUT, log);
mkdirSync(OUT, { recursive: true });
if (!argv.includes('--no-build')) await town.build(true);
let trip = '';
let open: { close(): Promise<void> } | null = null;
// stopped by hand: nothing is left behind (what was measured is in --json)
for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, () => { log(`stopped (${s})`); town.stop(); void Promise.race([open?.close().catch(() => {}), sleep(3000)]).then(() => process.exit(1)); });
const { chromium } = await import('playwright-core');
try {
    await town.serve();
    for (let n = 0; n < TIMES; n++) for (trip of ONLY) {
        const t = TRIPS[trip]!(), b = await chromium.launch({ args: [...SOFTWARE_GL], handleSIGINT: false, handleSIGTERM: false });
        open = b;
        try {
            // an iPad on its side: a touch screen, so the client draws as it does there
            const ctx = await b.newContext({ viewport: { width: 1366, height: 876 }, screen: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
            await ctx.addInitScript(() => { const P = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) P[f] = () => {};
                // the pictures sent to the graphics card that take a while, by their size
                const w = window as unknown as { sent: Record<string, number[]> }; w.sent = {};
                let frame = 0, last = -1, together = 0;
                const count = () => { frame++; requestAnimationFrame(count); }; requestAnimationFrame(count);
                const by = new WeakMap<object, string>(), make = document.createElement;
                document.createElement = function (this: Document, ...a: Parameters<typeof make>) { const e = make.apply(this, a); if (a[0] === 'canvas') by.set(e, new Error().stack!.split('\n').slice(2, 7).map((l) => /at (?:async )?(\S+)[^/]*.*\/([^/]+?)(?:-[\w-]{8})?\.js/.exec(l)).filter((m) => m && !/^(new )?(http|e$)/.test(m[1]!)).map((m) => `${m![1]} ${m![2]}`).join(' < ')); return e; } as typeof make;
                for (const f of ['texSubImage2D', 'texImage2D']) { const was = P[f] as (...a: unknown[]) => unknown; P[f] = function (this: unknown, ...a: unknown[]) { const t = performance.now(), r = was.apply(this, a), ms = performance.now() - t; if (ms > 5) { together = frame === last ? together + 1 : 1; last = frame; if (together > 1) (w.sent[`(${together} in one frame)`] ??= [0, 0])[0]!++; }
                    if (ms > 10) { const s = a.at(-1) as { width?: number; height?: number; constructor?: { name: string } } | null, k = `${s?.constructor?.name} ${s?.width ?? a[4]}x${s?.height ?? a[5]} (${(s && by.get(s)) ?? ''})`; const e = (w.sent[k] ??= [0, 0]); e[0]!++; e[1]! += ms; } return r; }; }
            });
            const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
            listen(page, said, () => `the trip "${trip}"`);
            await enterTown(page, town.client, 'resa', { x: t.at[0], z: t.at[1] }, { time: '12', date: '2026-06-10', weather: 'clear', ...t.query }, true);
            if (!t.query) await calm(page);
            await t.ready?.(page);
            await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
            await sleep(2000);
            await watched(page, await b.newBrowserCDPSession(), cdp, trip, () => t.go(page));
            const sent = Object.entries(await page.evaluate(() => (window as unknown as { sent: Record<string, number[]> }).sent)).sort((x, y) => y[1][1]! - x[1][1]!).slice(0, 12);
            if (sent.length) notes.push(`${trip}, pictures that took over 10 ms to send, from the start: ${sent.map(([k, [n, ms]]) => `${k} ${n} times ${ms!.toFixed(0)} ms`).join('\n    ')}`);
        } catch (e) { notes.push(`${trip} never began: ${(e as Error).message.split('\n')[0]}`); log(notes.at(-1)!); } finally { await Promise.race([b.close().catch(() => {}), sleep(4000)]); }
    }
} finally { town.stop(); try { town.writeLogs(); } catch { /* best effort */ } }

// ---------------------------------------------------------------- told

/** What runs everybody's work, and libraries: not what a hold is told by. */
const COMMON = /(^\(|render-|timing\.ts|slots\.ts|steps\.ts|internals|watch-|rapier|wasm|three\.|loop\.ts|detail\.ts| :0|signal|TileStreamer)/;
const told = (h: Hold) => h.by.filter((n) => !COMMON.test(n.replace(/^\(anonymous\) /, ''))).at(-1) ?? h.by.at(-1) ?? '(many small things)';
/** Holds by what took them: the last function of ours on the way down. */
const causes = new Map<string, Hold[]>();
for (const h of holds) { const k = told(h); causes.set(k, [...causes.get(k) ?? [], h]); }
const all = (h: Hold[]) => h.reduce((s, x) => s + x.cpu, 0);
console.log(`\nheld back ${SLOW} times; the main thread held over ${HELD} ms, by what took more than half of it:`);
for (const [k, h] of [...causes].sort((a, b) => all(b[1]) - all(a[1])).slice(0, 40)) {
    const worst = h.reduce((a, b) => (b.clock > a.clock ? b : a)), by = [...new Set(h.map((x) => x.trip))].map((x) => `${x} ${h.filter((y) => y.trip === x).length}`).join(', ');
    console.log(`${String(h.length).padStart(4)} times, ${all(h).toFixed(0).padStart(6)} ms in all, the longest ${worst.clock.toFixed(0)} ms (${worst.cpu.toFixed(0)} of its own) at ${worst.x.toFixed(0)},${worst.z.toFixed(0)}  [${by}]  ${k}\n       ${worst.by.slice(-5).join(' > ') || worst.most.slice(0, 4).map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', ')}`);
}
for (const [k, s] of spent) { const h = holds.filter((x) => x.trip === k); console.log(`${k}: ${(s / 60).toFixed(1)} min, ${h.length} holds, ${(h.length / s * 60).toFixed(1)} a minute, over 100 ms: ${h.filter((x) => x.clock > 100).length}, over 200: ${h.filter((x) => x.clock > 200).length}`); }
for (const l of [...tell(said), ...notes]) console.log(l);
if (opt('json')) writeFileSync(opt('json')!, JSON.stringify({ slow: SLOW, spent: [...spent], holds, notes }));
process.exit(0);
