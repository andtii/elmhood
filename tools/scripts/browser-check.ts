// In-browser check of the game as it deploys: builds the client (`pnpm build`) and the Velt
// server, serves the built client with `vite preview` (which forwards /ws and /trains to the
// server), and plays it in headless Chromium (playwright-core's, software WebGL):
//
//   1. load      a desktop page loads and joins: no uncaught errors, no console errors (except
//                the allow-list below), a WebGL canvas that draws a picture; frame time is
//                reported. The checks after it run in touch pages that do not draw (see P)
//      sky       the same page on a snowy December evening: dark but not black, and a frame
//                costs no more than twice noon's (the pages otherwise stay at noon in June)
//   2. walk      W walks the player forward
//   3. solid     the player can't walk through a town tree, a street lamp or a building wall
//                (picked from the station tile by browser-targets.ts)
//   4. players   a second page joins: each sees the other where the other is, and one can't
//                walk through the other
//   5. props     one picks up a ball, cone or crate (R) and throws it: the other sees it carried,
//                thrown, and where it lands
//   6. cars      both see the server's cars at the same places at the same server time
//   7. map       B goes far away; A opens the town map, sees B on it (not in its interest area),
//                and taps "Gå till" B: A lands on the ground beside B
//   8. identity  (after players) who is who, from signed join tokens: each page sees the other's
//                name, public id and figure; a third player joining as "ann" is shown as "ann 2";
//                B changes clothes in the wardrobe (K: sun hat, hoodie, skirt) and A sees them;
//                B reloads the page and comes back as the same player (same id and clothes, A
//                sees one B)
//      chat      (after players) A, standing by B, starts a chat from the prompt and B joins it from
//                its own; a line B writes shows in A's panel and over B's head, B doesn't walk
//                while typing w's; a line that comes while B's panel is closed is counted; the
//                open panel fits a phone held upright and sideways; jumping away leaves the chat
//   9. hud       no two HUD pieces overlap and none is past the window's edge (hud-overlap.ts):
//                a touch page held upright (390 × 844) and sideways (844 × 390)
//      desktop   the same on the desktop page at 1280 × 720 and 1024 × 640; then the event billboard's
//                button shows inside its window
//  10. events    A walks up to the event billboard on Stortorget: its button shows, the events
//                view opens with the server's events (the sample: no feed in CI), an event links
//                out, the player can't walk while it is open, and it closes
//      bike      (after players) A takes a bicycle from a stand ("Cykla"), rides 20 m and back and puts
//                it in the stand ("Ställ cykeln"): B sees it gone, A riding it, and it standing there
//      crossing  the level crossing on Virdavägen in Liatorp and a train that is due, or a test train (B, if there): the red light, the barriers
//                down before the train, the player who walks at one stops there, and it opens afterwards
//  11. radio     (after players) A and B tune in to Möckeln FM: both load the manifest, start the
//                same file that began at the same server time, the clip is fetched and decoded
//                (songs are silent stand-ins of their length: ELMHOOD_RADIO_STANDIN);
//                then off
//  12. ambience  the town's sounds play once there was a gesture, and follow the menu's
//                "Omgivning" volume: off at the slider's bottom, loud at its top
//  13. folk      (after players) the townsfolk at a fixed hour: some near the square, the same people
//                at the same places on both pages, and nobody inside a building. They are off
//                (?townsfolk=off) during every other step, so nobody walks into a run
//      lobby     each game's own lobby: the disc golf board's Spela opens disc golf's (course map,
//                sessions, ways in), Ny runda shows its waiting room there; Alla spel (L) opens
//                kurragömma's; nothing past the edge on a phone either way round
//      online    B in Diö, then in Liatorp, A on the square: both count each other, see each other in
//                the map's people list, and "Gå till" lands beside them, both ways
//      resume    (last) A starts a round of disc golf at the course and reloads the page (its saved place
//                gone): the server held the seat, so A is back in the same round on a new
//                connection, at the tee again, told so ("Du är tillbaka i rundan")
//      restart   (after resume) A plays a round again and the game server restarts under it, as on
//                a deploy: the round is asked for (the `games` order), the server is stopped and a
//                new one started and given the round back (`restore`), and A's page, reconnecting
//                by itself, is back in it on the same hole (gameSave.ts); so is B, at a pool table
//      arcade    in Lokstallarna A walks up to a machine of each game (or only of those --cabinets, or the
//                changed files, name), X opens it: it loads, draws in 3D where it has a 3D view, Space starts
//                it, a held key reaches the game, the picture moves, nothing goes to the console as an
//                error, and Esc walks away
//      bus       with the buses' clock put a little before a town bus leaves its first stop (?buses=H), A walks
//                to its front door, gets on ("Stig på"), sits down ("Sätt dig"), rides it at least
//                50 m along its route, seated and inside it, sees it from outside and back, presses stop ("Stopp") and is put off
//                at the next stop (most of the way there at BUS_FAST times the speed), onto the ground beside the bus
//      places    A stands in front of Systembolaget: its shop front is drawn, open on a Wednesday at
//                noon, closed that night and on Sunday
//
// Each player has a browser of its own and moves between spots with __elmhood.go (no reload).
// On a failure each page's canvas (PNG) and console log go to the output folder.
//
//   pnpm check:browser [--headed] [--no-build] [--only <step>,...] [--cabinets <game>,...] [--changed <ref>] [--part <n>] [--out <dir>] [--slow <k>] [--keep]
//
// The steps and which of them a change needs: browser-steps.ts. --changed origin/main runs those of the files
// changed since then (committed or not); without it, or --only, every step runs.
// --part 2 keeps of all those the second job's in CI (PARTS there); with none left it has nothing to do.
// --slow 3 gives every wait three times as long (a loaded machine: software WebGL is slow).
//
// Ports: the client on 6180 + slot, the server on 9080 + slot (slot from .worktree.json, 0 in
// the main checkout and CI), so it never meets this checkout's `pnpm dev` / `pnpm run server`.
// The page hooks it uses are window.__elmhood (apps/client/src/probe.ts, `?probe=1`).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Browser, BrowserContext, CDPSession, Page } from 'playwright-core';
import { decodeLook } from '../../packages/protocol/src/look.ts';
import { PROTOCOL_VERSION } from '../../packages/protocol/src/messages.ts';
import { ORDER_HEADER, ORDERS_PATH, signOrder, signSave, type Order } from '../../packages/protocol/src/jointoken.ts';
import { closingsOf, WARN_FULL, type CrossingFile } from '../../packages/protocol/src/crossings.ts';
import type { BusTimetable } from '../../packages/protocol/src/buses.ts';
import { swedishDay } from '../../packages/protocol/src/civil.ts';
import { ordinaryDay } from '../../packages/buses/src/ordinary.ts';
import type { TrainCall } from '../../packages/protocol/src/trains.ts';
import type { GamesSave } from '../../packages/protocol/src/games.ts';
import { bikeRun, pickRuns, standBy, tileIdAt, twoFar, wallDist, type Run, type TileLike, type XZ } from './browser-targets.ts';
import { goNow, LEAD, trainNow, type Shut } from './crossing-moment.ts';
import { handMadeTiles, ownColliders } from './ownColliders.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { hudProblems, type Box } from './hud-overlap.ts';
import { viewpoint } from '../../apps/client/src/events/place.ts';
import { opt } from './args.ts';
import { Abort, ALLOWED, BAD_WORD, LocalTown, sleep, SLOT, until as untilIn } from './localTown.ts';
import { SOFTWARE_GL } from './softwareGl.ts';
import { committedChanges, workingChanges } from './changed.ts';
import { partOf, STEPS, stepsFor, type Step, type Todo } from './browser-steps.ts';
import { arcade } from '../../town/tiles/-1_-2/arcade.ts';
import { standOf } from '../../apps/client/src/arcade/reach.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const argv = process.argv.slice(2);
const CLIENT_PORT = Number(process.env.ELMHOOD_CHECK_CLIENT_PORT ?? 6180 + SLOT);
const SERVER_PORT = Number(process.env.ELMHOOD_CHECK_SERVER_PORT ?? 9080 + SLOT);
const OUT = resolve(opt('out') ?? join(ROOT, 'browser-check-out'));
const changedSince = opt('changed');
/** The steps the changed files need; null: not asked for. */
const plan = changedSince ? stepsFor(((c) => c && [...c, ...workingChanges()])(committedChanges(changedSince))) : null;
const ONLY = opt('only')?.split(',') ?? plan?.steps;
for (const s of ONLY ?? []) if (!(STEPS as readonly string[]).includes(s)) throw new Error(`no step "${s}": ${STEPS.join(', ')}`);
const PART = opt('part');
/** What is asked for, and of that this part's. */
const ALL = { steps: STEPS.filter((s) => !ONLY || ONLY.includes(s)), cabinets: opt('cabinets')?.split(',') ?? plan?.cabinets ?? null };
const TODO: Todo = PART ? partOf(ALL, PART) : ALL;
const SLOW = Number(opt('slow') ?? 1);
const want = (name: Step) => TODO.steps.includes(name);
/** The station square, where new players start (apps/client/src/state.ts HOME). */
const HOME: XZ = [74, -60];

const t0 = Date.now();
const since = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
const log = (s: string) => console.log(`[${since()}] ${s}`);

type Result = { name: string; ok: boolean; msg: string };
const results: Result[] = [];
function report(name: string, ok: boolean, msg: string) {
    results.push({ name, ok, msg });
    log(`${ok ? 'OK  ' : 'FAIL'} ${name}: ${msg}`);
}

/** `untilIn`, every wait `--slow` times as long. */
const until = <T>(what: string, ms: number, fn: () => Promise<T> | T, every?: number) => untilIn(what, ms * SLOW, fn, every);

// ---------------------------------------------------------------- processes

const town = new LocalTown({ client: CLIENT_PORT, server: SERVER_PORT }, OUT, log, SLOW), CLIENT = town.client;

/**
 * While the `restart` step has the game server down on purpose (and 3 s after it answers again),
 * the pages' polls of it (/planes, /trains, /buses, …) get a 502 from `vite preview`'s proxy, and
 * the browser logs "Failed to load resource … 502". That is the step's doing, not the game's: such
 * answers then are logged on the page but not counted as errors (`expectedGap`).
 */
let serverGap: { from: number; until: number } | null = null;
const GAP_STATUS = new Set([502, 503, 504]);
const expectedGap = (status: number, at = Date.now()) =>
    GAP_STATUS.has(status) && serverGap != null && at >= serverGap.from && at <= serverGap.until;
const GAP_CONSOLE = /^Failed to load resource: the server responded with a status of (50[234])\b/;

/** Stops the game server and starts a new one in its place, as a deploy does; once it answers. */
async function restartGameServer() {
    serverGap = { from: Date.now(), until: Infinity };
    const old = town.server!;
    const gone = new Promise<void>((ok) => { if (old.exitCode != null) ok(); else old.once('exit', () => ok()); });
    if (old.pid != null) {
        if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(old.pid), '/T', '/F'], { stdio: 'ignore' });
        else process.kill(-old.pid, 'SIGTERM');
    }
    await Promise.race([gone, sleep(10000)]);
    town.startServer('server-after-restart');
    try {
        await until(`the new server on :${SERVER_PORT}/health`, 60000, async () => (await fetch(`http://127.0.0.1:${SERVER_PORT}/health`)).ok, 200);
    } finally {
        serverGap = { from: serverGap!.from, until: Date.now() + 3000 };
    }
}

/** An order to the game server, signed as the Worker signs it; its status and text. */
async function gameOrder(o: Order, body?: string): Promise<{ status: number; text: string }> {
    const r = await fetch(`http://127.0.0.1:${SERVER_PORT}${ORDERS_PATH}`, { method: 'POST', headers: { [ORDER_HEADER]: await signOrder(o, town.joinKey, Math.floor(Date.now() / 1000)) }, body });
    return { status: r.status, text: await r.text() };
}

// ---------------------------------------------------------------- pages

type Player = { x: number; y: number; z: number; yaw: number };
type Probe = {
    voice(): { on: boolean; mic: string; talking: boolean };
    busSound(): { cab: boolean; heard: string[]; running: boolean };
    busSkipTo(s: number): number;
    bus(): { ride: { key: string; seat: number; asked: boolean }; ui: { main: string; seat: string; riding: boolean; note: string }; solid: { key: string; x: number; y: number; z: number; yaw: number; v: number; standing: boolean; open: number; s: number; ahead: boolean; doors: [number, number][]; width: number }[] };
    redrawn(): { times: number; busy: number };
    state(): { joined: boolean; connected: boolean; id: number; players: number; tilesLoaded: number; travelling: boolean; carry: string; fps: number };
    player(): Player | null;
    playing(): 'keys' | 'pad' | 'touch';
    peers(): [number, number, number, number][];
    serverNow(): number;
    cars(t?: number): [number, number, number, number, number][];
    carsHeard(): number;
    props(): { id: number; kind: string; x: number; y: number; z: number; owner: number; remote: boolean }[];
    physics(): { tickMs: number; ticks: number; bodies: number };
    go(x: number, z: number, yaw: number): void;
    draw(on: boolean): void;
    map(): { open: boolean; hidden: boolean; roster: [number, string, number, number][]; drawn: [number, number, number][] };
    ground(x: number, z: number): number | null;
    who(): { me: { pid: string; name: string; look: string }; others: { id: number; pid: string; name: string; look: string }[] };
    hud(): { vw: number; vh: number; boxes: Box[] };
    meter(on: boolean, small?: boolean): void;
    rideNote(text: string): void;
    callWith(names: string[]): void;
    say(text: string): void;
    events(): { near: boolean; open: boolean; drawn: number; source: string; count: number };
    history(): { kiosk: { x: number; z: number; yaw: number } | null; near: boolean; open: boolean; card: string; sel: string; count: number; fresh: number; shown: number };
    radio(): { station: string; blocked: boolean; loaded: boolean; src: string | null; at: number | null; started: boolean; pos: number | null; t: number };
    tune(id: string): void;
    places(t?: { day: number; min: number } | null): { time: { day: number; min: number }; near: { id: string; name: string; open: boolean }[]; tag: string };
    ambience(): { running: boolean; volume: number; target: number; layers: string[]; shots: number };
    folk(t?: number): [string, number, number][];
    folkDrawn(): [string, number, number][];
    folkAt(ms: number | null): void;
    environment(): { hour: number };
    chat(): { id: number; members: number[]; offer: string; unread: number; lines: [number, string][] };
    said(id: number): string;
    bikes(): { mine: number; prompt: string; slots: [number, number, number, number, number][]; away: { id: number; rider: number; slot: number }[] };
    sky(q: string): void;
    skyDue(): boolean;
    crossings(): { id: string; down: number; red: number; white: boolean; next: number[][] }[];
    trains(t?: number): [string, string, number, number, number, number][];
    addTrain(q: string): void;
    games(): { games: { id: number; board: string; phase: string; players: number[]; away: number[]; hole: number }[]; mine: number; back: string };
    play(action: string, board?: string, game?: number): void;
    golf(): { card: { game: number; hole: number; turn: number; players: { id: number; x: number; z: number; strokes: number[] }[] } | null };
    pool(): { card: { game: number; board: string; turn: number; balls: number; inHand: boolean; over: boolean } | null };
};
/** A player: a page, opened afresh in a browser of its own for every place it goes to (`enter`).
 *  `touch`: a touch screen, so the client takes its touch path (device.ts: a phone at this size):
 *  on-screen controls, a nearer tile radius and a smaller shadow map. */
type P = {
    name: string; touch: boolean; console: string[]; errors: string[];
    browser?: Browser; ctx: BrowserContext; page: Page; gl?: string; cdp?: CDPSession; closed?: boolean;
    /** what its address says besides (`enter`) */
    query?: Record<string, string>;
};

/** Each player's figure (apps/client/src/kuller/look.ts), so the identity check can tell them apart. */
const LOOKS: Record<string, string> = {
    bo: JSON.stringify({ skin: '#7A4A32', style: 'curls', hair: '#E8B04A', jacket: '#6FA36B', trousers: '#C2AE8E', knit: '#6FB3D2', accessories: ['glasses'] }),
};

const player = (name: string, touch: boolean): P => ({ name, touch, console: [], errors: [] } as unknown as P);

let chromiumP: typeof import('playwright-core').chromium | null = null;
const browsers = new Set<Browser>();
/** One browser per page, like two people's computers: a second page in the same headless browser
 *  gets no animation frames while the first one draws, and a new browser is much quicker than
 *  reloading a busy page (the old one takes up to a minute to unload). */
async function launch(): Promise<Browser> {
    chromiumP ??= (await import('playwright-core')).chromium;
    const b = await chromiumP.launch({
        headless: !argv.includes('--headed'),
        executablePath: opt('chromium'),
        // no GPU on CI runners: software WebGL, the same locally so the runs compare; a fake mic,
        // allowed without asking, for the mic step
        args: [...SOFTWARE_GL, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    });
    browsers.add(b);
    return b;
}

/** Close `p`'s browser, if it has one. */
async function close(p: P) {
    if (!p.browser) return;
    const b = p.browser;
    p.browser = undefined; p.cdp = undefined; p.closed = true;
    browsers.delete(b);
    // a graceful close waits for the busy renderer; it goes on in the background after 2 s
    await Promise.race([b.close().catch(() => {}), sleep(2000)]);
}

/** What a step makes go wrong on purpose on a page: such errors are logged but not counted. Held by the
 *  page and asked as each error comes, so one that comes late, as the page closes, is known too. */
const provoked = new WeakMap<Page, RegExp>();

/** A fresh browser and page for `p`, its storage set up as a returning player's. */
async function open(p: P) {
    await close(p);
    p.browser = await launch();
    // touch pages are small too: software WebGL's cost is mostly pixels
    const ctx = await p.browser.newContext({ viewport: p.touch ? { width: 320, height: 180 } : { width: 640, height: 360 }, deviceScaleFactor: 1, hasTouch: p.touch });
    // a returning player: named, with a figure (no creator), and no saved position
    await ctx.addInitScript(([n, look]: string[]) => {
        localStorage.setItem('elmhood:name', n!);
        localStorage.setItem('elmhood:look', look!);
        // (the version step's reload keeps its saved place: it says so in sessionStorage)
        if (!sessionStorage.getItem('check:keep-pos')) localStorage.removeItem('elmhood:pos');
    }, [p.name, LOOKS[p.name] ?? '{}']);
    const page = await ctx.newPage();
    p.ctx = ctx; p.page = page; p.closed = false;
    const failed = (what: string) => {
        if (provoked.get(page)?.test(what)) p.console.push(`[${since()}] (the step's own doing: not counted)`);
        else p.errors.push(what);
    };
    page.on('console', (m) => {
        const line = `[${since()}] ${m.type()}: ${m.text()}`;
        p.console.push(line);
        if (m.type() === 'error' && !ALLOWED.some((a) => a.re.test(m.text()))) {
            const gap = GAP_CONSOLE.exec(m.text());
            if (gap && expectedGap(Number(gap[1]))) p.console.push(`[${since()}] (the restart step had the server down: not counted)`);
            else failed(`console error: ${m.text()}`);
        }
    });
    page.on('pageerror', (e) => { p.console.push(`[${since()}] uncaught: ${e.stack ?? e.message}`); failed(`uncaught: ${e.message}`); });
    page.on('response', (r) => {
        if (r.status() < 400) return;
        if (expectedGap(r.status())) p.console.push(`[${since()}] HTTP ${r.status()} ${r.url()} while the restart step had the server down: not counted`);
        else failed(`HTTP ${r.status()} ${r.url()}`);
    });
    page.on('crash', () => p.errors.push('the page crashed'));
}

const probe = <T>(p: P, fn: (e: Probe, arg: unknown) => T, arg?: unknown): Promise<T> =>
    p.page.evaluate(([src, a]) => {
        const e = (window as unknown as { __elmhood?: Probe }).__elmhood;
        if (!e) throw new Error('window.__elmhood is missing (is ?probe=1 handled? apps/client/src/probe.ts)');
        return (0, eval)(`(${src})`)(e, a);
    }, [fn.toString(), arg] as const) as Promise<T>;

/** Pause a page (no scripts, no frames) while the other one loads, so the two don't share the
 *  CPU; its connection to the server stays open. */
async function freeze(p: P, on: boolean) {
    p.cdp ??= await p.ctx.newCDPSession(p.page);
    await p.cdp.send('Page.setWebLifecycleState', { state: on ? 'frozen' : 'active' })
        .catch((e) => log(`${p.name}: could not ${on ? 'pause' : 'resume'} the page (${(e as Error).message})`));
}

/** `enter` for `p` while `other` is paused. */
async function enterAlone(p: P, other: P, at: XZ, yaw: number) {
    await freeze(other, true);
    try { await enter(p, at, yaw); } finally { await freeze(other, false); }
}

/** BROWSER_CHECK_PROFILE=1: where a page's main thread spends its time (self time per function). */
const PROFILE = process.env.BROWSER_CHECK_PROFILE === '1';
async function profile(p: P, on: boolean) {
    p.cdp ??= await p.ctx.newCDPSession(p.page);
    if (on) { await p.cdp.send('Profiler.enable'); await p.cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await p.cdp.send('Profiler.start'); return; }
    const { profile: pr } = await p.cdp.send('Profiler.stop');
    const self = new Map<number, number>();
    pr.samples!.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (pr.timeDeltas![i] ?? 0) / 1000));
    const by = new Map<string, number>();
    let total = 0;
    for (const n of pr.nodes) {
        const ms = self.get(n.id) ?? 0;
        total += ms;
        const c = n.callFrame, k = `${c.functionName || '(anonymous)'} ${c.url.replace(/^.*\/assets\//, '')}:${c.lineNumber + 1}`;
        by.set(k, (by.get(k) ?? 0) + ms);
    }
    log(`${p.name} profile: ${(total / 1000).toFixed(1)} s sampled; top self time:\n  ${[...by].sort((x, y) => y[1] - x[1]).slice(0, 40).map(([k, ms]) => `${ms.toFixed(0).padStart(7)} ms  ${k}`).join('\n  ')}`);
}

