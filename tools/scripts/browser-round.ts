// A round through the whole town in a browser, looking for errors: every tile of Älmhult and of each other town is
// visited by day and on a snowy evening and looked at a turn round, every room is gone into, and a game is begun at
// each board; the menu's panels are opened and a run is made at Paradisfjället. All the page complains of on the way (uncaught errors, the console's errors and warnings, what three.js and
// WebGL say, requests that fail) is told once a cause, with where it came first. Run by hand, never in CI (it takes about
// an hour): what CI plays at fixed places is browser-check.ts. (The arcade's cabinets are all opened there.)
//
//   pnpm browser:round [--no-build] [--browsers 3] [--only tiles,rooms,games,screens] [--town dio] [--tiles +0_+0,-1_-2]
//                      [--light day,night] [--webkit] [--out <dir>]
//
// --webkit: in Playwright's WebKit, the nearest to an iPad there is without one (once: pnpm exec playwright-core
// install --with-deps webkit). Against this checkout's own build and server, on ports of its own; never the live site.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { opt } from './args.ts';
import { complaint, tell, type Complaints } from './complaints.ts';
import { LocalTown, sleep, SLOT, until } from './localTown.ts';
import { SOFTWARE_GL } from './softwareGl.ts';
import { almhultTileIds, townKeys, townTileIds } from '../pipeline/src/town-tiles.ts';
import { BACK } from '../../apps/client/src/paradis/portal.ts';
import type { Board } from '../../packages/protocol/src/games.ts';

const ROOT = resolve(import.meta.dirname, '..', '..'), OUT = resolve(opt('out') ?? join(ROOT, 'browser-check-out'));
const argv = process.argv.slice(2), WEBKIT = argv.includes('--webkit'), MOST = Number(opt('browsers') ?? 3);
const ONLY = opt('only')?.split(',') ?? ['tiles', 'rooms', 'games', 'screens'], LIGHTS = opt('light')?.split(',') ?? ['day', 'night'];
const LIGHT: Record<string, Record<string, string>> = {
    day: { time: '13', date: '2026-06-21', weather: 'clear' },
    night: { time: '20', date: '2026-12-21', weather: 'snow' },
};

/** A place to look from; `board`: the game begun there; `rooms`: go into the rooms of the tile too, which the page knows once it is there. */
type Stop = { what: string; x: number; z: number; board?: Board; rooms?: boolean; /** what is done there; the page isn't used after it */ then?: (page: Page) => Promise<void> };
const read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;
const tileDir = (id: string) => join(ROOT, 'town/tiles', id);

/** The stops of a tile: its middle, with its rooms, and its games. */
function stopsOf(id: string): Stop[] {
    const [tx, ty] = id.split('_').map(Number) as [number, number], stops: Stop[] = [];
    const rooms = ONLY.includes('rooms') && existsSync(join(tileDir(id), 'halls.ts')), games = join(tileDir(id), 'games.json');
    if (ONLY.includes('tiles') || rooms) stops.push({ what: `tile ${id}`, x: 250 * tx + 125, z: -250 * ty - 125, rooms });
    if (ONLY.includes('games') && existsSync(games)) for (const b of read<{ boards: Board[] }>(games).boards) stops.push({ what: `${b.kind} ${b.id} (${id})`, x: b.x, z: b.z, board: b });
    return stops;
}

type Probe = {
    state(): { connected: boolean; id: number; travelling: boolean; tilesLoaded: number; lightShown: number };
    player(): { x: number; y: number; z: number } | null;
    go(x: number, z: number, yaw: number): void;
    draw(on: boolean): void;
    look(at: { x: number; y: number; z: number; yaw: number; pitch: number; fov: number } | null): void;
    play(action: string, board?: string): void;
    halls(): { id: string; x: number; z: number; out: { x: number; z: number } | null }[];
    games(): { games: { id: number; phase: string }[]; mine: number };
};
type W = { __elmhood: Probe };