/** Midday in June, fair weather: the pictures compare from run to run. The sky check changes it. */
const NOON = { time: '13', date: '2026-06-21', weather: 'clear' };

/** Open the game at (x, z) facing `yaw`, join, and wait until the player stands there. */
async function enter(p: P, at: XZ, yaw: number, extra: Record<string, string> = {}) {
    const t = Date.now(), errs = p.errors.length;
    await open(p);
    // (the players who walk and ride meet no animals: calm ones don't run off, and a sow with her
    // piglets on the lawn by the bicycle stand held up the bicycle)
    const q = new URLSearchParams({ probe: '1', deer: p.touch ? 'off' : 'calm', townsfolk: 'off', parked: 'off', ...NOON, ...p.query, ...extra, pos: `${at[0].toFixed(2)},${at[1].toFixed(2)},${yaw.toFixed(4)}` });
    await p.page.goto(`${CLIENT}/?${q}`, { waitUntil: 'domcontentloaded', timeout: 60000 * SLOW });
    if (!p.gl) {
        p.gl = await p.page.evaluate(() => {
            const g = document.createElement('canvas').getContext('webgl2');
            const ext = g?.getExtension('WEBGL_debug_renderer_info');
            return g ? String(ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : 'no WebGL2';
        });
        log(`${p.name}: WebGL renderer ${p.gl}`);
    }
    // touch pages run without drawing (probe.ts `draw`): only the desktop page's picture is looked at
    await joinAndSettle(p, at, t, true, errs);
}

/** The page is open at (x, z): don't draw on touch pages, press "Walk in", and wait until the player
 *  stands there with its tiles loaded (`t`: when it started, for the log). */
/** `title`: the page meets the title screen, with its button (not one that was reloaded while its player was in town).
 *  `errs`: how many errors it had before it was opened: those are another step's. */
async function joinAndSettle(p: P, at: XZ, t: number, title = true, errs = 0) {
    if (p.touch) await until(`${p.name}'s probe`, 30000, () => probe(p, (e) => { e.draw(false); return true; }));
    if (title) await p.page.locator('.join button[type=submit]').click({ timeout: 60000 });
    let next = Date.now() + 10000;
    await until(`${p.name} to connect and spawn at ${at[0].toFixed(1)}, ${at[1].toFixed(1)}`, 120000, async () => {
        // an uncaught error while the game starts: it won't start, say why at once
        const fatal = p.errors.slice(errs).find((e) => e.startsWith('uncaught'));
        if (fatal) throw new Abort(`${p.name} did not start: ${fatal}`);
        const r = await probe(p, (e, a) => {
            const s = e.state(), me = e.player(), [x, z] = a as XZ;
            return { s, me, ok: s.connected && s.id >= 0 && !s.travelling && !!me && Math.hypot(me.x - x, me.z - z) < 1.5, ticks: e.physics().ticks };
        }, at);
        if (!r.ok && Date.now() > next) { next += 10000; log(`${p.name} waiting to spawn: ${JSON.stringify(r)}`); }
        return r.ok;
    }, 500);
    // (drawn once a second meanwhile, and from then on only when a step asks for it: glimpse)
    if (!p.touch) await probe(p, (e) => e.draw(false));
    // the tiles around stream in for a while: wait until as many have stayed loaded for 4 s and
    // the physics has ticked on (not the body count: cars come and go as kinematic bodies)
    let last = -1, same = 0, ticks0 = -1;
    await until(`${p.name}'s tiles to load`, 120000, async () => {
        if (!p.touch) await glimpse(p);
        const [n, ticks] = await probe(p, (e) => [e.state().tilesLoaded, e.physics().ticks]);
        same = n === last ? same + 1 : 0;
        last = n;
        if (same === 0) ticks0 = ticks;
        return same >= 4 && ticks > ticks0 + 30;
    }, 1000);
    const st = await probe(p, (e) => e.state());
    log(`${p.name} is in at ${at[0].toFixed(1)}, ${at[1].toFixed(1)} after ${((Date.now() - t) / 1000).toFixed(0)} s (${st.tilesLoaded} tiles, ${st.fps} fps)`);
}

/** Put `p`'s player at (x, z) facing `yaw`: a jump in the open page (__elmhood.go, the same as a
 *  ?pos= link; no reload), or `enter` when it has no page yet. Waits until it stands there. */
async function place(p: P, at: XZ, yaw: number) {
    if (!p.page || p.closed) return enter(p, at, yaw);
    const t = Date.now();
    const go = () => probe(p, (e, a) => { const [x, z, y] = a as number[]; e.go(x, z, y); }, [at[0], at[1], yaw]);
    await go();
    let last = Date.now(), again = 0;
    await until(`${p.name} to land at ${at[0].toFixed(1)}, ${at[1].toFixed(1)}`, 60000, async () => {
        const off = await probe(p, (e, a) => {
            const me = e.player(), [x, z] = a as XZ;
            return e.state().travelling || !me ? -1 : Math.hypot(me.x - x, me.z - z);
        }, at);
        if (off >= 0 && off < 1.5) return true;
        // down, but not there: a car in the road pushes whoever lands in front of it 8 m aside in a second, and in a room that
        // is still being made one lands beside its furniture. Waiting won't bring them there: jump again (the server takes one a second)
        if (off >= 0 && Date.now() - last > 1500) { log(`${p.name} is ${off.toFixed(1)} m from where it was to land: again (${++again})`); await go(); last = Date.now(); }
        return false;
    });
    // a moment on the ground before it walks
    const n = await probe(p, (e) => e.physics().ticks);
    await until(`${p.name}'s physics to tick`, 60000, () => probe(p, (e, n0) => e.physics().ticks > (n0 as number) + 20, n));
    log(`${p.name} jumped to ${at[0].toFixed(1)}, ${at[1].toFixed(1)} in ${((Date.now() - t) / 1000).toFixed(0)} s`);
}

/** Hold W toward `target` until the player stops getting nearer it (no 2 cm of progress along
 *  the way in 0.5 s of game time: pressed against something it may still slide a little), is 1 m
 *  past it (slid round it, or walked through), or `sim` s of game time pass; the track. Game time is physics ticks (60 a second): a slow page runs fewer ticks per
 *  second (at most 4 a frame), so wall-clock time says nothing about how far it got. */
async function walk(p: P, target: XZ, sim = 8, peer = -1): Promise<(Player & { peer?: number })[]> {
    await p.page.keyboard.down('KeyW');
    try {
        return await p.page.evaluate(([limit, wall, tx, tz, pid]) => new Promise<(Player & { peer?: number })[]>((done) => {
            const e = (window as unknown as { __elmhood: Probe }).__elmhood;
            const track: (Player & { peer?: number })[] = [];
            const t0 = e.physics().ticks, w0 = performance.now();
            let still = t0, best = -Infinity;
            const s0 = e.player() ?? { x: tx, z: tz }, l = Math.hypot(tx - s0.x, tz - s0.z) || 1;
            const dx = (tx - s0.x) / l, dz = (tz - s0.z) / l;
            const f = () => {
                const me = e.player(), t = e.physics().ticks;
                // `peer`: how far the other player is, as this page shows them
                const q = pid >= 0 ? e.peers().find((r) => r[0] === pid) : undefined;
                if (me) track.push(q ? { ...me, peer: Math.hypot(q[1] - me.x, q[3] - me.z) } : me);
                // how far along the way to the target (negative before it, positive past it)
                const along = me ? (me.x - tx) * dx + (me.z - tz) * dz : -Infinity;
                if (along > best + 0.02) { best = along; still = t; }
                const past = along > 1;
                if (past || t - t0 > limit * 60 || performance.now() - w0 > wall || (track.length > 5 && t - still > 30)) done(track);
                else requestAnimationFrame(f);
            };
            requestAnimationFrame(f);
        }), [sim, 180000 * SLOW, target[0], target[1], peer] as const);
    } finally {
        await p.page.keyboard.up('KeyW');
    }
}

/** One frame drawn, then none. A page that draws on and on hands software WebGL far more frames than it
 *  can draw (each takes a second or two on a runner), and whoever wants a picture next waits for all of them. */
const glimpse = (p: P) => p.page.evaluate(() => {
    const e = (window as unknown as { __elmhood: Probe }).__elmhood;
    e.draw(true);
    return new Promise<void>((r) => requestAnimationFrame(() => { e.draw(false); r(); }));
});

/**
 * What the game's canvas shows: its brightness spread, how many distinct colours, and (with
 * `png`) a PNG of it, base64. Read in the page with gl.readPixels from an animation frame that
 * runs after the game's own (frame callbacks run in the order they were asked for, and the game
 * asked first), while the drawing buffer still holds the frame. A browser screenshot would need
 * the compositor, and the headless shell never finishes one of a software-rendered WebGL page.
 * Drawing is off afterwards (`glimpse` says why).
 */
async function picture(p: P, png = false): Promise<{ mean: number; spread: number; colours: number; png?: string }> {
    const r = p.page.evaluate((withPng) => new Promise<{ mean: number; spread: number; colours: number; png?: string }>((done, fail) => {
        const c = document.querySelector('canvas');
        const gl = c?.getContext('webgl2') as WebGL2RenderingContext | null;
        if (!c || !gl) { fail(new Error('no WebGL canvas')); return; }
        // software WebGL lags behind by many frames: let it catch up, then draw one to look at
        const e = (window as unknown as { __elmhood?: Probe }).__elmhood;
        e?.draw(false);
        requestAnimationFrame(() => requestAnimationFrame(() => {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        e?.draw(true);
        requestAnimationFrame(async () => {
            const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Uint8Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
            e?.draw(false);
            let s = 0, s2 = 0, n = 0;
            const seen = new Set<number>();
            for (let i = 0; i < d.length; i += 16) {
                const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
                s += l; s2 += l * l; n++;
                seen.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
            }
            const out: { mean: number; spread: number; colours: number; png?: string } = { mean: s / n, spread: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)), colours: seen.size };
            if (withPng) { // rows bottom-up in GL: flip them
                const img = new ImageData(w, h);
                for (let y = 0; y < h; y++) img.data.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
                const oc = new OffscreenCanvas(w, h);
                oc.getContext('2d')!.putImageData(img, 0, 0);
                const blob = await oc.convertToBlob({ type: 'image/png' });
                const bytes = new Uint8Array(await blob.arrayBuffer());
                let bin = '';
                for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
                out.png = btoa(bin);
            }
            done(out);
        });
        }));
    }), png);
    return Promise.race([r, sleep(90000 * SLOW).then(() => { throw new Error(`${p.name}: no frame to read in ${90 * SLOW} s`); })]);
}

// ---------------------------------------------------------------- checks

/** Window sizes the HUD must fit: desktop (a 13" laptop's browser and a small window), and a phone
 *  held upright and sideways. */
const DESKTOP_SIZES = [[1280, 720], [1024, 640]] as const;
const TOUCH_SIZES = [[390, 844], [844, 390]] as const;

/** Where the HUD's pieces are in the next picture drawn. Read at any other moment, a button that has just come stands there already
 *  while what makes room for it doesn't yet: a game's bar tells its width (`--bar-w`) by a ResizeObserver, which the browser runs
 *  right before it draws. One made after it, as here, is told after it. */
const hudAsDrawn = (p: P) => p.page.evaluate(() => new Promise<ReturnType<Probe['hud']>>((done) => {
    const o = new ResizeObserver(() => { o.disconnect(); done((window as unknown as { __elmhood: Probe }).__elmhood.hud()); });
    o.observe(document.body);
}));

/** Resize `p`'s window to each size and look at where the HUD's pieces are (hud-overlap.ts). */
async function checkHud(p: P, sizes: readonly (readonly [number, number])[], meters = [false, true]) {
    const was = p.page.viewportSize();
    try {
        for (const [w, h] of sizes) {
            await p.page.setViewportSize({ width: w, height: h });
            if (!p.touch) await glimpse(p);     // the town drawn at that size too
            // two frames for the layout, and a moment for transitions
            await p.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
            await sleep(400);
            // as it is, with the performance overlay on, and with a train ride's note (zone B) beside where you are (zone A),
            // and a line said meanwhile (hud/say.ts), as when a rare car goes by; and in a group call
            for (const mode of [...meters.map((m) => (m ? 'meter' : '')), 'note', 'call'] as const) {
                if (mode === 'meter') { await p.page.evaluate(() => (window as unknown as { __elmhood: Probe }).__elmhood.meter(true)); await sleep(300); }
                if (mode === 'note') { await p.page.evaluate(() => { const e = (window as unknown as { __elmhood: Probe }).__elmhood; e.rideNote('Tåget går vidare om en stund – du kan kliva av här'); e.say('Där kör Drömåket! Sällsynt bil 1 av 4'); }); await sleep(300); }
                if (mode === 'call') { await probe(p, (e) => { e.callWith(['Kerstin', 'Bo']); return true; }); await sleep(300); }
                const { vw, vh, boxes } = await hudAsDrawn(p);
                await p.page.evaluate(() => { const e = (window as unknown as { __elmhood: Probe }).__elmhood; e.meter(false); e.rideNote(''); e.say(''); e.callWith([]); });
                const bad = hudProblems(boxes, vw, vh);
                if (mode === 'meter' && !boxes.some((b) => b.name.startsWith('.hud-perf'))) bad.push('the performance overlay does not show');
                if (mode === 'note' && !boxes.some((b) => b.name.startsWith('.bus-note'))) bad.push("the ride's note does not show");
                if (mode === 'note' && !boxes.some((b) => b.name.startsWith('.hud-say'))) bad.push('the line said does not show');
                if (mode === 'call') {
                    // (a bar of a line or two: it was half the window once, down to its bottom edge)
                    const line = boxes.find((b) => b.name.startsWith('.voice'));
                    // (in a game its own bar has leave, mic and sound: games/gamebar.css)
                    const plays = await p.page.evaluate(() => document.body.classList.contains('in-game'));
                    if (!line === !plays) bad.push(plays ? 'the call shows in a game' : 'the call does not show');
                    if (line && line.h > 100) bad.push(`${line.name} is ${Math.round(line.h)} px high in a call`);
                }
                report(p.touch ? 'hud' : 'desktop', bad.length === 0, `${p.name} at ${vw} × ${vh}${mode === 'meter' ? ' with the performance overlay' : mode === 'note' ? " with a ride's note and a line said" : mode === 'call' ? ' in a call' : ''}: ${boxes.length} pieces${bad.length ? `; ${bad.length} problem(s):\n    ${bad.join('\n    ')}` : ', none overlapping or past an edge'}`);
            }
        }
    } finally {
        if (was) await p.page.setViewportSize(was);
    }
}

/** The bar with leave, mic and sound (games/GameBar.tsx) in the game `p` plays: there, and nothing on it, held every way round. */
async function checkBar(p: P, step: string) {
    const was = p.page.viewportSize(), bad: string[] = [];
    try {
        // (in a group call too: then it has a button more, for whom one talks with)
        for (const names of [[], ['Kerstin', 'Bo']]) {
            await p.page.evaluate((n) => (window as unknown as { __elmhood: Probe }).__elmhood.callWith(n), names);
            if (names.length) await p.page.locator('.game-bar .gb-whom').waitFor({ timeout: 10000 * SLOW });
            for (const [w, h] of [...TOUCH_SIZES, [667, 375], [1180, 820]] as const) {
                await p.page.setViewportSize({ width: w, height: h });
                await sleep(400);
                const { vw, vh, boxes } = await hudAsDrawn(p), at = `${vw} × ${vh}${names.length ? ' in a call' : ''}`;
                if (!boxes.some((b) => b.name.startsWith('.game-bar'))) bad.push(`no bar at ${at}`);
                bad.push(...hudProblems(boxes, vw, vh).map((q) => `${at}: ${q}`));
            }
        }
    } finally {
        await p.page.evaluate(() => (window as unknown as { __elmhood: Probe }).__elmhood.callWith([]));
        if (was) await p.page.setViewportSize(was);
    }
    report(step, bad.length === 0, `the bar in the game: ${bad.join('; ') || 'there, and nothing on it, at four sizes, in a call too'}`);
}

const tile = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+0_+0/tile.gen.json'), 'utf8')) as TileLike;
tile.ownColliders = ownColliders(ROOT, '+0_+0');
const runs = pickRuns(tile, HOME);

async function checkLoad(a: P, at: Run) {
    await enter(a, at.from, at.yaw);
    const canvas = await a.page.locator('canvas').count();
    const webgl = await a.page.evaluate(() => {
        const c = document.querySelector('canvas');
        return !!c && !!(c.getContext('webgl2') ?? c.getContext('webgl'));
    });
    // the picture and what a frame costs, once the scene has settled (enter)
    const pic = await picture(a);
    const ms = await frameCost(a, 1);
    const s = await probe(a, (e) => ({ ...e.state(), physics: e.physics() }));
    const ok = canvas === 1 && webgl && pic.spread > 8 && pic.colours > 24;
    report('load', ok, `desktop page: ${canvas} canvas, WebGL ${webgl ? 'yes' : 'NO'}, picture: brightness spread ${pic.spread.toFixed(1)} (>8), ${pic.colours} colours (>24); `
        + `${s.tilesLoaded} tiles; a frame (software WebGL, not gated): ${ms.toFixed(0)} ms; physics tick ${s.physics.tickMs.toFixed(2)} ms, ${s.physics.bodies} bodies`);
}

/** What the site answers besides the game (as on elmhood.com: deploy/cloudflare/wrangler.jsonc): the
 *  game at / with its links, /om, robots, the sitemap and the manifest with their types, and 404 for an
 *  address that is nothing, not the game. */
async function checkPages() {
    const want: [string, number, RegExp, RegExp?][] = [
        ['/', 200, /text\/html/, /<title>Elmhood/], ['/?pos=74,-60', 200, /text\/html/, /<title>Elmhood/], ['/om', 200, /text\/html/, /<h1>Hela Älmhult som spel<\/h1>/],
        ['/robots.txt', 200, /text\/plain/, /Sitemap: https:\/\/elmhood\.com\/sitemap\.xml/], ['/sitemap.xml', 200, /xml/, /<loc>https:\/\/elmhood\.com\/om<\/loc>/],
        ['/manifest.webmanifest', 200, /manifest\+json|json/, /"name": "Elmhood"/], ['/favicon.ico', 200, /icon/],
        ['/finns-inte', 404, /(?:)/], ['/en/gata/som/inte/finns', 404, /(?:)/], ['/assets/borta-123.js', 404, /(?:)/],   // (vite preview gives a 404 no type)
    ];
    const bad: string[] = [];
    for (const [path, status, type, body] of want) {
        const r = await fetch(`${CLIENT}${path}`), text = await r.text(), ct = r.headers.get('content-type') ?? '';
        if (r.status !== status || !type.test(ct) || (body && !body.test(text))) bad.push(`${path}: ${r.status} ${ct}${body && !body.test(text) ? ' (not the page it should be)' : ''}`);
    }
    report('pages', !bad.length, bad.length ? bad.join('; ') : `${want.length} addresses as they should be: /, /om, robots.txt, sitemap.xml, the manifest; a made-up address 404`);
}

/** What one frame costs to draw (ms, the best of `n`): software WebGL draws behind the page's back,
 *  so frame times say nothing; this draws one frame at a time and waits until it is done. Drawing is off
 *  afterwards. */
const frameCost = (p: P, n = 3) => p.page.evaluate(async (count) => {
    const e = (window as unknown as { __elmhood: Probe }).__elmhood;
    const gl = document.querySelector('canvas')!.getContext('webgl2')!, px = new Uint8Array(4);
    const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    let best = Infinity;
    for (let i = 0; i < count; i++) {
        e.draw(false);
        await frame(); done();
        const t = performance.now();
        e.draw(true);
        await frame(); done();     // the game's own frame ran just before
        best = Math.min(best, performance.now() - t);
        e.draw(false);
    }
    return best;
}, n);

/** A snowy December evening on the same page and spot (sky/environment.ts): it must be darker than
 *  the same snow by day (a lawn in June is no brighter than snow under street lamps) but not black,
 *  with something to see, and a frame must not cost much more than on a clear noon in June. */
async function checkSky(a: P) {
    const size = a.page.viewportSize()!;
    await a.page.setViewportSize({ width: 320, height: 180 });    // what is gated doesn't need more
    const show = async (q: string, hour: number, cost = true) => {
        const t0 = Date.now(), lap = () => ((Date.now() - t0) / 1000).toFixed(1);
        await probe(a, (e, s) => { e.draw(false); e.sky(s as string); }, q);
        await until(`the sky to show "${q}"`, 60000, () => probe(a, (e, want) => {
            const [h, date] = want as [number, string], now = e.environment();
            return now.date === date && Math.abs(now.hour - h) < 0.1;
        }, [hour, new URLSearchParams(q).get('date')]));
        await until(`the light of "${q}"`, 60000, () => probe(a, (e) => !e.skyDue()));   // image-based, baked every 3 s at most
        const shown = lap();
        await frameCost(a, 1);
        const warm = lap();
        const pic = await picture(a, true), pictured = lap();
        const ms = cost ? await frameCost(a, 2) : 0;   // the cheaper of two: the gate is loose (twice + 100 ms)
        log(`sky "${q}": shown ${shown} s, first frames ${warm} s, picture ${pictured} s, frame cost ${lap()} s`);
        return { pic, ms };
    };
    // (no clouds: one that passes the sun between the first picture and the last made them differ)
    const noon = new URLSearchParams(NOON).toString(), bare = `${noon}&clouds=off`;
    const day = await show(bare, 13);
    const snow = await show('time=13&date=2026-12-21&weather=snow', 13, false);   // only its picture, to compare the evening with
    const night = await show('time=20&date=2026-12-21&weather=snow', 20);
    writeFileSync(join(OUT, 'sky-noon.png'), Buffer.from(day.pic.png!, 'base64'));
    writeFileSync(join(OUT, 'sky-snow.png'), Buffer.from(snow.pic.png!, 'base64'));
    writeFileSync(join(OUT, 'sky-night.png'), Buffer.from(night.pic.png!, 'base64'));
    const dark = night.pic.mean < snow.pic.mean * 0.8 && night.pic.mean > 8 && night.pic.colours > 12;
    report('sky', dark, `a snowy December evening: brightness ${night.pic.mean.toFixed(0)} (the same snow at 13:00 ${snow.pic.mean.toFixed(0)}; must be darker, not black), ${night.pic.colours} colours (>12)`);
    report('sky', night.ms < day.ms * 2 + 100, `one frame (software WebGL, 320 × 180): noon ${day.ms.toFixed(0)} ms, snowy evening ${night.ms.toFixed(0)} ms (must stay under twice noon's + 100 ms)`);
    // back at noon, its image-based light baked anew too
    const back = await show(bare, 13, false);
    report('sky', Math.abs(back.pic.mean - day.pic.mean) < 8, `back at noon: brightness ${back.pic.mean.toFixed(0)} (noon before ${day.pic.mean.toFixed(0)}; within 8)`);
    await probe(a, (e, s) => e.sky(s as string), noon);   // with its clouds, as the other steps have it
    await a.page.setViewportSize(size);
}

/** The page loses the graphics card and gets it back (phones do that): it must draw the same town
 *  again, with the player where they were. */
async function checkContext(a: P) {
    const size = a.page.viewportSize()!;
    await a.page.setViewportSize({ width: 320, height: 180 });
    const from = Date.now(), lap = () => ((Date.now() - from) / 1000).toFixed(1);
    const was = await probe(a, (e) => e.player());
    await frameCost(a, 1);
    const before = await picture(a, true), pictured = lap();
    const times = await probe(a, (e) => e.redrawn().times);
    const gl = (what: string) => a.page.evaluate((what) => {
        const w = window as unknown as { __lose?: WEBGL_lose_context };
        w.__lose ??= document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
        if (what === 'lose') w.__lose.loseContext(); else w.__lose.restoreContext();
    }, what);
    await gl('lose');
    await sleep(1500);
    await gl('restore');
    const t0 = Date.now();
    // some frames of a town half made
    let half = 0;
    for (let k = 0; k < 4; k++) { if (await probe(a, (e) => e.redrawn().busy) > 0) half++; await frameCost(a, 1); await sleep(300); }
    const halfs = lap();
    await until('the tiles to be drawn anew', 120000, () => probe(a, (e, n) => { const r = e.redrawn(); return r.times > (n as number) && r.busy === 0; }, times));
    const s = (Date.now() - t0) / 1000;
    await until("the sky's light too", 60000, () => probe(a, (e) => !e.skyDue()));
    const made = lap();
    await frameCost(a, 1);
    const after = await picture(a, true), is = await probe(a, (e) => e.player());
    log(`context: picture before ${pictured} s, ${half} frames of a town half made ${halfs} s, all made ${made} s, picture after ${lap()} s`);
    writeFileSync(join(OUT, 'context-before.png'), Buffer.from(before.png!, 'base64'));
    writeFileSync(join(OUT, 'context-after.png'), Buffer.from(after.png!, 'base64'));
    const same = Math.abs(after.mean - before.mean) < 12 && after.colours > before.colours * 0.6 && half > 0;
    report('context', same, `the graphics card lost and given back: drawn anew in ${s.toFixed(1)} s, brightness ${before.mean.toFixed(0)} -> ${after.mean.toFixed(0)} (within 12), ${before.colours} -> ${after.colours} colours`);
    const moved = Math.hypot(is!.x - was!.x, is!.y - was!.y, is!.z - was!.z);
    report('context', moved < 0.2, `the player moved ${moved.toFixed(2)} m meanwhile (under 0.2)`);
    await a.page.setViewportSize(size);
}

/** A made-up hand controller in the second slot: its stick walks the player, Back opens and closes the map, Start opens the menu, A its
 *  first tile (all games) and B closes them, and the page knows what one plays with. */
async function checkPad(p: P, run: Run) {
    await place(p, run.from, run.yaw);
    const hold = (buttons: number[], stick = 0, look = 0) => p.page.evaluate(([down, y, turn]) => {
        const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), touched: false, value: down.includes(i) ? 1 : 0 }));
        Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [null, { index: 1, id: 'made up', connected: true, mapping: 'standard', axes: [0, y, turn, 0], buttons, timestamp: 0 }] });
        dispatchEvent(new Event('gamepadconnected'));
    }, [buttons, stick, look] as const);
    const press = async (b: number) => { await hold([b]); await sleep(400 * SLOW); await hold([]); await sleep(200 * SLOW); };
    const start = (await probe(p, (e) => e.player()))!;
    await hold([], -1);
    let moved = 0;
    await until('the controller\'s stick to walk the player', 30000, async () => { const q = await probe(p, (e) => e.player()); moved = q ? Math.hypot(q.x - start.x, q.z - start.z) : 0; return moved > 1; });
    await hold([]);
    const by = await probe(p, (e) => e.playing());
    report('pad', by === 'pad', `a controller's stick walked the player ${moved.toFixed(2)} m; one plays with: ${by}`);
    const named = await p.page.evaluate(() => document.querySelector('.dock-map kbd')?.textContent ?? '');
    report('pad', named === 'View', `the map's button in the toolbar shows the controller's own: "${named}"`);
    const yaw = (await probe(p, (e) => e.player()))!.yaw;
    await hold([], 0, 1);
    await until('the right stick to turn the look', 20000, async () => Math.abs((await probe(p, (e) => e.player()))!.yaw - yaw) > 0.3);
    await hold([]);
    await press(14);
    await p.page.waitForSelector('.em-wheel', { timeout: 20000 });
    await press(1);
    await p.page.waitForSelector('.em-wheel', { state: 'detached', timeout: 20000 });
    report('pad', true, 'the right stick turned the look, the d-pad opened the emotes and B closed them');
    await press(8);
    await until('the map to open by the controller', 20000, () => probe(p, (e) => e.map().open));
    await press(0);
    await p.page.waitForSelector('.map-sel', { timeout: 20000 });
    await press(8);
    await until('the map to close by the controller', 20000, () => probe(p, (e) => !e.map().open));
    await press(9);
    await p.page.waitForSelector('.hud-menu', { timeout: 20000 });
    await p.page.waitForSelector('.pad-ring', { timeout: 20000 });
    await press(0);
    await p.page.waitForSelector('.hub', { timeout: 20000 });
    await press(1);
    await p.page.waitForSelector('.hub', { state: 'detached', timeout: 20000 });
    report('pad', true, 'Back opened and closed the map, A chose the place under its cross, Start opened the menu with a ring on its first tile, A opened all games there and B closed them');
    // photo mode, from the menu: nothing opens unseen there, and B leaves it
    await press(9);
    await p.page.waitForSelector('.hud-menu', { timeout: 20000 });
    await p.page.evaluate(() => { [...document.querySelectorAll<HTMLElement>('.hud-menu button')].find((b) => b.textContent!.startsWith('Fotoläge'))!.click(); });
    const out = p.page.locator('.photo-exit');
    await out.waitFor({ timeout: 20000 });
    const says = await out.locator('kbd').textContent();
    // (the d-pad's right is the mic: what it says of itself, or why it can't, changes at once)
    const mic = () => p.page.evaluate(() => document.querySelector('.voice.chip')?.textContent ?? '');
    const quiet = await mic();
    await press(9); await press(14); await press(15); await press(8);
    const unseen = await p.page.evaluate(() => ['.hud-menu', '.em-wheel', '.map'].filter((s) => document.querySelector(s)));
    if (await mic() !== quiet || (await probe(p, (e) => e.voice())).on) unseen.push('the mic');
    report('pad', says === 'B' && !unseen.length && await out.count() === 1, `photo mode says ${says} leaves it; opened unseen there by Start, the d-pad and Back: ${unseen.join(', ') || 'nothing'}`);
    await press(1);
    await out.waitFor({ state: 'detached', timeout: 20000 });
    await p.page.waitForSelector('.dock-map', { timeout: 20000 });
    report('pad', true, 'B left photo mode');
    await p.page.evaluate(() => { delete (navigator as { getGamepads?: unknown }).getGamepads; });
}

/** Walk straight at a tree, lamp or wall: the player must reach it and stay outside it. */
async function checkSolid(a: P, run: Run, walkCheck: boolean) {
    await place(a, run.from, run.yaw);
    const start = await probe(a, (e) => e.player());
    const track = await walk(a, run.at);
    const end = track[track.length - 1] ?? start!;
    const moved = Math.hypot(end.x - start!.x, end.z - start!.z);
    if (walkCheck) report('walk', moved > 1.5, `W walked the player ${moved.toFixed(2)} m in ${track.length} frames (from ${start!.x.toFixed(1)}, ${start!.z.toFixed(1)})`);
    let closest = Infinity, through = false;
    for (const q of track) {
        const d = run.building
            ? wallDist(tile.buildings.find((b) => b.id === run.building)!, q.x, q.z)
            : Math.hypot(q.x - run.at[0], q.z - run.at[1]);
        closest = Math.min(closest, d);
        if (run.building && d === 0) through = true;
    }
    // the capsule is 0.3 m: its centre stays at least that far from a wall; a trunk or lamp pole
    // is at least 0.1 m, so the centre stays at least 0.35 m from the middle of one
    const min = run.building ? 0.2 : 0.35, touch = run.building ? 0.7 : 1.4;
    const ok = !through && closest > min && closest < touch;
    const why = through || closest <= min ? ' (walked into it)' : closest >= touch ? ' (stopped short: something else is in the way, or the player did not walk)' : '';
    report('solid', ok, `${run.what}: walked from 3 m away, closest ${closest.toFixed(2)} m (must stay in ${min}..${touch})${why}`);
}

/** B joins on the wall run's line, behind A (who stands at the wall): both must see each other
 *  where they are, then B walks into A's back and must stop at A. */
async function checkPlayers(a: P, b: P) {
    const run = runs.wall!;
    await enterAlone(b, a, run.from, run.yaw);
    const ids = await Promise.all([a, b].map((p) => probe(p, (e) => e.state().id)));
    // each sees the other within 1 m of where the other is
    const seen = await until('both pages to see each other', 30000, async () => {
        const [pa, pb] = await Promise.all([probe(a, (e) => e.player()), probe(b, (e) => e.player())]);
        const [qa, qb] = await Promise.all([probe(a, (e) => e.peers()), probe(b, (e) => e.peers())]);
        const bOnA = qa.find((q) => q[0] === ids[1]), aOnB = qb.find((q) => q[0] === ids[0]);
        if (!bOnA || !aOnB || !pa || !pb) return null;
        const da = Math.hypot(bOnA[1] - pb.x, bOnA[3] - pb.z), db = Math.hypot(aOnB[1] - pa.x, aOnB[3] - pa.z);
        return da < 1 && db < 1 ? { da, db, gap: Math.hypot(pa.x - pb.x, pa.z - pb.z) } : null;
    }).catch((e) => { report('players', false, (e as Error).message); return null; });
    if (!seen) return;
    report('players', true, `each page sees the other where it is (A shows B ${seen.da.toFixed(2)} m off, B shows A ${seen.db.toFixed(2)} m off; ${seen.gap.toFixed(1)} m apart)`);
    // B walks straight at A's back
    const pa = (await probe(a, (e) => e.player()))!;
    const track = await walk(b, [pa.x, pa.z], 4, ids[0]);
    // B's own page decides how B meets A, from where it shows A: measured there
    let closest = Infinity;
    for (const q of track) if (q.peer !== undefined) closest = Math.min(closest, q.peer);
    const pa2 = (await probe(a, (e) => e.player()))!;
    // two 0.3 m capsules touch at 0.6 m; the crowd rules let them overlap a little (crowd.ts)
    const ok = closest > 0.3 && closest < 1.2;
    report('players', ok, `B walked into A: closest ${closest.toFixed(2)} m centre to centre on B's page (must stay in 0.3..1.2)${closest <= 0.3 ? ' (walked through)' : closest >= 1.2 ? ' (stopped short)' : ''}; A was moved ${Math.hypot(pa2.x - pa.x, pa2.z - pa.z).toFixed(2)} m on A's page`);
}

const tiles = new Map<string, TileLike>();
const tileAt = (x: number, z: number) => {
    const id = tileIdAt(x, z);
    if (!tiles.has(id)) tiles.set(id, JSON.parse(readFileSync(join(ROOT, 'town/tiles', id, 'tile.gen.json'), 'utf8')) as TileLike);
    return tiles.get(id)!;
};

/** A goes to a loose ball, cone or crate, picks it up (R) and throws it (R): B, where it is,
 *  must see it carried by A, then flying, then lying where A has it. */
async function checkProps(a: P, b: P) {
    // balls and cones lie in the open; crates beside shops. Nearest A first, with a clear spot beside it.
    const pref = ['ball', 'cone', 'crate'];
    const me = (await probe(a, (e) => e.player()))!;
    const list = await probe(a, (e) => e.props());
    const cands = list.filter((q) => pref.includes(q.kind) && q.owner === 0)
        .sort((p, q) => pref.indexOf(p.kind) - pref.indexOf(q.kind) || Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z));
    let prop: (typeof cands)[0] | undefined, spot: Run | null = null;
    for (const q of cands) { spot = standBy(tileAt(q.x, q.z), [q.x, q.z], 1.2); if (spot) { prop = q; break; } }
    if (!prop || !spot) { report('props', false, `no ball, cone or crate with room beside it among A's ${list.length} props`); return; }
    const what = `the ${prop.kind} ${prop.id} at ${prop.x.toFixed(1)}, ${prop.z.toFixed(1)}`;
    try {
        await place(a, spot.from, spot.yaw);
        const idA = await probe(a, (e) => e.state().id);
        await until(`B to know ${what}`, 30000, () => probe(b, (e, id) => e.props().some((q) => q.id === id), prop.id));
        await a.page.keyboard.press('KeyR', { delay: 100 });
        await until(`A to hold ${what} after R`, 10000, () => probe(a, (e) => e.state().carry === 'held'));
        const held = await until(`B to see A carry ${what}`, 15000, async () => {
            const [pa, q] = await Promise.all([probe(a, (e) => e.player()), probe(b, (e, id) => e.props().find((p) => p.id === id), prop.id)]);
            return pa && q && q.owner === idA && q.remote && Math.hypot(q.x - pa.x, q.z - pa.z) < 1.5 ? q : null;
        });
        await a.page.keyboard.press('KeyR', { delay: 100 });
        await until('A to throw it after R', 10000, () => probe(a, (e) => e.state().carry !== 'held'));
        // B sees it fly off and land where A has it
        const landed = await until(`B to see ${what} land where A has it`, 20000, async () => {
            const [qa, qb] = await Promise.all([a, b].map((p) => probe(p, (e, id) => e.props().find((q) => q.id === id), prop.id)));
            if (!qa || !qb) return null;
            const flew = Math.hypot(qb.x - held.x, qb.z - held.z), apart = Math.hypot(qa.x - qb.x, qa.y - qb.y, qa.z - qb.z);
            return flew > 1.5 && apart < 0.5 ? { flew, apart } : null;
        }, 500);
        report('props', true, `A picked up ${what} (R), B saw A carry it, A threw it (R): B saw it land ${landed.flew.toFixed(1)} m from where it was held, ${landed.apart.toFixed(2)} m from where A has it`);
    } catch (e) {
        report('props', false, `${what}: ${(e as Error).message}`);
    }
}

/** The closings to come as the page tells them. */
const shutsOf = (next: number[][]): Shut[] => next.map((c) => ({ warn: c[0]!, up: c[4]! }));

/** Virdavägen's level crossing in Liatorp with a test train on its way: the barriers go down before it comes, a player
 *  who walks at one stops there, and they open when it has gone. */