const t0 = Date.now(), log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s] ${s}`);
const said: Complaints = new Map(), missed: string[] = [];
let looked = 0;

/** One frame drawn from each side, each done before the next (a page that draws on queues more than software WebGL can do). */
const lookRound = (page: Page, yaws: number[]) => page.evaluate(async (all) => {
    const e = (window as unknown as W).__elmhood, gl = document.querySelector('canvas')!.getContext('webgl2')!, p = e.player()!;
    for (const yaw of all) {
        e.look({ x: p.x, y: p.y + 0.7, z: p.z, yaw, pitch: -0.08, fov: 65 });
        e.draw(true);
        await new Promise((r) => requestAnimationFrame(r));
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        e.draw(false);
    }
    e.look(null);
}, yaws);

/** When each page last jumped: the server takes one a second. */
const jumped = new WeakMap<Page, number>();

/** Every panel and screen a key opens, one after the other. */
async function openAll(page: Page) {
    for (const key of ['KeyT', 'KeyB', 'KeyL', 'KeyK', 'KeyM', 'KeyI', 'KeyH', 'KeyY', 'KeyY', 'KeyE', 'KeyP', 'KeyP', 'F3', 'F3']) {
        await page.keyboard.press(key);
        await sleep(1200);
        if (!['KeyY', 'KeyP', 'F3'].includes(key)) await page.keyboard.press('Escape');
        await sleep(200);
    }
}

/** Through the portal and down Paradisfjället for a while. */
async function downTheHill(page: Page) {
    type F = { __elmhood: { fjall(g?: string): { open: boolean; prompt: boolean; run: { mode?: string } | null } } };
    await until('the portal to open', 60_000, async () => {
        const f = await page.evaluate(() => (window as unknown as F).__elmhood.fjall());
        if (!f.open && f.prompt) await page.keyboard.press('KeyX');
        return f.open && f.run;
    }, 500);
    for (const gear of ['board', 'ski']) {
        await page.evaluate((g) => (window as unknown as F).__elmhood.fjall(g), gear);
        for (const key of ['KeyW', 'KeyA', 'KeyD', 'Space', 'KeyW']) { await page.keyboard.down(key); await sleep(1500); await page.keyboard.up(key); }
    }
}

/** `now`: told each place it stands at. */
async function visit(page: Page, s: Stop, now: (s: Stop) => void) {
    await sleep(Math.max(0, (jumped.get(page) ?? 0) + 1300 - Date.now()));
    jumped.set(page, Date.now());
    await page.evaluate(([x, z]) => (window as unknown as W).__elmhood.go(x!, z!, 0), [s.x, s.z]);
    let last = '', same = 0;
    await until(`${s.what} to load`, 60_000, async () => {
        const is = await page.evaluate(() => { const e = (window as unknown as W).__elmhood, t = e.state(); return { t, p: e.player() }; });
        const key = `${is.t.tilesLoaded} ${is.t.lightShown}`;
        same = !is.t.travelling && is.p && Math.hypot(is.p.x - s.x, is.p.z - s.z) < 90 && key === last ? same + 1 : 0;
        last = key;
        return same >= 3;
    }, 400);
    await lookRound(page, [0, 1.57, 3.14, 4.71]);
    if (s.rooms) {
        const tile = [Math.floor(s.x / 250), Math.floor(s.z / 250)];
        for (const h of await page.evaluate(() => (window as unknown as W).__elmhood.halls())) {
            if (Math.floor(h.x / 250) !== tile[0] || Math.floor(h.z / 250) !== tile[1]) continue;
            for (const at of [h.out && { ...h.out, what: `before ${h.id}` }, { x: h.x, z: h.z, what: `in ${h.id}` }]) if (at) { now(at); await visit(page, at, now); looked++; }
        }
    }
    if (s.then) return s.then(page);
    if (!s.board) return;
    // a game of our own; kurragömma needs others, so its lobby alone
    const hide = s.board.kind === 'kurragomma';
    await page.evaluate(([a, b]) => (window as unknown as W).__elmhood.play(a!, b), [hide ? 'create' : 'play', hide ? undefined : s.board.id] as (string | undefined)[]);
    const phase = () => page.evaluate(() => { const g = (window as unknown as W).__elmhood.games(); return g.games.find((x) => x.id === g.mine)?.phase ?? ''; });
    await until(`the game at ${s.board.id} to begin`, 20_000, async () => { const p = await phase(); return hide ? p : p !== '' && p !== 'lobby' && p !== 'counting'; });
    // (the first keys: a serve, a throw, a step)
    for (const key of ['Space', 'KeyW', 'KeyD']) { await page.keyboard.down(key); await sleep(700); await page.keyboard.up(key); }
    await page.evaluate(() => (window as unknown as W).__elmhood.draw(true));
    await sleep(2500);
    await page.evaluate(() => (window as unknown as W).__elmhood.draw(false));
    await page.evaluate(() => (window as unknown as W).__elmhood.play('leave'));
    await until('the game to end', 15_000, async () => (await phase()) === '');
    await sleep(1200); // one game or jump a second, a few seconds between two games (GAME_ACT_MS)
}

const town = new LocalTown({ client: 6580 + SLOT, server: 9480 + SLOT }, OUT, log);
const browsers = new Set<Browser>();
/** The signals are ours: playwright's own way with them closes the browsers and leaves us to start new ones. */
const OURS = { handleSIGINT: false, handleSIGTERM: false };
/** A page is let go after so many stops: it has the whole of the town behind it in its memory by then, times the browsers. */
const FRESH = 40;
/** Pages in a row that never came into town: the server or the machine has had enough. */
let failed = 0, over = false;

async function shut(page: Page | null) {
    const b = page?.context().browser();
    if (b) { browsers.delete(b); await Promise.race([b.close().catch(() => {}), sleep(3000)]); }
}

/** What has been found so far, in the file too: a round that is stopped has it. */
function report(): string[] {
    const lines = [...tell(said), ...missed.map((m) => `NOT LOOKED AT ${m}`)];
    writeFileSync(join(OUT, 'round.txt'), lines.join('\n') + '\n');
    return lines;
}

/** A page in a browser of its own, in town at the first stop. */
async function enter(name: string, light: string, at: Stop, where: () => string): Promise<Page> {
    const pw = await import('playwright-core');
    const b = await (WEBKIT ? pw.webkit.launch(OURS) : pw.chromium.launch({ ...OURS, args: [...SOFTWARE_GL] }));
    browsers.add(b);
    const page = await (await b.newContext({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 })).newPage();
    await page.addInitScript((n) => { localStorage.setItem('elmhood:name', n); localStorage.setItem('elmhood:look', '{}'); localStorage.removeItem('elmhood:pos'); }, name);
    // (a jump that came too soon after the last is this round's own haste: the game sends it again)
    const add = (kind: string, text: string, stack = '') => { if (!/teleporting too often/.test(text)) complaint(said, kind, text, where(), stack); };
    page.on('pageerror', (e) => add('uncaught', e.message, e.stack));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') add(`console ${m.type()}`, m.text(), m.location().url ? `${m.location().url}:${m.location().lineNumber}` : ''); });
    page.on('response', (r) => { if (r.status() >= 400) add(`HTTP ${r.status()}`, r.url()); });
    page.on('requestfailed', (r) => add('request failed', `${r.url()} (${r.failure()?.errorText})`));
    page.on('crash', () => add('crash', 'the page crashed'));
    const q = new URLSearchParams({ probe: '1', ...LIGHT[light], pos: `${at.x},${at.z},0` });
    await page.goto(`${town.client}/?${q}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await until('the probe', 30_000, () => page.evaluate(() => { (window as unknown as W).__elmhood.draw(false); return true; }));
    await page.locator('.join button[type=submit]').click({ timeout: 60_000 });
    await until(`${name} to be in town`, 120_000, () => page.evaluate(() => { const s = (window as unknown as W).__elmhood.state(); return s.connected && s.id >= 0 && !!(window as unknown as W).__elmhood.player(); }), 500);
    jumped.set(page, Date.now()); // (coming in at a place is one)
    return page;
}