async function checkCrossing(a: P) {
    const file = JSON.parse(readFileSync(join(ROOT, 'town/crossings.json'), 'utf8')) as CrossingFile;
    const c = file.crossings.find((x) => x.id === 'virdavagen')!, [dx, dz] = c.dir as [number, number], keys = a.page.keyboard;
    try {
        // 3 m before the barrier, in the lane that leads to it (on the right). Until it is down the player waits beside the
        // road: a side street comes in here, and a car that turned into it knocked one who stood in the lane on to the verge
        const spot = (side: number): XZ => [c.x + dx * (c.line + 3) - dz * side, c.z + dz * (c.line + 3) + dx * side], yaw = Math.atan2(dx, dz);
        await place(a, spot(-c.half - 6), yaw);
        const state = () => probe(a, (e) => ({ ...e.crossings().find((x) => x.id === 'virdavagen')!, me: e.player()!, trains: e.trains() }));
        const along = (p: { x: number; z: number }) => (p.x - c.x) * dx + (p.z - c.z) * dz, across = (p: { x: number; z: number }) => (p.z - c.z) * dx - (p.x - c.x) * dz;
        // a passing train northwards (an Öresundståg: a third of an SJ train's length, so it is over the road sooner) whose
        // light comes on in a moment
        const runs = (wait: number): number => {
            for (let s = -900; s < 600; s++) {
                const t = s * 1000, call = { id: 'x', ident: 'T1', kind: 'oresund', product: '', operator: '', from: '', to: '', dir: 'N', track: '', arr: 1e12 + t, dep: 1e12 + t, pass: true } as TrainCall;
                const k = closingsOf(file, [call], [], [], 0).find((o) => o.id === c.id);
                if (k && k.warn - 1e12 >= wait) return s;
            }
            throw new Error('no test train reaches it');
        };
        // a train that is due soon anyway does as well; else one of our own, when no other closes the crossing meanwhile (crossing-moment.ts)
        const due = await until('a train on its way, or time for one of ours', 400000, async () => {
            const s = await state();
            return s.down === 0 && s.red === 0 && trainNow(shutsOf(s.next));
        }, 500);
        if (due === 'our own') await probe(a, (e, q) => e.addTrain(q as string), `oresund,-,N,${runs(LEAD)}`);
        const first = await state();
        if (first.down !== 0 || first.red !== 0) throw new Error('it was closed before the train was near');
        const lit = await until('the red light', 90000, async () => { const s = await state(); return s.red > 0 && s; });
        // how long the light is on before a barrier moves (the rule: WARN_FULL)
        const warned = lit.next[0]![1]!;
        const shut = await until('the barriers to be down', 40000, async () => { const s = await state(); return s.down === 1 && s; });
        const early = shut.next[0]![2]!;
        // The server's cars know nothing of a test train and drive on: in the lane that leads to it, not in front of one. For a train
        // that was due they stand in line there: then in the other lane, where none comes while it is closed (the barriers reach over both)
        const side = due === 'our own' ? -1 : 1, lane = (p: { x: number; z: number }) => across(p) - side * c.half / 2;
        // (45 m of it: what a car drives in the seconds the player is there)
        const free = (ms: number) => until('the lane to be free of cars', ms, async () => !(await probe(a, (e) => e.cars())).some((q) => { const p = { x: q[1]!, z: q[2]! }, d = along(p); return Math.abs(lane(p)) < 2.5 && d > -20 && d < c.line + 45; })).catch(() => {});
        await free(8000);
        // (2.5 s of game time: a slow page runs fewer ticks a second)
        const ticks = () => probe(a, (e) => e.physics().ticks);
        let at = 0, off = 0;
        for (let tries = 0; tries < 3; tries++) {
            await place(a, spot(side * c.half / 2), yaw);
            const t0 = await ticks();
            await keys.down('KeyW');
            await until('the player to have walked', 12000, async () => await ticks() > t0 + 150).finally(() => keys.up('KeyW'));
            const s = await state();
            at = along(s.me); off = lane(s.me);
            // short of it or beside the lane: a car pushed the player (once past the barrier is past it: no second try)
            if (at <= c.line || (at < c.line + 1.5 && Math.abs(off) < 1) || (s.next[0]?.[2] ?? 0) < 8000) break;
            log(`${a.name} was pushed ${off.toFixed(1)} m aside, ${(at - c.line).toFixed(1)} m before the barrier: walks at it again`);
        }
        // beside the road until it opens: a car that comes up behind somebody in the lane stops for them, and stands there then
        await place(a, spot(-c.half - 6), yaw);
        // the train, while it is closed
        const near = await until('the train on the crossing', 60000, async () => { const s = await state(), t = s.trains.find((x) => Math.hypot(x[2] - c.x, x[3] - c.z) < 60); return t && { down: s.down, v: t[4] }; }, 50);
        // (another train close behind makes it one longer closing, STAYS in crossings.ts; one after that leaves 12 s before a barrier moves)
        const open = await until('the barriers to go up', 180000, async () => { const s = await state(); return s.down === 0 && s.red === 0 && s; });
        // Into the lane when no car is near it, and over. After a train that was due the cars on the far side set off against the
        // player: along the road's edge then (not on the other side: a car from behind squeezes them against the barrier's foot)
        let over = false;
        for (let tries = 0; tries < 3 && !over; tries++) {
            await free(12000);
            await place(a, spot(side * (due === 'our own' ? c.half / 2 : c.half - 0.2)), yaw);
            await keys.down('KeyW');
            over = await until('the player to walk on over it', 8000, async () => along((await state()).me) < c.line - 2).catch(() => false).finally(() => keys.up('KeyW'));
        }
        if (!over) {
            const at = (p: { x: number; z: number }) => `${along(p).toFixed(1)} along, ${across(p).toFixed(1)} across`, s = await state();
            const cars = (await probe(a, (e) => e.cars())).map((q) => ({ x: q[1]!, z: q[2]! })).filter((p) => Math.hypot(p.x - s.me.x, p.z - s.me.z) < 15);
            throw new Error(`it opened, and the player did not get over it in three tries: at ${at(s.me)} (the barrier at ${c.line}, the lane at ${(side * c.half / 2).toFixed(1)}), cars at ${cars.map(at).join('; ') || 'none'}; down ${s.down}, red ${s.red}`);
        }
        const ok = lit.down < 0.1 && warned > WARN_FULL / 2 && early > 5000 && at > c.line && at < c.line + 1.5 && Math.abs(off) < 1 && near.down === 1 && !!open;
        report('crossing', ok, `Virdavägen's red light came on with the barriers ${lit.down < 0.1 ? 'still up' : 'ALREADY DOWN'}, ${(warned / 1000).toFixed(0)} s before they moved (over ${WARN_FULL / 2000}); they were down ${(early / 1000).toFixed(0)} s before the train, ${due} (${(near.v * 3.6).toFixed(0)} km/h); walking at one, the player stopped ${(at - c.line).toFixed(2)} m before it (must be 0..1.5), ${Math.abs(off).toFixed(2)} m from the middle of the lane (under 1); it opened after the train and the player walked over`);
    } catch (e) {
        await keys.up('KeyW').catch(() => {});
        report('crossing', false, (e as Error).message);
    }
}

/** A takes a bicycle from a stand near the square, rides 20 m away and back, and puts it in the
 *  stand: B sees the bicycle gone, then A on it, then it standing in a stand again. */
async function checkBike(a: P, b: P) {
    const run = bikeRun(tile, HOME);
    if (!run) { report('bike', false, 'no bicycle stand in tile +0_+0 with 22 m clear in front of it'); return; }
    const keys = a.page.keyboard, was = a.page.viewportSize();
    try {
        // a phone held upright: the prompt is too high up for the small window
        await a.page.setViewportSize({ width: 390, height: 844 });
        await place(a, run.from, run.yaw);
        const idA = await probe(a, (e) => e.state().id);
        await until('the prompt to say "Cykla"', 15000, () => probe(a, (e) => e.bikes().prompt === 'take'));
        await a.page.locator('.bike-prompt').tap({ timeout: 10000 * SLOW });
        const id = await until('A to be on a bicycle after "Cykla"', 10000, () => probe(a, (e) => e.bikes().mine));
        await until('B to see A on it, and it gone from its stand', 15000, () => probe(b, (e, q) => {
            const [bike, who] = q as number[], s = e.bikes();
            return s.away.some((x) => x.id === bike && x.rider === who) && !s.slots.some((x) => x[4] === bike);
        }, [id, idA]));

        // out: W, straight on
        const me = () => probe(a, (e) => ({ ...e.player()!, ticks: e.physics().ticks }));
        const start = await me();
        let top = 0, last = start;
        await keys.down('KeyW');
        const end = await until('A to ride 20 m', 30000, async () => {
            const q = await me();
            if (q.ticks > last.ticks + 5) { top = Math.max(top, (Math.hypot(q.x - last.x, q.z - last.z) * 60) / (q.ticks - last.ticks)); last = q; }
            return Math.hypot(q.x - start.x, q.z - start.z) >= 20 ? q : null;
        }, 60).finally(() => keys.up('KeyW'));
        await keys.down('KeyS');
        await until('A to brake', 10000, async () => { const p = await me(); await sleep(200); const q = await me(); return q.ticks > p.ticks + 3 && Math.hypot(p.x - q.x, p.z - q.z) < 0.5; }, 10).finally(() => keys.up('KeyS'));
        const off = await until('B to see A where A has ridden', 15000, async () => {
            const [p, q] = await Promise.all([me(), probe(b, (e, n) => e.peers().find((r) => r[0] === n), idA)]);
            const d = q ? Math.hypot(p.x - q[1], p.z - q[3]) : 99;
            return d < 1.5 ? { d } : null;
        });

        // and back: turn towards the stand with A and D, W when it is ahead
        const held = new Set<string>();
        const hold = async (k: string, on: boolean) => { if (on !== held.has(k)) { if (on) { held.add(k); await keys.down(k); } else { held.delete(k); await keys.up(k); } } };
        let before = await me();
        await until('A to be back at the stand', 60000, async () => {
            const q = await me(), s = await probe(a, (e) => e.bikes().prompt);
            if (s === 'park') return true;
            const d = Math.hypot(q.x - run.at[0], q.z - run.at[1]);
            const v = q.ticks > before.ticks ? (Math.hypot(q.x - before.x, q.z - before.z) * 60) / (q.ticks - before.ticks) : 0;
            before = q;
            const turn = Math.atan2(-(run.at[0] - q.x), -(run.at[1] - q.z)) - q.yaw, t = Math.atan2(Math.sin(turn), Math.cos(turn));
            await hold('KeyA', t > 0.15); await hold('KeyD', t < -0.15);
            await hold('KeyW', Math.abs(t) < 0.5 && v < (d > 8 ? 5 : 2));
            await hold('KeyS', v > (d > 8 ? 7 : 2.5));
            return false;
        }, 60).finally(async () => { for (const k of [...held]) await hold(k, false); });
        await a.page.locator('.bike-prompt', { hasText: 'Ställ cykeln' }).tap({ timeout: 10000 * SLOW });
        await until('A to be off it, it standing in the stand', 10000, () => probe(a, (e, n) => { const s = e.bikes(); return !s.mine && s.slots.some((x) => x[4] === n); }, id));
        await until('B to see it in the stand', 15000, () => probe(b, (e, n) => e.bikes().slots.some((x) => x[4] === n), id));
        const ok = top > 5.5;
        report('bike', ok, `A took a bicycle from ${run.what}, rode ${Math.hypot(end.x - start.x, end.z - start.z).toFixed(1)} m at up to ${top.toFixed(1)} m/s (must be > 5.5) and parked it there again: B saw it gone, A riding (${off.d.toFixed(2)} m off) and it back`);
    } catch (e) {
        const s = await probe(a, (e) => JSON.stringify({ p: e.player(), prompt: e.bikes().prompt, mine: e.bikes().mine })).catch(() => '');
        report('bike', false, `${run.what}: ${(e as Error).message} ${s}`);
    } finally {
        if (was) await a.page.setViewportSize(was).catch(() => {});
    }
}

async function checkCars(a: P, b: P) {
    try {
        await until('cars on both pages', 60000, async () => (await Promise.all([a, b].map((p) => probe(p, (e) => e.cars().length)))).every((n) => n > 0), 1000);
        // ask both where every car is at the same server time, once both have heard the same messages
        let shared = 0, worst = 0, samples = 0;
        for (let i = 0; i < 40 && samples < 10; i++) {
            await sleep(250);
            const T = (await probe(a, (e) => e.serverNow())) + 200;
            const [sa, sb] = await Promise.all([a, b].map((p) => probe(p, (e, t) => [e.carsHeard(), e.cars(t as number)] as const, T)));
            if (sa[0] !== sb[0]) continue; // one is still handling the newest message
            samples++;
            const mb = new Map(sb[1].map((c) => [c[0], c]));
            for (const c of sa[1]) {
                const o = mb.get(c[0]);
                if (!o) continue;
                shared++;
                worst = Math.max(worst, Math.hypot(c[1] - o[1], c[2] - o[2]));
            }
        }
        const ok = shared > 0 && worst < 0.05;
        report('cars', ok, `${shared} car positions compared in ${samples} samples at the same server time, worst difference ${worst.toFixed(4)} m (must be < 0.05)${shared === 0 ? ' (no car seen by both)' : ''}`);
    } catch (e) {
        report('cars', false, (e as Error).message);
    }
}

/** A spot for B far from A (beyond the interest area, so only the town map's roster knows it):
 *  the street side of the first address 600..900 m from the station square, in name order. */
function farSpot(): { at: XZ; yaw: number; label: string } {
    const d = JSON.parse(readFileSync(join(ROOT, 'town/addresses.gen.json'), 'utf8')) as { addresses: { a: string; sx: number; sz: number; yaw: number }[] };
    const a = [...d.addresses].sort((p, q) => (p.a < q.a ? -1 : p.a > q.a ? 1 : 0))
        .find((q) => { const m = Math.hypot(q.sx - HOME[0], q.sz - HOME[1]); return m > 600 && m < 900; });
    if (!a) throw new Error('no address 600..900 m from the station square for the map check');
    return { at: [a.sx, a.sz], yaw: a.yaw, label: a.a };
}

/** B goes far away; A opens the town map (the map button), finds B in the people list, taps
 *  "Gå till": A must land on the ground a few metres from B. */
async function checkMap(a: P, b: P) {
    try {
        const far = farSpot();
        await place(b, far.at, far.yaw);
        const idB = await probe(b, (e) => e.state().id);
        const pb = (await probe(b, (e) => e.player()))!;
        await a.page.locator('.dock-map').tap({ timeout: 10000 });
        const seen = await until('B on A\'s town map', 15000, () => probe(a, (e, id) => {
            const m = e.map(), r = m.roster.find((q) => q[0] === id);
            const near = e.peers().some((q) => q[0] === id); // B must not be in A's interest area
            return m.open && r && m.drawn.some((d) => d[0] === id) && !near ? r : null;
        }, idB));
        const off = Math.hypot(seen[2] - pb.x, seen[3] - pb.z);
        if (off > 2) throw new Error(`A's map shows B ${off.toFixed(1)} m from where B is`);
        await a.page.locator('.map-people-btn').tap();
        await a.page.locator(`.map-person[data-id="${idB}"]`).tap({ timeout: 10000 });
        await a.page.locator('.map-go').tap({ timeout: 10000 });
        const landed = await until('A to land beside B', 60000, () => probe(a, (e) => {
            const s = e.state(), me = e.player(), m = e.map();
            if (s.travelling || !me || m.open) return null;
            const g = e.ground(me.x, me.z);
            return g == null ? null : { ...me, above: me.y - g };
        }), 500);
        const gap = Math.hypot(landed.x - pb.x, landed.z - pb.z);
        const ok = gap > 1 && gap < 8 && landed.above > -0.2 && landed.above < 2;
        report('map', ok, `B jumped to ${far.label} (${Math.hypot(pb.x - HOME[0], pb.z - HOME[1]).toFixed(0)} m off); A's town map showed B ${off.toFixed(1)} m from where B is; `
            + `A tapped Gå till: landed ${gap.toFixed(2)} m from B (must be 1..8), body centre ${landed.above.toFixed(2)} m above the ground (must be -0.2..2)`);
    } catch (e) {
        report('map', false, (e as Error).message);
    }
}

/** Two players in two of the kommun's towns, far outside each other's interest area: both have the same
 *  number of players online, each finds the other in the map's people list, where they are, and
 *  "Gå till" lands beside them. From the square to Diö and back, then to Liatorp. */
async function checkOnline(a: P, b: P) {
    const towns: [string, XZ][] = [['Diö', [5010, -9440]], ['Liatorp', [7735, -12622]]];
    // after a jump, software graphics on a busy machine may take half a minute to the next frame,
    // and a tap waits for a button that stands still for two
    const frames = { timeout: 90000 };
    /** `p` opens its map, finds `q` in the list and goes to them */
    const goTo = async (p: P, q: P, where: string) => {
        const id = await probe(q, (e) => e.state().id), at = (await probe(q, (e) => e.player()))!;
        await p.page.locator('.dock-map').tap(frames);
        // (the roster comes once a second: the first one may be from before a jump)
        await until(`${q.name} in ${where} on ${p.name}'s town map, within 2 m of where they are`, 15000, () => probe(p, (e, t) => {
            const [i, x, z] = t as [number, number, number], o = e.map().roster.find((v) => v[0] === i);
            return !!o && Math.hypot(o[2] - x, o[3] - z) < 2;
        }, [id, at.x, at.z] as [number, number, number]));
        await p.page.locator('.map-people-btn').tap(frames);
        await p.page.locator(`.map-person[data-id="${id}"]`).tap(frames);
        await p.page.locator('.map-go').tap(frames);
        const gap = await until(`${p.name} to land beside ${q.name} in ${where}`, 60000, () => probe(p, (e, t) => {
            const st = e.state(), me = e.player(), [x, z] = t as XZ;
            if (st.travelling || !me || e.map().open) return null;
            const g = e.ground(me.x, me.z), d = Math.hypot(me.x - x, me.z - z);
            return g == null || d > 50 ? null : { d, above: me.y - g };
        }, [at.x, at.z] as XZ), 500);
        if (gap.d < 1 || gap.d > 8 || gap.above < -0.2 || gap.above > 2) throw new Error(`${p.name} landed ${gap.d.toFixed(2)} m from ${q.name} in ${where}, ${gap.above.toFixed(2)} m above the ground`);
        return gap.d.toFixed(1);
    };
    try {
        const said: string[] = [];
        for (const [town, at] of towns) {
            await place(a, HOME, 0);
            await place(b, at, 0);
            // apart: neither is in the other's snapshots, both are in both numbers
            const n = await until(`both pages to count each other, B in ${town}`, 15000, async () => {
                const [x, y] = [await probe(a, (e) => [e.state().players, e.peers().length]), await probe(b, (e) => [e.state().players, e.peers().length])];
                return x[0] === y[0] && x[0]! >= 2 && y[1] === 0 ? x[0] : null;
            });
            const there = await goTo(a, b, town);
            await place(a, HOME, 0);
            said.push(`B in ${town}: ${n} online on both pages, A landed ${there} m from B, B ${await goTo(b, a, 'Älmhult')} m from A`);
        }
        report('online', true, said.join('; '));
    } catch (e) {
        report('online', false, (e as Error).message);
    }
}

/** The billboard's button on a desktop page: placed in front of the screen, the button shows
 *  inside the window (the desktop button is also a `.chip`, whose position: relative once pushed
 *  it above the page's top edge, where nobody could see it). */
async function checkEventsPrompt(d: P) {
    try {
        const v = viewpoint(4);
        await place(d, [v.x, v.z], v.yaw);
        await glimpse(d);
        const box = await until('the billboard\'s button to show on the desktop page', 30000, async () => {
            if (!(await probe(d, (x) => x.events().near))) return null;
            return d.page.locator('.ev-prompt').boundingBox();
        });
        const size = d.page.viewportSize()!;
        const inside = box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height;
        report('desktop', inside, `desktop page in front of the screen: button at ${box.x.toFixed(0)},${box.y.toFixed(0)} `
            + `${box.width.toFixed(0)}×${box.height.toFixed(0)} in a ${size.width} × ${size.height} window (must be inside it)`);
    } catch (e) {
        report('desktop', false, `desktop page: ${(e as Error).message}`);
    }
}

/** Historiken in kommunhuset (AGENTS.md section 41): the touch page stands in front of the kiosk,
 *  its prompt shows, the view opens with every piece of news in the build (history told afterwards
 *  too), a word narrows it, a piece opens whole, and "Ta mig dit" takes the player to its place. */
async function checkHistory(a: P) {
    try {
        // on the square before kommunhuset, so its tile is loaded
        if (!a.page || a.closed) await enter(a, [200, -36], -Math.PI / 2);
        const k = await until('the kiosk to be found (tile +0_+0 loaded)', 60000, async () => (await probe(a, (e) => e.history())).kiosk);
        await place(a, [k.x, k.z], k.yaw);
        const st = await until('the kiosk\'s button to show', 30000, async () => {
            const h = await probe(a, (e) => e.history());
            return h.near && await a.page.locator('.hi-prompt').isVisible() ? h : null;
        });
        await a.page.locator('.hi-prompt').dispatchEvent('click');
        const all = await until('the view with every piece of news', 20000, async () => {
            const h = await probe(a, (e) => e.history());
            const n = await a.page.locator('.hi .hi-card').count();
            return h.open && h.count > 0 && n === h.count ? n : 0;
        });
        const told = await probe(a, (e) => e.history().count - e.history().fresh);
        await a.page.locator('.hi-search input').fill('buss');
        const found = await until('the search to narrow the list', 10000, async () => {
            const n = await a.page.locator('.hi .hi-card').count();
            return n > 0 && n < all ? n : 0;
        });
        // a bus: its place is at the station, far from here
        await a.page.locator('.hi .hi-card').first().dispatchEvent('click');
        await until('a piece shown whole', 10000, async () => await a.page.locator('.hi-detail').count() > 0);
        const go = a.page.locator('.hi-detail .hi-go');
        let went = 'no place to go to';
        if (await go.count()) {
            const before = (await probe(a, (e) => e.player()))!;
            await go.dispatchEvent('click');
            await until('the view to close and the player to jump', 60000, async () => {
                const h = await probe(a, (e) => e.history()), p = (await probe(a, (e) => e.player()))!;
                return !h.open && Math.hypot(p.x - before.x, p.z - before.z) > 20;
            });
            const p = (await probe(a, (e) => e.player()))!;
            went = `jumped to ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
            // the server takes one jump a second: the next step's, sooner, would leave the player here to
            // the server ("teleporting too often") while its page stands by the disc golf board
            await sleep(1500);
        } else {
            await a.page.locator('.hi-x').dispatchEvent('click');
        }
        const closed = !(await probe(a, (e) => e.history().open)) && await a.page.locator('.hi').count() === 0;
        report('history', closed && found < all && st.near, `in front of the kiosk: button showed; opened: ${all} pieces (${told} told afterwards); "buss" left ${found}; the first piece: ${went}; closed`);
    } catch (e) {
        report('history', false, (e as Error).message);
    }
}

/** The event billboard on Stortorget: A walks up to its screen, the button shows, A opens the
 *  events (the server's sample: no feed and no network in CI), sees them, picks one (its page
 *  links out), can't walk while the view is open, and closes it. */
async function checkEvents(a: P) {
    try {
        const near = viewpoint(5), back = viewpoint(9);
        await place(a, [back.x, back.z], back.yaw);
        await walk(a, [near.x, near.z], 4);
        const st = await until('the billboard\'s button to show', 20000, async () => {
            const e = await probe(a, (x) => x.events());
            return e.near && await a.page.locator('.ev-prompt').isVisible() ? e : null;
        });
        if (st.drawn < 1) throw new Error('the billboard\'s screen has drawn nothing');
        // the touch page is small: the prompt sits above its top edge, so press it without scrolling
        await a.page.locator('.ev-prompt').dispatchEvent('click');
        const cards = await until('the events view with events in it', 20000, async () => {
            const e = await probe(a, (x) => x.events());
            const n = await a.page.locator('.ev-view .ev-card').count();
            return e.open && n > 0 ? n : 0;
        });
        // the player stands still while it is open: once it has stopped from walking up, hold W
        // for a second of game time
        let was = (await probe(a, (e) => e.player()))!;
        await until('the player to stop', 30000, async () => {
            const t = await probe(a, (e) => e.physics().ticks);
            await until('a moment of game time', 10000, () => probe(a, (e, n) => e.physics().ticks > (n as number) + 15, t), 100);
            const p = (await probe(a, (e) => e.player()))!;
            const still = Math.hypot(p.x - was.x, p.z - was.z) < 0.005;
            was = p;
            return still;
        }, 100);
        const p0 = was;
        const t0 = await probe(a, (e) => e.physics().ticks);
        await a.page.keyboard.down('KeyW');
        try { await until('a second of game time', 30000, () => probe(a, (e, n) => e.physics().ticks > (n as number) + 60, t0)); } finally { await a.page.keyboard.up('KeyW'); }
        const p1 = (await probe(a, (e) => e.player()))!;
        const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        await a.page.locator('.ev-view .ev-card').first().dispatchEvent('click');
        const href = await a.page.locator('.ev-detail .ev-link').getAttribute('href', { timeout: 10000 * SLOW });
        await a.page.locator('.ev-close').dispatchEvent('click');
        await until('the events view to close', 10000, async () => !(await probe(a, (e) => e.events().open)) && await a.page.locator('.ev-view').count() === 0);
        const ok = moved < 0.05 && !!href?.startsWith('https://') && st.count > 0;
        report('events', ok, `walked up to the billboard: button showed (screen drew ${st.drawn} slide(s), source ${st.source}, ${st.count} events); `
            + `opened: ${cards} events listed; W held for a second moved the player ${moved.toFixed(3)} m (must be < 0.05); an event's link: ${href ?? 'none'} (must be https); closed`);
    } catch (e) {
        report('events', false, (e as Error).message);
    }
}

/** When the townsfolk are looked at: a weekday lunch hour (Swedish winter time). */
const FOLK_AT = Date.UTC(2026, 11, 8, 11, 5);

/** The townsfolk: A and B see the same people at the same places, none of them inside a building. */
async function checkFolk(a: P, b: P) {
    try {
        for (const p of [a, b]) await probe(p, (e, ms) => e.folkAt(ms as number), FOLK_AT);
        const near = (l: [string, number, number][], me: Player) => l.filter((f) => Math.hypot(f[1] - me.x, f[2] - me.z) < 150);
        let last = '';
        const same = await until('both to show at least 4 of the same townsfolk', 90000, async () => {
            const [me, t] = await probe(a, (e) => [e.player()!, e.serverNow()] as const);
            const [fa, fb, drawn] = [await probe(a, (e, x) => e.folk(x as number), t), await probe(b, (e, x) => e.folk(x as number), t), await probe(a, (e) => e.folkDrawn())];
            const pairs = near(fa, me).flatMap((f) => { const g = fb.find((x) => x[0] === f[0]); return g ? [[f, g] as const] : []; });
            last = `A has ${near(fa, me).length}, B ${near(fb, me).length}, both ${pairs.length}; A draws ${drawn.length}`;
            return pairs.length >= 4 && drawn.length >= 4 ? { pairs, drawn } : null;
        }, 500).catch((e) => { throw new Error(`${(e as Error).message} (${last})`); });
        const off = Math.max(...same.pairs.map(([f, g]) => Math.hypot(f[1] - g[1], f[2] - g[2])));
        const inside = same.drawn.filter(([, x, z]) => {
            const f = join(ROOT, 'town', 'tiles', tileIdAt(x, z), 'tile.gen.json');
            return existsSync(f) && (JSON.parse(readFileSync(f, 'utf8')) as { buildings: { kind: string; footprint: XZ[] }[] }).buildings.some((h) => h.kind !== 'roof' && h.kind !== 'carport' && inRing(h.footprint, x, z));
        });
        report('folk', off < 0.05 && !inside.length, `${last}: the same people at most ${off.toFixed(2)} m apart (must be under 0.05), ${inside.length ? `inside a building: ${inside.map((f) => f.join(' ')).join('; ')}` : 'nobody inside a building'}`);
    } catch (e) {
        report('folk', false, (e as Error).message);
    } finally {
        for (const p of [a, b]) await probe(p, (e) => e.folkAt(null)).catch(() => {});
    }
}

/** The shop fronts: A goes to Systembolaget, and it is open on a Wednesday at noon, closed that
 *  night and on Sunday (the places go by the time of the week the check gives them). */
async function checkPlaces(a: P) {
    const name = 'Systembolaget';
    try {
        const { places } = JSON.parse(readFileSync(join(ROOT, 'town/places.gen.json'), 'utf8')) as { places: { name: string; door?: { x: number; z: number; nx: number; nz: number } }[] };
        const d = places.find((p) => p.name === name)!.door!;
        await place(a, [d.x + 5 * d.nx, d.z + 5 * d.nz], Math.atan2(d.nx, d.nz));
        const at = (day: number, hour: number) => until(`${name}'s front to be drawn`, 30000, async () => {
            const r = await probe(a, (e, t) => e.places(t as { day: number; min: number }), { day, min: hour * 60 });
            // the front follows within half a second: look again after a moment
            await sleep(1500);
            const s = await probe(a, (e) => e.places());
            return s.time.day === r.time.day && s.near.find((p) => p.name === name);
        });
        const noon = await at(2, 12), night = await at(2, 23), sunday = await at(6, 12);
        await at(2, 12);
        // looking at its door: its tag says until when
        const tag = await until('the tag over it', 20000, async () => { const t = (await probe(a, (e) => e.places())).tag; return t === `${name}: Öppet till 18` && t; });
        // up to its door: it opens for us, shuts behind us, and stays shut at night
        const door = async () => (await probe(a, (e) => e.places())).near.find((p) => p.name === name)?.door ?? 0;
        const step = (m: number) => place(a, [d.x + m * d.nx, d.z + m * d.nz], Math.atan2(d.nx, d.nz));
        await step(1.2);
        await until(`${name}'s door to open for a customer`, 15000, async () => await door() === 1);
        await step(6);
        await until(`${name}'s door to shut behind them`, 15000, async () => await door() === 0);
        await at(2, 23);
        await step(1.2);
        await sleep(3000);
        const shut = await door() === 0;
        const n = (await probe(a, (e) => e.places(null))).near.length;
        report('places', noon.open && !night.open && !sunday.open && tag === `${name}: Öppet till 18` && shut,
            `${n} shop fronts drawn near ${name}: it is ${[noon, night, sunday].map((p) => (p.open ? 'open' : 'closed')).join(' / ')} on Wednesday at noon / at 23 / on Sunday at noon (must be open / closed / closed); looking at its door: "${tag}"; the door opens for a customer, at night it stays ${shut ? 'shut' : 'OPEN'}`);
        // a street of houses: its bins stand by the houses on a Tuesday, by the road on a Thursday, its collection day
        const bins = async (date: string, ok: (out: number) => boolean) => {
            await probe(a, (e, q) => e.sky(q as string), `time=9&date=${date}`);
            return until(`the bins on ${date}`, 30000, async () => { const r = (await probe(a, (e) => e.places())).routine; return r.bins > 0 && ok(r.out) && r; });
        };
        await probe(a, (e) => e.sky('time=9&date=2026-06-09'));
        await place(a, [602, -452], 0);
        const home = await bins('2026-06-09', (out) => out === 0), away = await bins('2026-06-11', (out) => out > 0);
        await probe(a, (e, s) => e.sky(s as string), new URLSearchParams(NOON).toString());
        report('places', true, `wheelie bins: ${home.bins} near the houses of a street, ${home.out} by the road on a Tuesday, ${away.out} on Thursday, its collection day`);
    } catch (e) {
        report('places', false, (e as Error).message);
    }
}

/** The radio: A and B tune in to the same station and play the same file from the same server
 *  time (the schedule is computed in each page from the manifest and the server clock); a key
 *  press is the gesture that lets the page's audio start. Then both turn it off. */
async function checkRadio(a: P, b: P) {
    try {
        for (const p of [a, b]) { await probe(p, (e) => e.tune('mockeln')); await p.page.keyboard.press('Shift'); }
        const both = await until('both pages to play the same item of Möckeln FM', 30000, async () => {
            const [ra, rb] = [await probe(a, (e) => e.radio()), await probe(b, (e) => e.radio())];
            return ra.loaded && rb.loaded && ra.src && ra.started && rb.started && ra.src === rb.src && ra.at === rb.at ? [ra, rb] : null;
        }, 250);
        const [ra, rb] = both;
        // where each page is in the item, as its own speakers have it, against the shared schedule
        const off = [ra, rb].map((r) => Math.abs(r.pos! - (r.t - r.at!) / 1000));
        for (const p of [a, b]) await probe(p, (e) => e.tune(''));
        const quiet = await until('the radio to turn off', 10000, async () => {
            const [x, y] = [await probe(a, (e) => e.radio()), await probe(b, (e) => e.radio())];
            return !x.src && !y.src && !x.station && !y.station;
        });
        const ok = off.every((d) => d < 0.3) && quiet;
        report('radio', ok, `both tuned in to Möckeln FM: playing ${ra.src} from server time ${ra.at} (sound ${ra.blocked ? 'held back by the browser' : 'on'}), `
            + `each ${off.map((d) => d.toFixed(3)).join(' / ')} s off the schedule (must be < 0.3); turned off`);
    } catch (e) {
        report('radio', false, (e as Error).message);
    }
}

/** The town's sounds on A: a key press lets the audio start, layers play; the menu's "Omgivning"
 *  slider all the way down silences them, all the way up makes them louder than the default;
 *  walking makes footsteps. */
async function checkAmbience(a: P) {
    try {
        await a.page.keyboard.press('Shift');
        const first = await until('the town\'s sounds to play', 20000, async () => {
            const s = await probe(a, (e) => e.ambience());
            return s.running && s.layers.length > 0 && s.volume > 0.1 ? s : null;
        });
        await a.page.locator('.dock-menu').dispatchEvent('click');
        const slider = a.page.locator('.menu-sounds input[type=range]');
        await slider.fill('0', { timeout: 10000 * SLOW });
        await until('the sounds to fade out at volume 0', 10000, async () => { const s = await probe(a, (e) => e.ambience()); return s.target === 0 && s.volume < 0.01; });
        await slider.fill('1');
        const loud = await until('the sounds to come back at full volume', 10000, async () => { const s = await probe(a, (e) => e.ambience()); return s.volume > 0.95 ? s : null; });
        await slider.fill('0.7');
        await a.page.locator('.dock-menu').dispatchEvent('click');
        // walking (backwards: it may stand at a wall) makes footsteps
        await a.page.keyboard.down('KeyS');
        let steps = 0;
        try { steps = await until('footsteps while walking', 20000, async () => { const s = await probe(a, (e) => e.ambience()); return s.shots >= loud.shots + 2 ? s.shots - loud.shots : 0; }); } finally { await a.page.keyboard.up('KeyS'); }
        report('ambience', true, `walking made ${steps} sounds; sounds play (${first.layers.join(', ')}; gain ${first.volume.toFixed(2)}); the menu's volume at 0 silenced them, at 1 set the gain to ${loud.volume.toFixed(2)}`);
    } catch (e) {
        report('ambience', false, `${(e as Error).message}; ${JSON.stringify(await probe(a, (e) => e.ambience()).catch(() => null))}`);
    }
}

/** The mic switch: on a touch screen the mic button turns it on (the browser asks for the mic: the
 *  check's Chromium has a fake one) and off again, the menu's switch agrees both times; U does the
 *  same (a desktop's key). There is no push-to-talk: nothing is heard while it is off. */
async function checkMic(a: P) {
    const voice = () => probe(a, (e) => e.voice());
    const menuSays = async () => {
        await a.page.locator('.dock-menu').dispatchEvent('click');
        const on = await a.page.locator('.menu-row', { hasText: 'Mikrofon' }).locator('input').isChecked({ timeout: 10000 * SLOW });
        await a.page.locator('.dock-menu').dispatchEvent('click');
        return on;
    };
    try {
        if (await a.page.locator('.tb-talk, .tb-open').count()) throw new Error('a push-to-talk or open-mic button is still there');
        const btn = a.page.locator('.tb-mic');
        if (await btn.count() !== 1) throw new Error('no mic button (.tb-mic) on the touch screen');
        if ((await voice()).on) throw new Error('the mic is on before the player turned it on');
        await btn.dispatchEvent('pointerdown');
        await until('the mic on and heard after a tap on its button', 10000 * SLOW, async () => { const v = await voice(); return v.on && v.talking; });
        if (!(await btn.getAttribute('class'))?.includes('on')) throw new Error('the button does not show that the mic is on');
        if (!await menuSays()) throw new Error('the menu\'s switch does not say the mic is on');
        await btn.dispatchEvent('pointerdown');
        await until('the mic off after another tap', 5000, async () => !(await voice()).on && !(await voice()).talking);
        if (await menuSays()) throw new Error('the menu\'s switch still says the mic is on');
        await a.page.keyboard.press('KeyU');
        await until('U to turn the mic on', 5000, async () => (await voice()).on);
        await a.page.keyboard.press('KeyU');
        await until('U again to turn it off', 5000, async () => !(await voice()).on);
        report('mic', true, 'off at first; the mic button turned it on (the mic opened, others hear it) and off, the menu agreed both times, U did the same');
    } catch (e) {
        report('mic', false, `${(e as Error).message}; ${JSON.stringify(await voice().catch(() => null))}`);
    }
}

type Who = Awaited<ReturnType<Probe['who']>>;

/** A third player joins with A's name, from Node (no page): POST /api/join through the preview,
 *  then `hello` on the server's socket with the token, standing beside A. Returns the socket. */
async function clashOf(name: string, at: XZ): Promise<WebSocket> {
    const r = await fetch(`${CLIENT}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json', origin: CLIENT }, body: JSON.stringify({ name }) });
    const j = await r.json() as { token?: string; error?: string };
    if (!j.token) throw new Error(`/api/join for "${name}": HTTP ${r.status} ${j.error ?? ''}`);
    const ws = new WebSocket(`ws://127.0.0.1:${SERVER_PORT}/ws`);
    await new Promise<void>((ok, fail) => { ws.onopen = () => ok(); ws.onerror = () => fail(new Error('no socket to the server')); });
    ws.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, token: j.token, name: 'not this' }));
    const state = () => ws.send(JSON.stringify({ type: 'state', state: { kind: 'player', x: at[0] + 1.5, y: 140, z: at[1], yaw: 0, vx: 0, vy: 0, vz: 0, anim: 'idle' } }));
    state();
    const timer = setInterval(() => { if (ws.readyState === WebSocket.OPEN) state(); else clearInterval(timer); }, 200);
    return ws;
}

/** Who is who: each page sees the other's name, pid and figure; a third "ann" becomes "ann 2"; B
 *  reloads and comes back with the same pid, and A sees one B. */