/** One browser's share, in one light. */
async function goRound(name: string, light: string, stops: Stop[]) {
    let at = stops[0]!;
    let page: Page | null = null as Page | null;
    const where = () => `${at.what}, ${light}, ?pos=${at.x.toFixed(0)},${at.z.toFixed(0)}`;
    for (const [i, s] of stops.entries()) {
        at = s;
        if (i % FRESH === 0) { await shut(page); page = null; }
        for (let k = 0; k < 2 && !over; k++) {
            try {
                if (!page) { failed++; page = await enter(name, light, s, where); failed = 0; }
                await visit(page, s, (x) => { at = x; }); looked++;
                if (s.then) { await shut(page); page = null; }
                break;
            } catch (e) {
                // once more in a page of its own, so one bad stop doesn't stand in the way of the rest
                await shut(page);
                page = null;
                if (failed >= 6) { over = true; missed.push(`the rest from ${where()}: no page comes into town any more (${(e as Error).message.split('\n')[0]})`); break; }
                if (k) missed.push(`${where()}: ${(e as Error).message.split('\n')[0]}`);
            }
        }
        if (over) break;
        if (i % 25 === 24) { report(); log(`${name} (${light}): ${i + 1} of ${stops.length}, ${said.size} causes so far`); }
    }
    await shut(page);
}