async function checkIdentity(a: P, b: P) {
    try {
        const [ida, idb] = await Promise.all([a, b].map((p) => probe(p, (e) => e.state().id)));
        const sees = (w: Who, id: number) => w.others.find((o) => o.id === id);
        const both = await until('both pages to know who the other is', 30000, async () => {
            const [wa, wb] = await Promise.all([probe(a, (e) => e.who()), probe(b, (e) => e.who())]);
            const bOnA = sees(wa, idb!), aOnB = sees(wb, ida!);
            return bOnA?.pid && aOnB?.pid ? { wa, wb, bOnA, aOnB } : null;
        });
        const { wa, wb, bOnA, aOnB } = both;
        const problems: string[] = [];
        if (!/^p_[A-Za-z0-9]{10}$/.test(wa.me.pid) || !/^p_[A-Za-z0-9]{10}$/.test(wb.me.pid)) problems.push(`pids ${wa.me.pid} / ${wb.me.pid} are not signed public ids`);
        if (wa.me.pid === wb.me.pid) problems.push('A and B have the same pid');
        if (bOnA.pid !== wb.me.pid || bOnA.name !== 'bo' || bOnA.look !== wb.me.look) problems.push(`A sees B as ${JSON.stringify(bOnA)}, B is ${JSON.stringify(wb.me)}`);
        if (aOnB.pid !== wa.me.pid || aOnB.name !== 'ann' || aOnB.look !== wa.me.look) problems.push(`B sees A as ${JSON.stringify(aOnB)}, A is ${JSON.stringify(wa.me)}`);
        if (wa.me.look === wb.me.look) problems.push(`A and B have the same look ${wa.me.look}`);
        if (problems.length) throw new Error(problems.join('; '));
        report('identity', true, `A (${wa.me.pid}) sees "bo" ${bOnA.pid} with look ${bOnA.look}; B (${wb.me.pid}) sees "ann" ${aOnB.pid} with look ${aOnB.look}`);

        // a name clash: another "ann" walks in next to A
        const pa = (await probe(a, (e) => e.player()))!;
        const ws = await clashOf('ann', [pa.x, pa.z]);
        try {
            const other = await until('A to see the second "ann"', 30000, async () => {
                const w = await probe(a, (e) => e.who());
                return w.others.find((o) => o.pid && o.pid !== wb.me.pid && o.pid !== wa.me.pid) ?? null;
            });
            report('identity', other.name === 'ann 2', `a second player joining as "ann" is shown to A as "${other.name}" (must be "ann 2"), pid ${other.pid}`);
        } finally {
            ws.close();
        }

        // B opens the wardrobe (K), puts on a sun hat, a hoodie and a skirt: A sees the new figure
        await b.page.keyboard.press('KeyK', { delay: 50 });
        for (const [kind, value] of [['hat', 'sunhat'], ['top', 'hoodie'], ['bottom', 'skirt']]) {
            await b.page.click(`[data-kind="${kind}"][data-value="${value}"]`, { timeout: 15000 * SLOW });
        }
        await b.page.click('.kc-go', { timeout: 15000 * SLOW });
        const dressed = await until('A to see B in the new clothes', 30000, async () => {
            const w = await probe(a, (e) => e.who());
            const l = decodeLook(sees(w, idb!)?.look);
            return l && l.hat === 'sunhat' && l.top === 'hoodie' && l.bottom === 'skirt' ? sees(w, idb!)!.look : null;
        });
        report('identity', true, `B changed clothes in the wardrobe: A sees B's look ${dressed} (sun hat, hoodie, skirt; before ${wb.me.look})`);

        // B reloads: the session cookie brings the same player back, in the same clothes
        const t = Date.now();
        await freeze(a, true);
        try {
            await b.page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 * SLOW });
            await joinAndSettle(b, runs.wall!.from, t, false);
        } finally { await freeze(a, false); }
        const idb2 = await probe(b, (e) => e.state().id);
        const back = await until('A to see B again after the reload', 30000, async () => {
            const [w, w2] = await Promise.all([probe(a, (e) => e.who()), probe(b, (e) => e.who())]);
            const named = w.others.filter((o) => o.name.startsWith('bo'));
            return sees(w, idb2) && !sees(w, idb!) ? { w2, named, seen: sees(w, idb2)! } : null;
        });
        const same = back.w2.me.pid === wb.me.pid && back.seen.pid === wb.me.pid && back.seen.name === 'bo' && back.seen.look === dressed && back.named.length === 1;
        report('identity', same, `B reloaded: pid ${back.w2.me.pid} (before ${wb.me.pid}), new connection #${idb2} (before #${idb}); A sees ${back.named.map((o) => `"${o.name}" ${o.pid} ${o.look}`).join(', ')} (must be one "bo" with the same pid and look ${dressed})`);
    } catch (e) {
        report('identity', false, (e as Error).message);
    }
}

/** The disc golf course's board and first tee, from its games.json (tile +2_-3). */
const COURSE = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+2_-3/games.json'), 'utf8')).boards[0] as { id: string; x: number; z: number; holes: { tee: { x: number; z: number }; basket: { x: number; z: number } }[] };
const COURSE_BOARD = { x: COURSE.x, z: COURSE.z };

/** Each game's own lobby: A walks up to the disc golf board, its prompt's Spela opens the disc golf
 *  lobby (its course map, the sessions, the ways in); Ny runda makes a lobby of A's own, shown as the
 *  waiting room in the same screen; Lämna; then Alla spel (L) opens kurragömma's own lobby. Each
 *  screen fits a phone in both ways round with nothing past its edge, and no words or figures of its
 *  art under the title, the tagline or the bar. */
async function checkLobby(a: P) {
    const shown = (sel: string) => a.page.evaluate((q) => { const e = document.querySelector(q); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, sel);
    const click = (sel: string) => a.page.evaluate((q) => { const e = document.querySelector<HTMLElement>(q); if (!e) throw new Error(`no ${q}`); e.click(); }, sel);
    const wider = () => a.page.evaluate(() => Array.from(document.querySelectorAll('.gl-body *, .gl-title, .game-bar')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''}`).slice(0, 3));
    // the art's words and figures under the title, its tagline or the bar (the header is low on a phone held sideways)
    const crowded = () => a.page.evaluate(() => {
        const box = (e: Element) => e.getBoundingClientRect();
        const meet = (p: DOMRect, q: DOMRect) => p.width > 0 && q.width > 0 && p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1;
        const over = ['.gl-title h1', '.gl-title span', '.game-bar'].map((q) => ({ q, e: document.querySelector(q) })).filter((o): o is { q: string; e: Element } => !!o.e);
        const out: string[] = [];
        for (const e of document.querySelectorAll('.gl-head .gl-art text, .gl-head .gl-fig')) {
            const hit = over.find((o) => meet(box(e), box(o.e)));
            if (hit) out.push(`${e.tagName.toLowerCase() === 'text' ? `"${e.textContent}"` : 'a figure'} under ${hit.q}`);
        }
        return out.slice(0, 3);
    });
    try {
        await place(a, [COURSE_BOARD.x + 3, COURSE_BOARD.z], 0);
        await until('the board\'s prompt', 20000, () => shown('.lk-join .lk-btn'));
        await click('.lk-join .lk-btn');
        await until('the disc golf lobby', 10000, () => shown('.gl[data-kind="discgolf"] .dgl-map'));
        const was = a.page.viewportSize();
        const off: string[] = [];
        for (const [w, h] of [[390, 844], [844, 390]] as const) {
            await a.page.setViewportSize({ width: w, height: h });
            await sleep(300);
            const o = [...await wider(), ...await crowded()];
            if (o.length) off.push(`${w} × ${h}: ${o.join(', ')}`);
        }
        await click('.gl-actions .gl-btn:nth-child(2)');                    // Ny runda
        await until('the waiting room', 20000, () => shown('.gl-room .lb-seat.lb-me'));
        const g = await probe(a, (e) => e.games());
        const mine = g.games.find((q) => q.id === g.mine);
        await probe(a, (e) => e.play('leave'));
        await until('the lobby to list no session of A', 10000, async () => !(await shown('.gl-room')));
        await a.page.keyboard.press('Escape');
        await a.page.keyboard.press('KeyL');
        await until('Alla spel', 10000, () => shown('.hub-tile[data-kind="kurragomma"]'));
        await click('.hub-tile[data-kind="kurragomma"]');
        await until("kurragömma's lobby", 10000, () => shown('.gl[data-kind="kurragomma"] .khl-steps'));
        for (const [w, h] of [[390, 844], [844, 390]] as const) {
            await a.page.setViewportSize({ width: w, height: h });
            await sleep(300);
            const o = [...await wider(), ...await crowded()];
            if (o.length) off.push(`kurragömma ${w} × ${h}: ${o.join(', ')}`);
        }
        await a.page.keyboard.press('Escape');
        if (was) await a.page.setViewportSize(was);
        report('lobby', !!mine && mine.phase === 'lobby' && mine.board === COURSE.id && !off.length, `the board's Spela opened disc golf's lobby; Ny runda made lobby ${mine?.id} (${mine?.phase} at ${mine?.board}) shown as its waiting room; Alla spel opened kurragömma's lobby; ${off.length ? `past the edge or crowded: ${off.join('; ')}` : 'nothing past the edge, nor under the title or the bar, at 390 × 844 and 844 × 390'}`);
    } catch (e) {
        report('lobby', false, (e as Error).message);
    }
}

/** Lokstallarna's first machine of each game. */
function machines() {
    const hall = arcade(JSON.parse(readFileSync(join(ROOT, 'town/tiles/-1_-2/tile.gen.json'), 'utf8')))!;
    return new Map([...hall.machines].reverse().map((m) => [m.game, m]));
}

/** What the arcade leaves on the page (arcade/Arcade.tsx, ArcadeHud.tsx), as far as the check reads it. */
type Cabinet = {
    ui: { near: string; game: string; open: boolean };
    session: { id: string; phase: string; module?: unknown; view?: unknown; canvas: HTMLCanvasElement; game: { step(pad: { right: boolean }, hit: unknown): void } } | null;
};
const cabinet = <T>(p: P, fn: (c: Cabinet) => T): Promise<T> => p.page.evaluate((src) => {
    const c = (window as unknown as { __arcade?: Cabinet }).__arcade;
    if (!c) throw new Error('window.__arcade is missing');
    return (0, eval)(`(${src})`)(c);
}, fn.toString()) as Promise<T>;

/** The open machine's screen as it draws it: brightness spread, colours, and a small grey copy to compare with. */
const cabinetPicture = (p: P) => p.page.evaluate(() => new Promise<{ spread: number; colours: number; grey: number[] }>((done) => {
    // asked for after the machine's own frame, so it runs after it, while a WebGL canvas still holds the picture
    requestAnimationFrame(() => {
        const from = (window as unknown as { __arcade: Cabinet }).__arcade.session!.canvas;
        const g = new OffscreenCanvas(120, 90).getContext('2d')!;
        g.drawImage(from, 0, 0, 120, 90);
        const d = g.getImageData(0, 0, 120, 90).data, grey: number[] = [], seen = new Set<number>();
        for (let i = 0; i < d.length; i += 4) {
            grey.push(Math.round(0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!));
            seen.add(((d[i]! >> 4) << 8) | ((d[i + 1]! >> 4) << 4) | (d[i + 2]! >> 4));
        }
        const mean = grey.reduce((x, y) => x + y, 0) / grey.length;
        done({ spread: Math.sqrt(grey.reduce((x, y) => x + (y - mean) ** 2, 0) / grey.length), colours: seen.size, grey });
    });
}));

/** A plays the machines the change is about (every game's, when it isn't about some), one after the other. */
async function checkArcade(a: P) {
    const all = machines();
    const games = TODO.cabinets ?? [...all.keys()].filter((g) => !TODO.not?.includes(g));
    for (const game of games) {
        const m = all.get(game), t = Date.now(), errs = a.errors.length;
        if (!m) { report('arcade', false, `${game}: no machine in Lokstallarna plays it`); continue; }
        try {
            const [x, z] = standOf(m);
            // the first jump into the hall may land some metres beside a machine, while the hall is still being
            // made (landJump.ts): in by the darts first, where there is room, then to the machine
            if (!a.page || a.closed) {
                await enter(a, runs.tree!.from, runs.tree!.yaw);
                const d = all.get('dart')!;
                await place(a, standOf(d), Math.atan2(d.fx, d.fz));
                await until('the machines in Lokstallarna', 60000, () => cabinet(a, (c) => c.ui.game).then((g) => g === 'dart'));
            }
            await place(a, [x, z], Math.atan2(m.fx, m.fz));
            await until(`"Spela" at ${game}'s machine`, 60000, () => cabinet(a, (c) => c.ui.game).then((g) => g === game));
            await a.page.keyboard.press('KeyX');
            // a machine that can't be opened says so in the console and shuts again
            const opened = async (what: string, ms: number, fn: () => Promise<boolean>) => until(what, ms, async () => {
                if (a.errors.length > errs) throw new Abort(`${what}: ${a.errors[errs]}`);
                return fn();
            }, 100);
            await opened(`${game} to load`, 60000, () => cabinet(a, (c) => c.session?.phase ?? '').then((p) => p === 'ready'));
            const three = await cabinet(a, (c) => ({ id: c.session!.id, needs: !!c.session!.module, has: !!c.session!.view }));
            const title = await cabinetPicture(a);
            // counted in the page's own frames: software WebGL can be seconds behind with one, and that is not the game's fault
            await a.page.evaluate(() => {
                const w = window as unknown as { __frames: number };
                w.__frames = 0;
                const f = () => { w.__frames++; if ((window as unknown as { __arcade: Cabinet }).__arcade.session) requestAnimationFrame(f); };
                requestAnimationFrame(f);
            });
            await a.page.keyboard.press('Space');
            await opened(`${game} to start`, 120000, async () => {
                const [phase, frames] = await a.page.evaluate(() => [(window as unknown as { __arcade: Cabinet }).__arcade.session?.phase, (window as unknown as { __frames: number }).__frames] as const);
                if (phase !== 'play' && frames > 60) throw new Abort(`${frames} frames after Space it is still '${phase}'`);
                return phase === 'play';
            });
            // what the game is stepped with from here on
            await cabinet(a, (c) => {
                const g = c.session!.game as Cabinet['session'] extends infer S ? NonNullable<S>['game'] & { stepSeats?: (pads: ({ right: boolean } | null)[], hits: unknown[]) => void } : never;
                const seen = { steps: 0, right: 0 };
                (window as unknown as { __steps: typeof seen }).__steps = seen;
                const step = g.step.bind(g), seats = g.stepSeats?.bind(g);
                g.step = (pad, hit) => { seen.steps++; if (pad.right) seen.right++; step(pad, hit); };
                if (seats) g.stepSeats = (pads, hits) => { seen.steps++; if (pads[0]?.right) seen.right++; seats(pads, hits); };
            });
            const before = await cabinetPicture(a);
            await a.page.keyboard.down('ArrowRight');
            const steps = await opened(`${game} to take a held key for half a second`, 120000, () => a.page.evaluate(() => (window as unknown as { __steps: { right: number } }).__steps.right > 30)).finally(() => a.page.keyboard.up('ArrowRight'));
            const now = await cabinetPicture(a);
            const moved = now.grey.filter((v, i) => Math.abs(v - before.grey[i]!) > 8).length;
            await a.page.keyboard.press('Escape');
            await opened(`${game} to close`, 10000, () => cabinet(a, (c) => !c.ui.open && !c.session));
            const drawn = [title, now].every((q) => q.spread > 8 && q.colours > 12);
            report('arcade', steps && three.id === game && three.has === three.needs && drawn && moved > 20 && a.errors.length === errs,
                `${game} (${m.id}): opened with X${three.needs ? `, its 3D view ${three.has ? 'drawn' : 'MISSING'}` : ''}; brightness spread ${title.spread.toFixed(0)} on the title, ${now.spread.toFixed(0)} in play (>8), ${title.colours} and ${now.colours} colours (>12); Space started it, → reached the game, ${moved} of ${now.grey.length} points of the picture changed meanwhile (>20); `
                + `${a.errors.length === errs ? 'no errors' : a.errors.slice(errs).join('; ')}; Esc closed it; ${((Date.now() - t) / 1000).toFixed(0)} s`);
        } catch (e) {
            const why = (e as Error).message, fresh = [...new Set(a.errors.slice(errs))].filter((x) => !why.includes(x));
            report('arcade', false, `${game}: ${why}${fresh.length ? `; the page's errors: ${fresh.slice(0, 3).join('; ')}` : ''}`);
            // the next machine is tried on a fresh page
            await close(a);
        }
    }
}

/** Two spots by hand-made houses (whose chunks load only near them) that no page has been near. */
function handMadeSpots(): [XZ, XZ] {
    const two = twoFar(handMadeTiles(ROOT), HOME);
    if (!two) throw new Error('no two tiles far from the station and from each other have hand-made houses');
    return [two[0].at, two[1].at];
}

/** A deploy replaces the built files while A's page is open, as on elmhood.com: the site answers
 *  a hand-made building's chunk with index.html (status 200) and `/` with an index.html whose entry
 *  script is another. The banner must show, fit at 390 × 844, and "Ladda om" bring A back to the
 *  same spot; with the same entry script (only the network) no banner. */
async function checkVersion(a: P) {
    const chunk = (u: string) => /\/assets\/building-[^/]*\.js$/.test(new URL(u).pathname);
    const root = (u: string) => new URL(u).pathname === '/';
    const html = await (await fetch(`${CLIENT}/`)).text();
    const other = html.replace(/(\/assets\/index-)[^".]+(\.js)/, '$1n3wv3r5i0n$2');
    let asked = 0, failed = 0;
    const banner = () => a.page.evaluate(() => !!document.querySelector('.hud-banner'));
    const route = async (index: string) => {
        await a.page.route(chunk, (r) => { failed++; return r.fulfill({ status: 200, contentType: 'text/html', body: html }); });
        await a.page.route(root, (r) => { asked++; return r.fulfill({ status: 200, contentType: 'text/html', body: index }); });
    };
    const unroute = async () => { await a.page.unroute(chunk); await a.page.unroute(root); };
    const landed = async (at: XZ) => until(`A to land near ${at[0].toFixed(0)}, ${at[1].toFixed(0)}`, 90000, () => probe(a, (e, q) => {
        const s = e.state(), me = e.player(), [x, z] = q as XZ;
        return !s.travelling && !!me && Math.hypot(me.x - x, me.z - z) < 30 ? { x: me.x, z: me.z } : null;
    }, at), 500);
    try {
        if (other === html) throw new Error('no /assets/index-*.js entry in the built index.html');
        if (!a.page || a.closed) await enter(a, runs.tree!.from, runs.tree!.yaw);
        // the chunks that fail are this step's own doing
        provoked.set(a.page, /dynamically imported module|MIME type|module script|building-/);
        await a.page.setViewportSize({ width: 390, height: 844 });
        await route(other);
        const [far, far2] = handMadeSpots();
        await probe(a, (e, q) => { const [x, z] = q as XZ; e.go(x, z, 0); }, far);
        const at = await landed(far);
        await until('the banner "En ny version av spelet finns"', 60000, banner, 300);
        // (with a line said meanwhile, as when a rare car goes by)
        for (const [w, h] of [[844, 390], [390, 844]] as const) {
            await a.page.setViewportSize({ width: w, height: h });
            await a.page.evaluate(() => (window as unknown as { __elmhood: Probe }).__elmhood.say('Där kör Drömåket! Sällsynt bil 1 av 4'));
            await sleep(400);
            const { vw, vh, boxes } = await hudAsDrawn(a);
            const bad = hudProblems(boxes, vw, vh);
            for (const c of ['.hud-banner', '.hud-say']) if (!boxes.some((b) => b.name.startsWith(c))) bad.push(`${c} is not among the HUD pieces`);
            report('version', bad.length === 0, `a building's chunk answered with index.html (${failed} of them), / with another entry (asked ${asked} time(s)): the banner shows; at ${vw} × ${vh} with a line said ${boxes.length} pieces${bad.length ? `; ${bad.length} problem(s):\n    ${bad.join('\n    ')}` : ', none overlapping or past an edge'}`);
        }
        // "Ladda om": the real site again; the page as a player has it (no ?pos= in the address)
        await unroute();
        await a.page.evaluate(() => { sessionStorage.setItem('check:keep-pos', '1'); const u = new URL(location.href); u.searchParams.delete('pos'); history.replaceState(null, '', u); });
        const id0 = await probe(a, (e) => e.state().id);
        await Promise.all([a.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 * SLOW }), a.page.locator('.hud-banner-act').click()]);
        if (a.touch) await until(`${a.name}'s probe`, 30000, () => probe(a, (e) => { e.draw(false); return true; }));
        const back = await until('A to be back in town after "Ladda om"', 120000, async () => {
            const r = await probe(a, (e) => ({ s: e.state(), me: e.player() })).catch(() => null);
            if (r && !r.s.connected && await a.page.locator('.join button[type=submit]').isVisible().catch(() => false)) await a.page.locator('.join button[type=submit]').click().catch(() => {});
            return r && r.s.connected && r.s.id >= 0 && r.s.id !== id0 && !r.s.travelling && r.me ? r : null;
        }, 500);
        const off = Math.hypot(back.me!.x - at.x, back.me!.z - at.z);
        report('version', off < 2 && !(await banner()), `"Ladda om" reloaded the page: back at ${back.me!.x.toFixed(1)}, ${back.me!.z.toFixed(1)}, ${off.toFixed(1)} m from where it was pressed (${at.x.toFixed(1)}, ${at.z.toFixed(1)}), no banner`);
        // the same entry script: a chunk that didn't load was the network, no banner
        asked = 0; failed = 0;
        await route(html);
        await probe(a, (e, q) => { const [x, z] = q as XZ; e.go(x, z, 0); }, far2);
        await landed(far2);
        await until('the page to fail a chunk and ask the site', 60000, () => failed > 0 && asked > 0, 300);
        await sleep(2000);
        report('version', !(await banner()), `the same entry script: ${failed} chunk(s) failed, / asked ${asked} time(s), ${(await banner()) ? 'but the banner shows' : 'no banner'}`);
    } catch (e) {
        report('version', false, (e as Error).message);
    } finally {
        await unroute().catch(() => {});
        await a.page?.evaluate(() => sessionStorage.removeItem('check:keep-pos')).catch(() => {});
        await close(a);
    }
}

/** A plays a round, reloads mid-round, and is back in it: the same game on a new connection,
 *  standing at the tee again (the reload forgot the saved place), with the line saying so. */
async function checkResume(a: P) {
    try {
        const tee = COURSE.holes[0]!.tee, basket = COURSE.holes[0]!.basket;
        await place(a, [tee.x, tee.z], Math.atan2(-(basket.x - tee.x), -(basket.z - tee.z)));
        // a game may be entered once every 3 s (GAME_ACT_MS): ask again until it is
        let asked = 0;
        const before = await until('A to be in a round', 30000, async () => {
            if (Date.now() - asked > 3500) { asked = Date.now(); await probe(a, (e, b) => e.play('play', b as string), COURSE.id); }
            const [g, c] = await Promise.all([probe(a, (e) => e.games()), probe(a, (e) => e.golf().card)]);
            const mine = g.games.find((q) => q.id === g.mine);
            return mine && mine.phase === 'playing' && c && c.game === mine.id ? { mine, c } : null;
        });
        // at the tee, my throw: the round's own HUD (which has the overlay's corner)
        if (a.touch) {
            await until('A to be at the tee with the disc in hand', 30000, async () => (await probe(a, (e) => e.golf().mode)) === 'aim');
            await checkHud(a, TOUCH_SIZES, [false]);
        }
        const id0 = await probe(a, (e) => e.state().id);
        const t = Date.now();
        await a.page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 * SLOW });
        if (a.touch) await until(`${a.name}'s probe`, 30000, () => probe(a, (e) => { e.draw(false); return true; }));
        // a guest who was in town goes straight back in: no title screen, nothing to press
        // (the line is there for 5 s: on a slow runner it may be gone again before the tee's tile is)
        let said = '';
        const after = await until('A to be back in the round at the tee', 90000, async () => {
            const r = await probe(a, (e) => ({ s: e.state(), g: e.games(), c: e.golf().card, me: e.player() }));
            said ||= r.g.back;
            const mine = r.g.games.find((q) => q.id === r.g.mine);
            const lie = r.c?.players.find((p) => p.id === r.s.id);
            const there = !!r.me && !!lie && !r.s.travelling && Math.hypot(r.me.x - lie.x, r.me.z - lie.z) < 4;
            return r.s.connected && r.s.id >= 0 && mine && r.c?.game === mine.id && there ? { ...r, mine } : null;
        }, 500);
        const ok = after.s.id !== id0 && after.mine.id === before.mine.id && after.mine.players.includes(after.s.id) && !after.mine.players.includes(id0)
            && after.mine.away.length === 0 && after.c!.hole === before.c.hole && said.startsWith('Du är tillbaka i rundan');
        report('resume', ok, `reloaded mid-round: game ${after.mine.id} (before ${before.mine.id}) on connection #${after.s.id} (before #${id0}), hole ${after.c!.hole + 1}, players [${after.mine.players}], away [${after.mine.away}], at the tee ${after.me!.x.toFixed(1)}, ${after.me!.z.toFixed(1)}, saying "${said}" after ${((Date.now() - t) / 1000).toFixed(0)} s`);
        await probe(a, (e) => e.play('leave'));
    } catch (e) {
        report('resume', false, (e as Error).message);
    } finally {
        await close(a);
    }
}