mkdirSync(OUT, { recursive: true });
const keys = ['', ...townKeys(ROOT)].filter((k) => !opt('town') || k === (opt('town') === 'almhult' ? '' : opt('town')));
const ids = opt('tiles')?.split(',') ?? keys.flatMap((k) => (k ? townTileIds(ROOT, k) : almhultTileIds(ROOT)).filter((id) => readdirSync(tileDir(id)).includes('tile.gen.json')));
// row by row, every other one back, so most of what a stop needs is loaded already
const [col, row] = [0, 1].map((k) => (id: string) => Number(id.split('_')[k])) as [(id: string) => number, (id: string) => number];
const order = opt('tiles') ? ids : keys.flatMap((k) => { const mine = new Set(k ? townTileIds(ROOT, k) : almhultTileIds(ROOT)); return ids.filter((i) => mine.has(i)).sort((a, b) => row(a) - row(b) || (row(a) % 2 ? col(b) - col(a) : col(a) - col(b))); });
const stops = order.flatMap(stopsOf);
if (ONLY.includes('screens') && !opt('tiles') && (!opt('town') || opt('town') === 'almhult')) stops.push({ what: 'the panels', x: 69.2, z: -51.8, then: openAll }, { what: 'Paradisfjället', x: BACK.x, z: BACK.z, then: downTheHill });
if (!argv.includes('--no-build')) town.build();
// stopped by hand: what was found is written, and no browser is left behind
for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, () => { over = true; log(`stopped (${s})`); void Promise.all([...browsers].map(async (b) => b.close().catch(() => {}))); });
try {
    await town.serve();
    const each = Math.ceil(stops.length / Math.max(1, Math.round(MOST / LIGHTS.length)));
    const shares = LIGHTS.flatMap((light) => Array.from({ length: Math.ceil(stops.length / each) }, (_, i) => ({ light, stops: stops.slice(i * each, (i + 1) * each) })));
    log(`${stops.length} places in ${order.length} tiles, ${LIGHTS.join(' and ')}, ${MOST} browsers (${WEBKIT ? 'WebKit' : 'Chromium'})`);
    let n = 0;
    await Promise.all(Array.from({ length: MOST }, async () => { for (let s; !over && (s = shares.shift());) await goRound(`r${++n}`, s.light, s.stops); }));
} finally {
    await Promise.race([Promise.all([...browsers].map((b) => b.close().catch(() => {}))), sleep(3000)]);
    town.stop();
    try { town.writeLogs(); } catch { /* best effort */ }
}
console.log(report().join('\n'));
log(`${looked} looks, ${said.size} causes, ${missed.length} not looked at (${join(OUT, 'round.txt')})`);
process.exit(said.size || missed.length ? 1 : 0);