/** A team game's pitch near the station (tile +4_-1), for the match check. */
const PITCH = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+4_-1/games.json'), 'utf8')).boards[0] as { id: string; x: number; z: number };

/** A and B play a match the server runs (docs/design/game-engine.md): B picks A's side in the
 *  lobby, both get its frames on their seats; B reloads mid-match and comes back to the same seat
 *  while A plays on; B leaves and joins the match under way, on the side with nobody. */
async function checkMatch(a: P, b: P) {
    try {
        await place(a, [PITCH.x + 2, PITCH.z], 0);
        await place(b, [PITCH.x + 2, PITCH.z - 3], 0);
        // a game may be entered once every 3 s (GAME_ACT_MS): ask again until it is
        let asked = 0;
        const lobby = await until('A and B in one lobby at the pitch', 30000, async () => {
            if (Date.now() - asked > 3500) { asked = Date.now(); await probe(a, (e, q) => e.play('open', q as string), PITCH.id); await sleep(1200); await probe(b, (e, q) => e.play('open', q as string), PITCH.id); }
            const g = await probe(a, (e) => e.games());
            const mine = g.games.find((q) => q.id === g.mine);
            return mine && mine.players.length === 2 ? mine : null;
        }, 500);
        // B plays for A's side: seats 0 and 2 (side s % 2)
        await probe(b, (e, q) => e.play('side', undefined, q as number, 0), lobby.id);
        await until('B on A\'s side in the lobby', 10000, async () => {
            const g = await probe(a, (e) => e.games());
            const mine = g.games.find((q) => q.id === lobby.id);
            return mine && JSON.stringify(mine.sides) === '[0,0]';
        }, 300);
        await probe(a, (e) => e.play('start'));
        const going = async (p: P, from: number) => probe(p, (e) => e.court()).then((c) => c.on && c.game === lobby.id && c.seat >= 0 && c.tick > from ? c : null);
        const [ca, cb] = await Promise.all([a, b].map((p) => until(`${p.name} to get the match's frames`, 30000, () => going(p, 0), 300)));
        await checkBar(a, 'match');
        const idB = await probe(b, (e) => e.state().id);
        const t = Date.now();
        await b.page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 * SLOW });
        await until(`${b.name}'s probe`, 30000, () => probe(b, (e) => { e.draw(false); return true; }));
        const back = await until('B back on its seat, getting frames', 90000, async () => {
            const [c, s] = await Promise.all([probe(b, (e) => e.court()), probe(b, (e) => e.state())]);
            return c.on && c.game === lobby.id && c.seat === cb.seat && c.who[c.seat] === s.id && c.here[c.seat] && c.tick > cb.tick ? { c, s } : null;
        }, 300);
        const seen = await until('A to see B here again', 20000, () => probe(a, (e) => e.court()).then((c) => c.here[cb.seat] && c.who[cb.seat] === back.s.id ? c : null), 300);
        const ok = seen.tick > ca.tick && back.s.id !== idB && seen.seat === ca.seat && ca.seat === 0 && cb.seat === 2;
        report('match', ok, `A and B played ${PITCH.id} (game ${lobby.id}) for one side, on seats ${ca.seat} and ${cb.seat} (must be 0 and 2); B reloaded and was back on seat ${back.c.seat} as #${back.s.id} (before #${idB}) after ${((Date.now() - t) / 1000).toFixed(0)} s, at step ${back.c.tick}; A played on (step ${seen.tick}) and sees B here`);
        // B leaves and joins again while it is played: a free seat on the side with nobody (1)
        await probe(b, (e) => e.play('leave'));
        await until('B out of the match', 10000, () => probe(b, (e) => e.games()).then((g) => g.mine < 0), 300);
        // a reloaded page starts where it was saved, not at the pitch: B walks back to it, as "Hoppa in" jumps there
        await place(b, [PITCH.x + 2, PITCH.z - 3], 0);
        let tried = 0;
        const joined = await until('B in the match again, under way', 30000, async () => {
            if (Date.now() - tried > 3500) { tried = Date.now(); await probe(b, (e, q) => e.play('join', undefined, q as number), lobby.id); }
            const c = await probe(b, (e) => e.court());
            return c.on && !c.ended && c.game === lobby.id && c.seat >= 0 && c.here[c.seat] && c.tick > back.c.tick ? c : null;
        }, 300);
        const sees = await until('A to see B on its new seat', 15000, () => probe(a, (e) => e.court()).then((c) => c.here[joined.seat] && c.who[joined.seat] === back.s.id && !c.here[cb.seat] ? c : null), 300);
        report('match', joined.seat === 1, `B left and joined the match under way: seat ${joined.seat} (must be 1, the side with nobody), at step ${joined.tick}; A sees B there (step ${sees.tick})`);
        await Promise.all([a, b].map((p) => probe(p, (e) => e.play('leave'))));
        // leaving shows the end screen, under which the player stands still: a step closes it (A),
        // and it goes by itself (B)
        await Promise.all([a, b].map((p) => until(`${p.name}'s end screen`, 10000, () => probe(p, (e) => !!e.court().result), 200)));
        const shown = Date.now();
        await a.page.keyboard.down('KeyW');
        await until('A off the pitch after a step', 3000 * SLOW, () => probe(a, (e) => !e.court().on), 100).finally(() => a.page.keyboard.up('KeyW'));
        const stepped = Date.now() - shown;
        await until('B\'s end screen to go by itself', 15000 * SLOW, () => probe(b, (e) => !e.court().on), 300);
        report('match', true, `after leaving: A's end screen went at a step (${(stepped / 1000).toFixed(1)} s), B's by itself after ${((Date.now() - shown) / 1000).toFixed(1)} s`);
    } catch (e) {
        const s = await Promise.all([a, b].map((p) => probe(p, (e) => JSON.stringify(e.court())).catch(() => '?')));
        report('match', false, `${(e as Error).message} ${s.join(' ')}`);
    }
}

/** A pool table in town, for the restart check. */
const POOL = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+0_+1/games.json'), 'utf8')).boards[0] as { id: string; x: number; z: number };

/** A plays a round and B practises at a pool table when the game server restarts under them, as on
 *  a deploy: the Worker's part (gameSave.ts) done here by hand. Their pages reconnect by themselves
 *  and are back in the round and at the table. */
async function checkRestart(a: P, b: P) {
    const table = () => probe(b, (e) => ({ s: e.state(), g: e.games(), c: e.pool().card })).then((r) => {
        const mine = r.g.games.find((q) => q.id === r.g.mine);
        return r.s.connected && mine && mine.phase === 'playing' && mine.board === POOL.id && mine.away.length === 0 && mine.players.includes(r.s.id)
            && r.c && r.c.game === mine.id && !r.c.over && r.c.turn === r.s.id ? { ...r, mine, c: r.c } : null;
    });
    try {
        await enter(b, [POOL.x, POOL.z], 0);
        await probe(b, (e, q) => e.play('play', q as string), POOL.id);
        const pool = await until('B to play at the pool table', 30000, table, 300);
        await checkBar(b, 'restart');
        const tee = COURSE.holes[0]!.tee, basket = COURSE.holes[0]!.basket;
        const yaw = Math.atan2(-(basket.x - tee.x), -(basket.z - tee.z));
        await enterAlone(a, b, [tee.x, tee.z], yaw);
        await probe(a, (e, q) => e.play('play', q as string), COURSE.id);
        const before = await until('A to be in a round', 30000, async () => {
            const [g, c] = await Promise.all([probe(a, (e) => e.games()), probe(a, (e) => e.golf().card)]);
            const mine = g.games.find((q) => q.id === g.mine);
            return mine && mine.phase === 'playing' && c && c.game === mine.id ? { mine, c } : null;
        });
        const saved = await gameOrder({ act: 'games' });
        const kept = saved.status === 200 ? JSON.parse(saved.text) as GamesSave : null;
        if (kept?.rounds.length !== 1 || kept.games?.length !== 1) throw new Error(`the server's rounds: ${saved.status} ${saved.text.slice(0, 200)}`);
        // each page notes when it loses the server, so what follows is the new server's answer (which
        // counts connections from the start: a number may be the same as before)
        for (const p of [a, b]) await p.page.evaluate(() => {
            const w = window as unknown as { __dropped: boolean; __elmhood: { state(): { connected: boolean } } };
            w.__dropped = false;
            const t = setInterval(() => { if (!w.__elmhood.state().connected) { w.__dropped = true; clearInterval(t); } }, 20);
        });
        const t = Date.now();
        await restartGameServer();
        const back = await gameOrder({ act: 'restore', sum: await signSave(saved.text, town.joinKey) }, saved.text);
        const after = await until('A to be back in the round after the restart', 90000, async () => {
            const r = await probe(a, (e) => ({ s: e.state(), g: e.games(), c: e.golf().card }));
            const dropped = await a.page.evaluate(() => (window as unknown as { __dropped: boolean }).__dropped);
            const mine = r.g.games.find((q) => q.id === r.g.mine);
            return dropped && r.s.connected && r.s.id >= 0 && mine && mine.phase === 'playing' && mine.players.includes(r.s.id) && mine.away.length === 0 && r.c?.game === mine.id ? { ...r, mine } : null;
        }, 500);
        const ok = back.status === 200 && after.mine.board === before.mine.board && after.c!.hole === before.c.hole && after.c!.players.length === before.c.players.length;
        report('restart', ok, `the server restarted mid-round: restore answered ${back.status} ${back.text.trim()}; A on connection #${after.s.id} is in game ${after.mine.id} at ${after.mine.board}, hole ${after.c!.hole + 1} (before: game ${before.mine.id}, hole ${before.c.hole + 1}), players [${after.mine.players}], after ${((Date.now() - t) / 1000).toFixed(0)} s`);
        const again = await until('B to be back at the pool table after the restart', 90000, async () => {
            const r = await table();
            return await b.page.evaluate(() => (window as unknown as { __dropped: boolean }).__dropped) ? r : null;
        }, 500);
        report('restart', again.c.balls === pool.c.balls && again.c.inHand === pool.c.inHand, `B on connection #${again.s.id} (before #${pool.s.id}) is back at ${again.mine.board}: ${again.c.balls} balls (before ${pool.c.balls}), B's turn`);
        await Promise.all([a, b].map((p) => probe(p, (e) => e.play('leave'))));
    } catch (e) {
        report('restart', false, (e as Error).message);
    } finally {
        await close(a);
        await close(b);
    }
}

/** A and B stand together and chat: A starts it, B joins, they write to each other, and B jumps away. */
async function checkChat(a: P, b: P) {
    const was = [a, b].map((p) => p.page.viewportSize());
    try {
        // a phone held upright: the prompts and the panel are where a player sees them
        for (const p of [a, b]) await p.page.setViewportSize({ width: 390, height: 844 });
        await place(b, runs.wall!.from, runs.wall!.yaw);
        const [ida, idb] = await Promise.all([a, b].map((p) => probe(p, (e) => e.state().id)));
        const chats = () => Promise.all([a, b].map((p) => probe(p, (e) => e.chat())));
        await until('both to be offered a chat', 30000, async () => (await chats()).every((c) => c.offer === 'start'));
        await a.page.locator('.chat-prompt').tap({ timeout: 10000 * SLOW });
        const cid = await until('A to be in a chat and B to be offered to join it', 15000, async () => {
            const [ca, cb] = await chats();
            return cb!.offer === 'join' && ca!.members.length === 1 ? ca!.id : 0;
        });
        await b.page.locator('.chat-prompt').tap({ timeout: 10000 * SLOW });
        await until('A and B to be in the same chat', 15000, async () =>
            (await chats()).every((c) => c.id === cid && c.members.length === 2));
        report('chat', true, `A started chat ${cid} from the prompt, B was offered it and joined`);

        // B writes: w's in it must not walk
        const line = 'www hej ann 👋 ska vi gå till stationen?';
        const p0 = (await probe(b, (e) => e.player()))!;
        await b.page.locator('.chat-write input').tap({ timeout: 10000 * SLOW });
        await b.page.keyboard.type(line, { delay: 20 });
        await b.page.keyboard.press('Enter');
        const said = await until('A to hear what B wrote, over B\'s head too', 15000, async () => {
            const [ca, head] = await Promise.all([probe(a, (e) => e.chat()), probe(a, (e, id) => e.said(id as number), idb)]);
            const l = ca.lines.find((q) => q[0] === idb);
            return l && head ? { l: l[1], head } : null;
        });
        const p1 = (await probe(b, (e) => e.player()))!;
        const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        const dom = await a.page.locator('.chat-line').last().innerText();
        report('chat', said.l === line && said.head === line && dom.includes(line) && moved < 0.2,
            `B wrote "${line}": A's panel shows "${dom.replace(/\s+/g, ' ')}", over B's head "${said.head}"; B moved ${moved.toFixed(2)} m while typing (must be < 0.2)`);

        await a.page.screenshot({ path: join(OUT, 'chat-phone.png'), timeout: 20000 }).catch((e) => log(`chat: no screenshot (${(e as Error).message.split('\n')[0]})`));
        // the panel fits, beside everything else
        for (const [w, h] of TOUCH_SIZES) {
            await a.page.setViewportSize({ width: w, height: h });
            await sleep(500);
            const { vw, vh, boxes } = await hudAsDrawn(a);
            const bad = hudProblems(boxes, vw, vh);
            if (!boxes.some((q) => q.name.includes('chat-panel'))) bad.push('the chat panel does not show');
            report('chat', bad.length === 0, `the open panel at ${vw} × ${vh}: ${boxes.length} pieces${bad.length ? `; ${bad.join('; ')}` : ', none overlapping or past an edge'}`);
        }
        await a.page.setViewportSize({ width: 390, height: 844 });

        // B closes the panel: what A writes is counted on the toolbar's button, which opens it again
        await b.page.locator('.chat-x').tap({ timeout: 10000 * SLOW });
        await a.page.locator('.chat-write input').tap({ timeout: 10000 * SLOW });
        await a.page.keyboard.type('ja!');
        await a.page.keyboard.press('Enter');
        await until('B to have an unread line', 15000, () => probe(b, (e) => e.chat().unread === 1));
        await b.page.locator('.dock-chat').tap({ timeout: 10000 * SLOW });
        const back = await until('B\'s panel to be open again', 10000, async () => {
            const c = await probe(b, (e) => e.chat());
            return c.unread === 0 && await b.page.locator('.chat-panel').isVisible() ? c : null;
        });
        report('chat', back.lines.some((l) => l[0] === ida && l[1] === 'ja!'), 'A answered while B\'s panel was closed: one unread line on B\'s button, which opens the panel with it');

        // a word on the private list goes to nobody; A blocks B by public id (B's name, then Blockera:
        // a guest's block is this device's, with members-only off) and stops blocking B again
        const writes = async (p: P, text: string) => {
            await p.page.locator('.chat-write input').tap({ timeout: 10000 * SLOW });
            await p.page.keyboard.type(text);
            await p.page.keyboard.press('Enter');
        };
        const has = (p: P, text: string) => probe(p, (e, t) => e.chat().lines.some((l) => l[1] === t), text);
        await writes(b, `din b.l.0.r.f`);
        const note = await b.page.locator('.chat-note').innerText({ timeout: 15000 * SLOW });
        await a.page.locator('.chat-who button', { hasText: 'bo' }).tap({ timeout: 10000 * SLOW });
        await a.page.locator('.chat-acts button', { hasText: 'Blockera' }).tap({ timeout: 10000 * SLOW });
        const kept = await a.page.evaluate(() => localStorage.getItem('elmhood:chat-hidden') ?? '');
        const pidb = (await probe(b, (e) => e.who())).me.pid;
        await writes(b, 'ser du mig?');
        await until('B to have the line back', 15000, () => has(b, 'ser du mig?'));
        await sleep(500);
        const hid = !(await has(a, 'ser du mig?'));
        await a.page.locator('.chat-who button.muted').tap({ timeout: 10000 * SLOW });
        await a.page.locator('.chat-acts button', { hasText: 'Sluta blockera' }).tap({ timeout: 10000 * SLOW });
        await writes(b, 'och nu?');
        await until('A to see B\'s lines again', 15000, () => has(a, 'och nu?'));
        const stopped = !(await has(a, 'din b.l.0.r.f')) && !(await has(b, 'din b.l.0.r.f'));
        report('chat', stopped && note.includes('går inte att skriva') && hid && kept.includes(pidb),
            `a filtered line reached ${stopped ? 'nobody' : 'SOMEBODY'} and B was told "${note}"; blocked, B's line ${hid ? 'did not show' : 'SHOWED'} for A, who keeps ${kept} (must have B's pid ${pidb}); unblocked, the next one did`);

        // far away B is out of it, and so is A, who has nobody near any more
        await place(b, farSpot().at, 0);
        await until('the chat to end when B has jumped away', 20000, async () => (await chats()).every((c) => c.id === 0));
        await place(b, runs.wall!.from, runs.wall!.yaw);
        report('chat', true, 'B jumped far away: the chat is over for both');
    } catch (e) {
        report('chat', false, (e as Error).message);
    } finally {
        for (const [i, p] of [a, b].entries()) if (was[i]) await p.page.setViewportSize(was[i]!).catch(() => {});
    }
}

/** A town bus that waits at its first stop in town on the page's morning under ?buses=H (`ordinaryDay`): its trip,
 *  where that stop is, and the hour the buses' clock is to be at (?buses=H): shortly before it stands there
 *  as itself, a minute or more before it leaves (the page's clock starts at H and runs on). */
function waitingBus(): { trip: number; x: number; z: number; hour: number; dep: number; arr: number; stop: string } | null {
    const tt = JSON.parse(readFileSync(join(ROOT, 'town/buses.json'), 'utf8')) as BusTimetable;
    // (the page's own rule for the day)
    const di = tt.dates.indexOf(ordinaryDay(tt, swedishDay(Date.now())) ?? '');
    if (di < 0) return null;
    let best: { trip: number; dep: number; vis: number; cost: number } | null = null;
    const runs = tt.trips.filter((t) => tt.services[t.svc]!.includes(di));
    tt.trips.forEach((t, i) => {
        const dep = t.c[2]!;
        // a town line that starts at a stop in town, after 07:00, with more stops in town after it
        if (!tt.routes[t.r]!.town || t.c[0]! < 0 || t.c.length < 12 || t.c[4]! < 0 || dep < 7 * 3600 || !tt.services[t.svc]!.includes(di)) return;
        // it stands there from 150 s before it leaves (plan.ts LAYOVER), but while the trip that
        // brings it is at its end (40 s, TERMINUS) it is drawn as that one (seenAt): it must stand
        // as itself 75 s at least
        let vis = dep - 150;
        for (const u of runs) if (u.c[u.c.length - 4] === t.c[0] && u.c[u.c.length - 3]! < dep && u.c[u.c.length - 3]! > dep - 900) vis = Math.max(vis, u.c[u.c.length - 3]! + 41);
        if (vis > dep - 75) return;
        // the quickest: the least time standing, the next stop near
        const cost = (dep - vis) + (t.c[7]! - t.c[3]!) / 8;
        if (!best || cost < best.cost) best = { trip: i, dep, vis, cost };
    });
    if (!best) return null;
    const b = best as { trip: number; dep: number; vis: number }, st = tt.stops[tt.trips[b.trip]!.c[0]!]!;
    // (time enough to walk up to it and sit down, also on a page opened anew, which joins about 15 s after its clock starts)
    return { trip: b.trip, x: st.x, z: st.z, hour: Math.max(b.vis + 5, b.dep - 45) / 3600, dep: b.dep, arr: tt.trips[b.trip]!.c[5]!, stop: st.name };
}

/** The ride: how many times as fast as by the timetable, and how long before the stop it goes by it again (s). */
const BUS_FAST = 8, BUS_CALM = 20;
/** The page that takes the bus is opened with the buses' clock this long before (s), so the steps before it have time. */
const BUS_EARLY = 40 * 60;

/** A gets on a town bus at its first stop, sits, rides it to the next stop it asked for and gets off there. */
async function checkBus(a: P) {
    const w = waitingBus();
    if (!w) { report('bus', false, 'no town bus in town/buses.json that starts in town on a weekday morning'); return; }
    try {
        // the page of the steps before, its buses' clock moved on (BUS_EARLY); opened anew when there is none or its clock is past it
        if (a.page && !a.closed && await probe(a, (e, s) => e.busSkipTo(s as number), w.hour * 3600) > 0) await place(a, [w.x + 4, w.z + 4], 0);
        else await enter(a, [w.x + 4, w.z + 4], 0, { buses: w.hour.toFixed(5) });
        // a phone held upright: the prompt is too high up for the small window
        await a.page.setViewportSize({ width: 390, height: 844 });
        const key = `${w.trip}|`;
        // (drawn buses: the nearest has an inside and is solid, which this one may not be yet)
        type Drawn = { key: string; x: number; z: number; fx: number; fz: number; doors: boolean };
        const bus = await until(`the bus of trip ${w.trip} to stand at ${w.stop} with its doors open`, 60000, () => probe(a, (_e, k) =>
            ((window as unknown as { __busViews?: () => Drawn[] }).__busViews?.() ?? []).find((o) => o.key.startsWith(k as string) && o.doors) ?? null, key)) as Drawn;
        // beside it on its doors' side (its right), until it is the solid one; then at its front door, on the kerb
        await place(a, [bus.x - bus.fz * 3, bus.z + bus.fx * 3], 0);
        const o = await until('it to be solid', 15000, () => probe(a, (e, k) => e.bus().solid.find((b) => b.key.startsWith(k as string)) ?? null, key));
        const c = Math.cos(o.yaw), sn = Math.sin(o.yaw), dz = (o.doors[0]![0] + o.doors[0]![1]) / 2, dx = o.width / 2 + 1;
        await place(a, [o.x + dx * c + dz * sn, o.z - dx * sn + dz * c], o.yaw - Math.PI / 2);
        await until('"Stig på" at its door', 15000, () => probe(a, (e) => e.bus().ui.main === 'on'));
        await a.page.locator('.bus-prompt [data-bus=on]').tap({ timeout: 10000 * SLOW });
        await until('A to be in the bus', 10000, () => probe(a, (e, k) => e.bus().ride.key.startsWith(k as string), key));
        await until('"Sätt dig"', 10000, () => probe(a, (e) => e.bus().ui.seat === 'sit'));
        await a.page.locator('.bus-prompt [data-seat=sit]').tap({ timeout: 10000 * SLOW });
        await until('A to sit', 10000, () => probe(a, (e) => e.bus().ride.seat >= 0));
        // seated: the rest of its time standing there is only waiting (the slower the runner, the longer)
        const skipped = await probe(a, (e, s) => e.busSkipTo(s as number), w.dep - 3);
        log(`ann sits in the bus of trip ${w.trip} (its clock moved on ${skipped.toFixed(0)} s to 3 s before it leaves)`);
        const start = (await probe(a, (e) => e.player()))!;
        // it leaves: A rides along, seated, inside it
        const rode = await until('the bus to take A 50 m', 200000, () => probe(a, (e, q) => {
            const [x, z] = q as number[], s = e.bus(), me = e.player(), o = s.solid.find((b) => b.key === s.ride.key);
            if (!me || !o) return null;
            if (s.ride.seat < 0) throw new Error('A stood up by itself');
            const d = Math.hypot(me.x - x, me.z - z), off = Math.hypot(me.x - o.x, me.z - o.z);
            if (off > 7) throw new Error(`A is ${off.toFixed(1)} m from the middle of the bus it rides`);
            return d > 50 && o.v > 3 ? { d, off } : null;
        }, [start.x, start.z]), 500);
        // seen from outside, and back to the seat
        await a.page.locator('.bus-prompt .ride-view').tap({ timeout: 10000 * SLOW });
        const view = await until('the camera to be outside, over the bus', 10000, () => probe(a, (e) => {
            const v = e.rideView(), me = e.player();
            return v.on && me && e.bus().ride.seat >= 0 && Math.hypot(v.eye.x - me.x, v.eye.z - me.z) > 8 && v.eye.y > me.y + 5 ? v : null;
        }));
        // (the display is out of sight from there: a line says the next stop)
        const line = await until('the next stop to be said outside', 5000, () => a.page.locator('.ride-next').textContent({ timeout: 1000 }).catch(() => null));
        log(`ann sees the bus from ${view.orbit!.now.toFixed(0)} m away: "${line}"`);
        await a.page.locator('.bus-prompt .ride-view').tap({ timeout: 10000 * SLOW });
        await until('the camera to be back in the bus', 5000, () => probe(a, (e) => !e.rideView().on && e.bus().ride.seat >= 0));
        await until('"Stopp"', 10000, () => probe(a, (e) => e.bus().ui.main === 'stop'));
        await a.page.locator('.bus-prompt [data-bus=stop]').tap({ timeout: 10000 * SLOW });
        await until('the stop to be asked for', 5000, () => probe(a, (e) => e.bus().ride.asked));
        log(`ann rode ${rode.d.toFixed(0)} m and pressed stop`);
        // the rest of the way it drives every metre too, but BUS_FAST times as fast (under the server's 150 m/s), until
        // BUS_CALM s before the stop: from there on by the clock, and all that is heard and done there with it
        for (let s = w.dep; s < w.arr - BUS_CALM; s += BUS_FAST / 10) {
            // (0: it is past there already)
            if (await probe(a, (e, q) => e.busSkipTo(q as number), s) > 0) await sleep(100);
        }
        const seated = await probe(a, (e) => { const s = e.bus(), me = e.player()!, o = s.solid.find((b) => b.key === s.ride.key); return s.ride.seat >= 0 && !!o && Math.hypot(me.x - o.x, me.z - o.z) < 7; });
        if (!seated) throw new Error('A is not in its seat any more, on the way to the stop');
        log(`ann is ${BUS_CALM} s from the stop, still in the seat`);
        const off = await until('the bus to put A off at the next stop', 200000, () => probe(a, (e) => {
            const s = e.bus(), me = e.player();
            return !s.ride.key && me ? { me, bus: s.solid[0] } : null;
        }), 500);
        const ground = await probe(a, (e, q) => { const [x, z] = q as number[]; return e.ground(x, z); }, [off.me.x, off.me.z]);
        // and heard it: the engine inside, the stop's sounds, the ding and the voice naming the next stop
        const snd = await probe(a, (e) => e.busSound());
        const want = ['leave (inside)', 'ding', 'squeal (inside)', 'air (inside)', 'open (inside)'], missing = snd.running ? want.filter((w) => !snd.heard.includes(w)) : [];
        const said = snd.heard.find((h) => h.startsWith('say:'))?.slice(4) ?? '';
        const far = Math.hypot(off.me.x - start.x, off.me.z - start.z), side = off.bus ? Math.hypot(off.me.x - off.bus.x, off.me.z - off.bus.z) : 0;
        const ok = far > 50 && ground != null && Math.abs(off.me.y - 0.85 - ground) < 0.6 && side < 9 && (!snd.running || (!missing.length && !!said));
        report('bus', ok, `A got on line ${w.trip}'s bus at ${w.stop}, sat down, rode ${rode.d.toFixed(0)} m seated in it (${rode.off.toFixed(1)} m from its middle), pressed stop and was put off ${far.toFixed(0)} m from where it got on, ${side.toFixed(1)} m from the bus, on the ground (${ground == null ? 'no ground' : (off.me.y - 0.85 - ground).toFixed(2)} m); ${snd.running ? `heard ${snd.heard.join(', ')}${missing.length ? `, NOT ${missing.join(', ')}` : ''}${said ? '' : ', no announcement'}` : 'sound not running (no gesture)'}`);
    } catch (e) {
        const s = await probe(a, (x) => JSON.stringify({ p: x.player(), bus: x.bus() })).catch(() => '');
        report('bus', false, `${(e as Error).message} ${s}`);
    }
}

// ---------------------------------------------------------------- main

mkdirSync(OUT, { recursive: true });
const pages: P[] = [];
// (the CI job allows 25 minutes, its setup and the build included; a run takes about 13)
const watchdog = setTimeout(() => { log('browser-check: timed out after 20 minutes'); finish(2); }, 20 * 60000);
let finishing = false;
async function finish(code: number) {
    if (finishing) return;
    finishing = true;
    clearTimeout(watchdog);
    for (const p of pages) for (const e of p.errors) report('errors', false, `${p.name}: ${e}`);
    // a step that was to run and said nothing has not been checked (a run that broke off says why itself)
    if (!results.some((r) => !r.ok)) for (const s of STEPS) if (want(s) && !results.some((r) => r.name === s)) report(s, false, 'the step did not run');
    if (!pages.some((p) => p.errors.length)) report('errors', true, `no uncaught errors or console errors on ${pages.length} page(s) (allowed: ${ALLOWED.map((x) => x.why).join('; ')})`);
    const failed = code !== 0 || results.some((r) => !r.ok);
    for (const p of pages) {
        writeFileSync(join(OUT, `${p.name}-console.log`), p.console.join('\n') + '\n');
        // the game's canvas (the HUD is DOM, not in it)
        if (failed && !p.closed && p.page) await probe(p, (e) => e.draw(true)).catch(() => {}).then(() => picture(p, true)).then((r) => writeFileSync(join(OUT, `${p.name}.png`), Buffer.from(r.png!, 'base64'))).catch((e) => log(`${p.name}: no picture (${(e as Error).message})`));
    }
    try { town.writeLogs(); } catch { /* best effort */ }
    if (!argv.includes('--keep')) { await Promise.race([Promise.all([...browsers].map((b) => b.close().catch(() => {}))), sleep(3000)]); town.stop(); }
    log(failed ? `browser-check FAILED; screenshots and console logs in ${OUT}` : 'browser-check: all OK');
    process.exit(failed ? 1 : code);
}
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => finish(130));

try {
    for (const k of ['tree', 'lamp', 'wall'] as const) if (!runs[k]) throw new Error(`browser-targets found no clear run at a ${k} in tile +0_+0`);
    log(`steps${PART ? ` of part ${PART}` : ''}: ${STEPS.filter(want).map((s) => s !== 'arcade' ? s : TODO.cabinets ? `arcade (${TODO.cabinets.join(', ')})` : TODO.not ? `arcade (but ${TODO.not.join(', ')})` : s).join(', ') || 'none'}${plan && !opt('only') ? `\n  for what has changed since ${changedSince}:\n    ${plan.why.join('\n    ')}` : ''}`);
    // the other parts have what this change needs
    if (!STEPS.some(want)) process.exit(0);
    if (!argv.includes('--no-build')) await town.build(PROFILE);
    await town.serve();
    if (want('pages')) await checkPages();
    // the load check as most players see it (a desktop browser); then, in pages with a touch
    // screen (the lighter renderer, see P), everything that walks and plays
    if (want('load') || want('sky') || want('context') || want('desktop')) {
        const d = player('desktop', false); pages.push(d);
        if (want('load')) await checkLoad(d, runs.tree!);
        else await enter(d, runs.tree!.from, runs.tree!.yaw);
        if (want('sky')) await checkSky(d);
        if (want('context')) await checkContext(d);
        if (want('desktop')) { await checkHud(d, DESKTOP_SIZES); await checkEventsPrompt(d); }
        await close(d);
    }
    const a = player('ann', true); pages.push(a);
    if (want('bus')) { const w = waitingBus(); if (w) a.query = { buses: ((w.hour * 3600 - BUS_EARLY) / 3600).toFixed(5) }; }
    if (PROFILE) await profile(a, true);
    if (want('walk') || want('solid')) await checkSolid(a, runs.tree!, true);
    if (PROFILE) await profile(a, false);
    if (want('pad')) { if (!a.page || a.closed) await enter(a, runs.tree!.from, runs.tree!.yaw); await checkPad(a, runs.tree!); }
    if (want('solid')) { await checkSolid(a, runs.lamp!, false); await checkSolid(a, runs.wall!, false); }
    if (want('hud')) {
        if (!a.page || a.closed) await enter(a, runs.tree!.from, runs.tree!.yaw);
        await checkHud(a, TOUCH_SIZES);
    }
    // the crossing keeps to a train's time, most of a minute: B is at it while A does what one does alone (with nothing else to do: A)
    let crossing: Promise<void> | null = null;
    const alone = async () => {
        if (want('ambience')) {
            if (!a.page || a.closed) await enter(a, runs.tree!.from, runs.tree!.yaw);
            await checkAmbience(a);
        }
        if (want('mic')) {
            if (!a.page || a.closed) await enter(a, runs.tree!.from, runs.tree!.yaw);
            await checkMic(a);
        }
    };
    let done = false;   // `alone`
    if (want('players') || want('props') || want('cars') || want('map') || want('online') || want('identity') || want('chat') || want('radio') || want('bike') || want('folk') || want('match')) {
        // A stands at the wall (where the solid runs end), B joins behind it
        if (!want('solid')) { await place(a, runs.wall!.from, runs.wall!.yaw); await walk(a, runs.wall!.at); }
        const b = player('bo', true); pages.push(b);
        if (want('players')) await checkPlayers(a, b);
        else await enterAlone(b, a, runs.wall!.from, runs.wall!.yaw);
        if (want('identity')) await checkIdentity(a, b);
        if (want('chat')) await checkChat(a, b);
        // The crossing comes last, or before one of these when other trains would keep it closed then. (How long each takes, in
        // CI: only to guess what time it will be.)
        const rest: { s: number; run: () => Promise<void>; wanted: boolean }[] = [
            { s: 3, run: () => checkProps(a, b), wanted: want('props') },
            { s: 3, run: () => checkCars(a, b), wanted: want('cars') },
            { s: 14, run: () => checkBike(a, b), wanted: want('bike') },
            { s: 1, run: () => checkRadio(a, b), wanted: want('radio') },
            { s: 4, run: () => checkFolk(a, b), wanted: want('folk') },
            { s: 4, run: () => checkMap(a, b), wanted: want('map') },
            { s: 23, run: () => checkOnline(a, b), wanted: want('online') },
            { s: 28, run: () => checkMatch(a, b), wanted: want('match') },
        ].filter((o) => o.wanted);
        for (let i = 0; i < rest.length; i++) {
            if (want('crossing') && !crossing) {
                const next = shutsOf((await probe(b, (e) => e.crossings().find((x) => x.id === 'virdavagen')!)).next);
                const starts = rest.slice(i).map((_, k, l) => l.slice(0, k + 1).reduce((t, o) => t + o.s * 1000, 0)), end = starts.pop()!;
                if (goNow(next, starts, end)) {
                    log(`the crossing now: a train closes it when the other steps are done (about ${(end / 1000).toFixed(0)} s)`);
                    const [at, bt] = await Promise.all([a, b].map((p) => probe(p, (e) => e.player()!)));
                    crossing = checkCrossing(b);
                    await alone(); done = true;
                    await crossing;
                    // back to where they were: what comes next begins with the two near each other
                    await place(a, [at!.x, at!.z], at!.yaw); await place(b, [bt!.x, bt!.z], bt!.yaw);
                }
            }
            await rest[i]!.run();
        }
        if (want('crossing')) crossing ??= checkCrossing(b);
    } else if (want('crossing') && (['places', 'events', 'history', 'lobby', 'arcade', 'bus'] as const).some(want)) {
        // no second player here for anything else: one comes in for the crossing alone, and does it beside all that A does
        const b = player('bo', true); pages.push(b);
        crossing = enter(b, runs.tree!.from, runs.tree!.yaw).then(() => checkCrossing(b));
        crossing.catch(() => { /* thrown again where it is waited for */ });
    }
    if (!done) await alone();
    if (want('places')) await checkPlaces(a);
    if (want('crossing') && !crossing) {
        if (!a.page || a.closed) await enter(a, runs.tree!.from, runs.tree!.yaw);
        await checkCrossing(a);
    }
    if (want('events')) await checkEvents(a);
    if (want('history')) await checkHistory(a);
    if (want('lobby')) await checkLobby(a);
    if (want('arcade')) await checkArcade(a);
    if (want('bus')) await checkBus(a);
    // it reloads the page and closes it
    if (want('version')) await checkVersion(a);
    await crossing;
    // last: it reloads the page, which the steps before expect to have loaded once
    if (want('resume')) await checkResume(a);
    // after it: it stops the game server and starts another
    if (want('restart')) { const b = player('bea', true); pages.push(b); await checkRestart(a, b); }
    await finish(0);
} catch (e) {
    report('run', false, e instanceof Abort ? e.message : (e as Error).stack ?? String(e));
    await finish(1);
}
