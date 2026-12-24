// Where the client's frame time goes. Plays the built client in headless Chromium and prints, at
// fixed spots, what a frame draws (by what draws it), the main thread's CPU time per frame (by part
// of the client), garbage collection, memory, and the stalls when tiles load.
//
//   pnpm perf [--page phone,desktop] [--spots square,1100/176/0,...] [--no-build] [--off townsfolk,gardens]
//             [--query "time=20&weather=rain"] [--json <file>] [--chromium <path>] [--root <checkout>] [--gpu [--shots <folder>] [--gpu-only] [--labels] [--pieces] [--pairs] [--overlay] [--parts <file>] [--rounds 5] [--shader weather,cuts] [--no-antialias]] [--hand-made] [--textures] [--profile]
//
// The numbers don't depend on the graphics card: WebGL's draw calls are counted and then skipped
// (--gpu draws them, with the machine's own graphics card, and prices the picture's parts), and times are the main
// thread's own CPU time, not the clock's, so a busy machine changes them little. CPU times compare
// between runs on one machine, not with a phone (about four to six times slower).
// --pieces: what is drawn of hand-made content piece by piece, and the price of the largest.
// --pairs: nothing but the ways on trial to draw the same cheaper, each against how it is drawn now (meter/pairs.ts).
// --overlay: nothing but the performance overlay's own test ("Mät"), pressed as a player does, and the report it copies.
// --parts: a script whose value is a list of meter/parts.ts' Parts of your own ([{ name, off: ({ gl, scene }) => back }]), priced too.
// --profile: what the main thread is busy with while a spot's tiles load. --off and --query price a part of the client by leaving it out. --root measures another checkout
// (an older main, with this branch's perf.ts and probe.ts copied in).
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import type { CDPSession, Page } from 'playwright-core';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';
import type { PerfReport } from '../../apps/client/src/perf.ts';
import type { Part, Prices } from '../../apps/client/src/meter/parts.ts';
import { frames as framesOf, inside, linesOf, sourceIn, systemsOf, type Profile, type TraceEvent } from './perf-read.ts';
import { groundLoaded } from './probeState.ts';
import { opt } from './args.ts';

const argv = process.argv.slice(2);
const ROOT = resolve(opt('root') ?? join(import.meta.dirname, '..', '..'));
const wf = join(ROOT, WORKTREE_FILE);
const slot = ((existsSync(wf) && parseWorktreeInfo(readFileSync(wf, 'utf8'))) || portsFor(0)).slot;
const CLIENT_PORT = 6380 + slot, SERVER_PORT = 9280 + slot, CLIENT = `http://127.0.0.1:${CLIENT_PORT}`;
const GPU = argv.includes('--gpu');

/** x, z, and which way the first picture looks. */
const SPOTS: Record<string, [number, number, number]> = {
    square: [74, -60, 0],          // the station square (tile +0_+0), where new players start
    station: [66, -54, 25.73],     // the square as an iPad's report had it (2026-12-13)
    arrived: [-8, 0, 5.59], // between the tracks and the station house as an iPad's report had it (2026-12-16 19:42; --query "time=19.7&date=2026-12-16&weather=rain")
    platform: [6.9, 5.3, 1.39], // track 1's platform, four metres from a train's open door (--query train=krosatag,1,S,-30,900)
    stortorget: [128, -48, 0],     // the event billboard
    street: [380, -120, 0],        // Norra Esplanaden's houses and yards (+1_+0)
    gardens: [602, -452, 0],       // a street of houses nobody has detailed (+2_+1)
    works: [-167, 1045, 2.6],      // a works' yard, its walls and what stands there (-1_-5)
    flats: [590, -95, 0.8],         // a lawn among flats nobody has made by hand, their yards round it (+2_+0)
    villas: [-1625, 1375, 0],      // the tile with the most houses (-7_-6)
    forest: [1125, -1625, 0],      // nothing but trees (+4_+6)
    farm: [-795, -5335, 1.2],      // the lawn between a farm's houses on the light ground, 5 km north of the station
    discgolf: [530, 690, 0],       // the 9-hole disc golf course's first tee, in the wood (+2_-3)
    tower: [704, 114, 48.54],       // Vattentornet's door (+2_-1): the town all round, from the hill
    lokstallarna: [-140.3, 407.4, 1.36],  // inside Lokstallarna's middle door (-1_-2): the arcade, its screens and people, at the bar
    lokdoor: [-107, 414.5, 1.36],  // 25 m out before Lokstallarna's middle door, looking in (-1_-2): what the arcade costs from outside
    lokback: [-185, 397.7, -1.78], // behind Lokstallarna's back wall, looking at it (-1_-2): nothing of the arcade can be seen
    paradis: [-1535, -985, 1.5708], // at Paradisbacken's foot (-7_+3), looking up the hill: the pulka run, the trails' posts
    elljus: [-1731, 1093.7, 0],  // on Klöxhultsrundan at its start by OK Älme's club house (-7_-5): the lit track, along it
    pubs: [279, -308, 1.2],        // on Norra Esplanaden between Blackbird (+0_+1, ahead) and Two Guys (+1_+1, behind): an owner's iPad had 25 fps here
    blackbird: [257.96, -312.35, 2.773],  // Blackbird's pool table, from behind its head end (+0_+1)
    rink: [-1296, 145, 0],         // on the ice by Klöxhultsskolan (-6_-1): the rink, its boards and lamps (--query rink=ice)
    skatepark: [488, -772, 0],     // on the skatepark's slab (+1_+3), its ramps ahead (skateboard/; --query skate=off without it)
    twoguys: [290, -293, 0],       // inside Two Guys, on the street floor (+1_+1)
    dalgatan: [328, 568, -0.22],   // Dalgatan's houses, drawn as seen (+1_-3)
    ljungvagen: [-1302, 1051, -0.16], // Ljungvägen's (-6_-5)
    hokstigen: [-1535, 1165, -0.17], // Hökstigen's, by Klöxhult (-7_-5)
    dio: [4760, -9160, 0],         // Diö's station (+19_+36), a town of the region
    eneryda: [12550, -16878, 0],   // Eneryda, the village in the north (+50_+67), a town of the region
    borox: [12692, -17122, 0],     // on Viregatan at Borox in Eneryda (+50_+68): the hall south of it, Tubagatan 4's works
    sawmill: [13610, -16741, 0],   // on the yard's road at the sawmill east of Eneryda (+54_+67), its halls and sheds
    virestad: [12512, -8157, 0],   // Virestad, by the church and the stop Virestad kyrka (+50_+32), a town of the region
    delary: [-11200, 150, 0],      // Delary, by the bank and the stop Delary on Hallandsvägen (-45_-1), a town of the region
    hallaryd: [-15600, 7050, 0],   // Hallaryd, between the church and the sockenstuga (-63_-29), a town of the region
    goteryd: [-15500, -2490, 0],   // Göteryd, between the church and the stop Göteryd (-62_+9), a town of the region
    pjatteryd: [-6600, -10330, 0],  // Pjätteryd, between the church and the stop Pjätteryd (-27_+41), a town of the region
    haradsback: [19600, 2510, 0],   // Häradsbäck, between Handelsboden and Härlunda kyrka (+78_-11), a town of the region
    karaboke: [7912, 40, 0],      // the stop Kåraböke on the old road by Bråthult (line 130), out between Häradsbäck and Älmhult
    liatorp: [7920, -12490, 0],    // Liatorp by the railway (+31_+49), a town of the region
    liatorphomes: [8375, -12625, 0], // Liatorp's tile with the most houses (+33_+50): 78, nearly all Lantmäteriet's (lm-houses.md)
    wood: [2195, -4965, 0],        // a wood between Älmhult and Diö, on the light ground (world/light/)
    field: [2495, -5485, 2.2],     // a field between Älmhult and Diö, on the light ground
    border: [-780, 4560, 2.6],     // by the line at the kommun's border, looking out over it: the scenery outside (world/border.ts)
    overpass: [2911, -5481, 0.32],  // the road Älmhult-Diö on its ramp up to the bridge over the line (world/light/banks.ts)
    handover: [2860, -6368, 1.57],  // the hand-over on the road Älmhult-Diö, where cars go on from one town's graph to the other's (traffic links)
    handover3: [6700, -11225, 2.2],  // the hand-over on Växjövägen between Diö and Liatorp (traffic links)
    shore: [826, -2903, 1.57],     // Möckeln's shore at Älmhult's northern edge, looking out over the lake (world/water/)
};
const PAGES: Record<string, object> = {
    phone: { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
    ipad: { viewport: { width: 820, height: 1180 }, screen: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
    // the owner's own, on its side, with Safari's bar
    tablet: { viewport: { width: 1366, height: 876 }, screen: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
    desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
};
const pages = (opt('page') ?? 'phone,desktop').split(',');
const spots = (opt('spots') ?? 'square,stortorget,street,gardens,villas,forest').split(',');
/** A spot by its name, or any place at all: `x/z` or `x/z/yaw`. */
const spotOf = (name: string): [number, number, number] => {
    const [x, z, yaw = 0] = name.split('/').map(Number), at = SPOTS[name] ?? (Number.isFinite(x) && Number.isFinite(z) ? [x!, z!, yaw] : null);
    if (!at) throw new Error(`--spots ${name}: no such spot, nor x/z/yaw`);
    return at as [number, number, number];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(what: string, ms: number, fn: () => Promise<unknown>, every = 250) {
    const end = Date.now() + ms;
    for (;;) {
        try { if (await fn()) return; } catch { /* not yet */ }
        if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
        await sleep(every);
    }
}

const procs: ChildProcess[] = [];
function start(cmd: string, args: string[], cwd: string, env: Record<string, string>) {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: 'ignore', detached: process.platform !== 'win32' });
    procs.push(p);
}
function stopAll() {
    for (const p of procs) try { if (process.platform === 'win32') p.kill(); else process.kill(-p.pid!, 'SIGTERM'); } catch { /* gone */ }
}

async function serve() {
    const shell = process.platform === 'win32';
    if (!argv.includes('--no-build')) {
        // not minified: the profile tells the parts of the client apart by the bundle's source map
        execFileSync('pnpm', ['--filter', 'client', 'exec', 'vite', 'build', '--minify', 'false', '--sourcemap', 'true', '--logLevel', 'error'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], shell });
        execFileSync('velt', ['build'], { cwd: join(ROOT, 'server'), stdio: ['ignore', 'ignore', 'inherit'], shell });
    }
    const JOIN_KEY = randomBytes(24).toString('base64url');
    start(join(ROOT, 'server', 'target', 'velt', shell ? 'elmhood-server.exe' : 'elmhood-server'), ['serve', '--port', String(SERVER_PORT), '--traffic-busy', '100', '--events', 'sample', '--planes', 'off'], join(ROOT, 'server'), { JOIN_KEY });
    start('pnpm', ['--filter', 'client', 'exec', 'vite', 'preview', '--port', String(CLIENT_PORT), '--strictPort', '--host', '127.0.0.1'], ROOT, { ELMHOOD_SERVER_PORT: String(SERVER_PORT), JOIN_KEY, ELMHOOD_RADIO_STANDIN: '1', ELMHOOD_FOLK_STANDIN: '1' });
    await until('the server', 60000, async () => (await fetch(`http://127.0.0.1:${SERVER_PORT}/health`)).ok);
    await until('the client', 120000, async () => (await fetch(CLIENT)).ok);
}

type Probe = {
    state(): { connected: boolean; id: number; tilesLoaded: number; lightShown?: number; travelling: boolean };
    player(): { x: number; z: number } | null;
    physics(): { tickMs: number; ticks: number; bodies: number };
    go(x: number, z: number, yaw: number): void;
    perf(): { start(): void; stop(): PerfReport } | null;
};
const ev = <T>(page: Page, fn: (e: Probe, a: number[]) => T, a: number[] = []): Promise<T> =>
    page.evaluate(([src, x]) => (0, eval)(`(${src})`)((window as unknown as { __elmhood: unknown }).__elmhood, x), [fn.toString(), a] as const) as Promise<T>;

/** What the page's renderer does while `during` runs: the main thread's tasks and collections. */
async function traced(cdp: CDPSession, during: () => Promise<void>): Promise<TraceEvent[]> {
    const events: TraceEvent[] = [];
    const take = (m: { value: unknown[] }) => { events.push(...m.value as TraceEvent[]); };
    cdp.on('Tracing.dataCollected', take);
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', '__metadata'], excludedCategories: ['*'] } });
    await during();
    const done = new Promise<void>((r) => cdp.once('Tracing.tracingComplete', () => r()));
    await cdp.send('Tracing.end');
    await done;
    cdp.off('Tracing.dataCollected', take);
    return events;
}

/** Waits until the player stands at (x, z) and the tiles round it have stopped coming. */
async function settle(page: Page, x: number, z: number) {
    await until(`the player at ${x}, ${z}`, 120000, () => ev(page, (e, [px, pz]) => { const s = e.state(), m = e.player(); return s.connected && s.id >= 0 && !s.travelling && !!m && Math.hypot(m.x - px, m.z - pz) < 40; }, [x, z]), 300);
    let last = -1, same = 0;
    // the tiles, or between the towns the light ground's cells (probeState.ts): some, and no more coming
    await until('the ground', 120000, async () => { const n = groundLoaded(await ev(page, (e) => e.state())); same = n > 0 && n === last ? same + 1 : 0; last = n; return same >= 4; }, 700);
}

async function go(page: Page, x: number, z: number, yaw: number) {
    await ev(page, (e, [px, pz, y]) => e.go(px, pz, y), [x, z, yaw]);
    await sleep(1300);
}

const n0 = (v: number) => Math.round(v).toLocaleString('en');
const n1 = (v: number) => v.toFixed(1);
const n2 = (v: number) => v.toFixed(2);

/** With the machine's graphics card: what a frame costs it, and how much less without each part
 *  (apps/client/src/meter/parts.ts). `labels`: what to price one by one too. */
async function gpuCosts(page: Page, labels: string[], pieces: string[]): Promise<Prices> {
    const r = await page.evaluate(([l, n, p, only]) => (window as unknown as { __elmhood: { perf(): { prices(l: string[], n: number, p: string[], only: boolean): Promise<Prices> } } }).__elmhood.perf().prices(l as string[], n as number, p as string[], only as boolean), [labels, Number(opt('rounds') ?? 5), pieces, argv.includes('--pairs')] as const);
    if (opt('parts')) {
        const own = await page.evaluate(([src, n]) => (window as unknown as { __elmhood: { perf(): { price(p: Part[], n: number): Promise<Prices> } } }).__elmhood.perf().price((0, eval)(src as string) as Part[], n as number), [readFileSync(opt('parts')!, 'utf8'), Number(opt('rounds') ?? 5)] as const);
        r.parts.push(...own.parts);
    }
    console.log(`  GPU: ${r.frame.toFixed(2)} ms a frame (by the clock ${r.wall.toFixed(2)}, the page's own part ${r.js.toFixed(2)}), + ${r.shadows.toFixed(2)} with the shadow map drawn`);
    for (const p of r.parts.filter((x) => x.pair)) console.log(`    ${p.saved.toFixed(2).padStart(7)} ms less with, on trial, ${p.name} (${p.low.toFixed(2)} to ${p.high.toFixed(2)})`);
    for (const p of r.parts.filter((x) => !x.pair)) console.log(`    ${p.saved.toFixed(2).padStart(7)} ms less without ${p.name} (${p.low.toFixed(2)} to ${p.high.toFixed(2)})`);
    return r;
}

/** `--overlay`: presses Mät, then Kopiera, and gives the report back. */
async function overlayReport(page: Page): Promise<string> {
    await page.evaluate(() => { const w = window as unknown as { copied: string }; w.copied = ''; navigator.clipboard.writeText = async (t) => { w.copied = t; }; });
    const button = page.getByRole('button', { name: /^Mät/ }), t0 = Date.now();
    await button.click();
    await sleep(1000);
    await until('Mät to be done', 240000, () => button.isEnabled(), 250);
    console.log(`  Mät took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.getByRole('button', { name: /kopiera/i }).click();
    await sleep(300);
    return page.evaluate(() => (window as unknown as { copied: string }).copied);
}

/** `--shader`: the fragment shaders' text changed on its way to the graphics card, to price a piece of them. */
const EDITS: Record<string, [string, string][]> = {
    weather: [['uGround.x > 0.01 || uGround.y > 0.01 || uGround.z > 0.01', 'false']],
    lamps: [['uLampMap.w > 0.001', 'false']],
    facade: [['float fStyle = floor(vFB.x + 0.5);', 'float fStyle = 0.0;']],
    shadows: [['( directLight.visible && receiveShadow ) ? getShadow(', 'false ? getShadow(']],
    sky: [['iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += vec3( 0.6 );'], ['vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 iblRadiance = vec3( 0.2 );']],
    cuts: [['if (length(ap - ab * t) < uCutW[i]) discard;', ''], ['if (i >= uCutN) break;', 'break;']],
    tones: [['gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );', '']],
};

async function measure(kind: string, out: Record<string, unknown>) {
    const { chromium } = await import('playwright-core');
    const browser = await chromium.launch({
        headless: true, channel: GPU ? 'chromium' : undefined, executablePath: opt('chromium'),
        args: GPU ? ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
    try {
        const ctx = await browser.newContext(PAGES[kind]);
        await ctx.addInitScript(([gpu, edits, flat]) => {
            localStorage.setItem('elmhood:name', 'perf'); localStorage.setItem('elmhood:look', '{}'); localStorage.removeItem('elmhood:pos');
            const P = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>;
            if (!gpu) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) P[f] = () => {};
            if (edits.length) {
                const was = P.shaderSource as (this: unknown, s: unknown, t: string) => void;
                P.shaderSource = function (sh: unknown, text: string) { for (const [a, b] of edits) text = text.split(a!).join(b!); was.call(this, sh, text); };
            }
            if (flat) {
                const was = HTMLCanvasElement.prototype.getContext as (this: unknown, k: string, o?: object) => unknown;
                (HTMLCanvasElement.prototype as { getContext: unknown }).getContext = function (k: string, o?: object) { return was.call(this, k, k === 'webgl2' ? { ...o, antialias: false } : o); };
            }
        }, [GPU, (opt('shader') ?? '').split(',').flatMap((k) => EDITS[k] ?? []), argv.includes('--no-antialias')] as const);
        const page = await ctx.newPage();
        page.on('pageerror', (e) => console.log(`  uncaught: ${e.message}`));
        // what the page downloads (bodies as sent), until the first spot is measured
        const got: Promise<[string, number]>[] = [];
        page.on('requestfinished', (r) => { got.push(r.sizes().then((z) => [r.url(), z.responseBodySize] as [string, number], () => [r.url(), 0] as [string, number])); });
        // a browser of its own clock: the same light, weather and people in every run
        const q = new URLSearchParams({ probe: '1', deer: 'calm', time: '12', date: '2026-06-10', weather: 'clear', ...Object.fromEntries(new URLSearchParams(opt('query') ?? '')) });
        if (argv.includes('--overlay')) q.set('perf', '1');
        for (const f of opt('off')?.split(',') ?? []) q.set(f, 'off');
        const [x0, z0] = spotOf(spots[0]!);
        q.set('pos', `${x0},${z0},0`);
        const cdp = await browser.newBrowserCDPSession(), pcdp = await ctx.newCDPSession(page);
        const t0 = Date.now();
        await page.goto(`${CLIENT}/?${q}`, { waitUntil: 'domcontentloaded' });
        if (GPU) console.log(`  ${await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!; return String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL)); })}`);
        await page.locator('.join button[type=submit]').click({ timeout: 60000 });
        await settle(page, x0, z0);
        console.log(`\n${kind}: in after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
        await sleep(9000);     // the townsfolk's network, the map and the labels come after a while
        const files = await Promise.all(got.splice(0));
        const roads = files.filter(([u]) => /roads\.gen/.test(u));
        console.log(`  downloaded ${(files.reduce((a, [, n]) => a + n, 0) / 1e6).toFixed(2)} MB in ${files.length} files by then (road graphs: ${roads.length}, ${(roads.reduce((a, [, n]) => a + n, 0) / 1e6).toFixed(2)} MB)`);

        const src = sourceIn((f) => { const map = join(ROOT, 'apps/client/dist/assets', `${f}.map`); return existsSync(map) ? linesOf(JSON.parse(readFileSync(map, 'utf8'))) : null; });

        for (const name of spots) {
            const [x, z, yaw0] = spotOf(name);
            // the stalls while its tiles load, coming from the spot before
            if (argv.includes('--profile')) { await pcdp.send('Profiler.enable'); await pcdp.send('Profiler.setSamplingInterval', { interval: 300 }); await pcdp.send('Profiler.start'); }
            const load = await traced(cdp, async () => { await go(page, x, z, yaw0); await settle(page, x, z); });
            if (argv.includes('--profile')) {
                const { profile } = await pcdp.send('Profiler.stop');
                console.log(`\n${kind} ${name}, loading, ms inside:\n${inside(profile as unknown as Profile, src).slice(0, 70).map(([k, v]) => `    ${n0(v).padStart(6)} ${k}`).join('\n')}`);
            }
            await sleep(2500);
            // what is drawn, looking four ways
            const drawn: PerfReport[] = [];
            for (let k = 0; k < 4; k++) {
                await go(page, x, z, yaw0 + k * Math.PI / 2);
                await ev(page, (e) => e.perf()!.start());
                await sleep(700);
                drawn.push(await ev(page, (e) => e.perf()!.stop()));
                const shots = opt('shots');
                if (shots && GPU) await page.screenshot({ path: join(shots, `${kind}-${name}-${k}.jpg`), type: 'jpeg', quality: 70, scale: 'css' });
            }
            if (argv.includes('--textures')) for (const [k, mb, n] of (await page.evaluate(() => (window as unknown as { __elmhood: { perf(): { textures(): [string, number, number][] } } }).__elmhood.perf().textures())).slice(0, 25)) console.log(`    ${n1(mb).padStart(8)} MB ${String(n).padStart(4)} ${k}`);
            if (argv.includes('--hand-made')) for (const [k, v] of (await page.evaluate(() => (window as unknown as { __elmhood: { perf(): { handMade(): [string, number][] } } }).__elmhood.perf().handMade())).slice(0, 40)) console.log(`    ${n0(v).padStart(8)} ${k}`);
            if (argv.includes('--hand-made')) console.log(await page.evaluate(() => (window as any).__elmhood.perf().wide()));
            if (GPU) {
                let pieces: [string, number, number][] = [];
                if (argv.includes('--overlay')) { console.log(await overlayReport(page)); continue; }
                if (argv.includes('--pieces')) {
                    // (what the report saw: looking the spot's own way)
                    await go(page, x, z, yaw0);
                    pieces = await page.evaluate(() => (window as unknown as { __elmhood: { perf(): { drawnPieces(): [string, number, number][] } } }).__elmhood.perf().drawnPieces());
                    console.log(`  hand-made in the picture: ${n0(pieces.reduce((a, p) => a + p[1], 0))} triangles, ${pieces.reduce((a, p) => a + p[2], 0)} draws`);
                    for (const [k, tris, d] of pieces.slice(0, 40)) console.log(`    ${n0(tris).padStart(8)} tris ${String(d).padStart(4)} draws  ${k}`);
                }
                const l = (argv.includes('--pieces') ? drawn[0]! : drawn.at(-1)!).rows;
                if (argv.includes('--labels')) for (const [k, r] of Object.entries(l).sort((a, b) => b[1].tris - a[1].tris).slice(0, 30)) console.log(`    ${n0(r.tris).padStart(8)} tris ${n0(r.draws).padStart(4)} draws  ${k}`);
                const prices = await gpuCosts(page, argv.includes('--labels') ? Object.entries(l).sort((a, b) => b[1].tris - a[1].tris).slice(0, 14).map(([k]) => k) : [], pieces.slice(0, 12).map(([k]) => k));
                out[`${kind} ${name} gpu`] = prices;
                if (argv.includes('--gpu-only')) continue;
            }
            // the main thread
            const busy = await traced(cdp, () => sleep(4000));
            await pcdp.send('Profiler.enable');
            await pcdp.send('Profiler.setSamplingInterval', { interval: 500 });
            await pcdp.send('Profiler.start');
            await sleep(4000);
            const { profile } = await pcdp.send('Profiler.stop');
            // what is in use, not what waits to be collected: objects, and the typed arrays apart
            await pcdp.send('HeapProfiler.collectGarbage');
            const use = await pcdp.send('Runtime.getHeapUsage') as { usedSize: number; backingStorageSize?: number };
            const heap = use.usedSize / 1e6, arrays = (use.backingStorageSize ?? NaN) / 1e6;
            const phys = await ev(page, (e) => e.physics());
            const f = framesOf(busy), l = framesOf(load), sys = systemsOf(profile as unknown as Profile, src);

            const sum = (r: PerfReport, k: 'draws' | 'tris' | 'shadowDraws' | 'shadowTris') => Object.values(r.rows).reduce((s, v) => s + v[k], 0);
            const mean = (k: 'draws' | 'tris' | 'shadowDraws' | 'shadowTris') => drawn.reduce((s, r) => s + sum(r, k), 0) / drawn.length;
            const worst = (k: 'draws' | 'tris' | 'shadowDraws' | 'shadowTris') => Math.max(...drawn.map((r) => sum(r, k)));
            const last = drawn.at(-1)!;
            const st = await ev(page, (e) => e.state());
            console.log(`\n${kind} ${name} (${st.tilesLoaded} tiles${st.lightShown ? `, ${st.lightShown} light cells` : ''})`);
            console.log(`  draws ${n0(mean('draws'))} + ${n0(mean('shadowDraws'))} shadow   triangles ${n0(mean('tris'))} (most ${n0(worst('tris'))}) + ${n0(mean('shadowTris'))} shadow   programs ${last.programs}  textures ${last.textures}  materials ${last.materials}  objects ${last.objects}`);
            console.log(`  CPU ${n2(f.perFrame)} ms a frame (${f.frames} frames, longest task ${n1(f.longest)} ms), GC ${n2(f.gcPerFrame)} ms a frame, longest ${n1(f.gcLongest)} ms   physics tick ${n2(phys.tickMs)} ms, ${phys.bodies} bodies   heap ${n0(heap)} MB + arrays ${n0(arrays)} MB   vertices ${n0(last.geometryMB)} MB (${n0(last.keptMB)} in the page too)  textures ${n0(last.textureMB)} MB`);
            console.log(`  loading: ${n0(l.busy)} ms of CPU, ${l.long.length} tasks over 50 ms (${l.long.slice(0, 8).map(n0).join(', ')}), GC ${n0(l.gc)} ms`);
            const rows: Record<string, { draws: number; tris: number; shadowDraws: number; shadowTris: number }> = {};
            for (const r of drawn) for (const [k, v] of Object.entries(r.rows)) { const t = rows[k] ??= { draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0 }; for (const c of ['draws', 'tris', 'shadowDraws', 'shadowTris'] as const) t[c] += v[c] / drawn.length; }
            for (const [k, v] of Object.entries(rows).sort((a, b) => b[1].tris + b[1].shadowTris - a[1].tris - a[1].shadowTris).slice(0, 16))
                console.log(`    ${k.padEnd(34)} ${n0(v.tris).padStart(10)} tris ${n1(v.draws).padStart(7)} draws   shadow ${n0(v.shadowTris).padStart(9)} ${n1(v.shadowDraws).padStart(6)}   ${n1(last.memory[k] ?? 0).padStart(6)} MB`);
            const total = sys.reduce((s, [, v]) => s + v, 0);
            console.log(`    CPU by part (%): ${sys.slice(0, 18).map(([k, v]) => `${k} ${n1(v / total * 100)}`).join(', ')}`);
            out[`${kind} ${name}`] = { tiles: st.tilesLoaded, drawn: rows, draws: mean('draws'), shadowDraws: mean('shadowDraws'), tris: mean('tris'), trisMost: worst('tris'), shadowTris: mean('shadowTris'), programs: last.programs, textures: last.textures, materials: last.materials, objects: last.objects, geometryMB: last.geometryMB, keptMB: last.keptMB, textureMB: last.textureMB, heap, arrays, cpu: f, load: l, systems: sys, memory: last.memory };
        }
    } finally {
        await Promise.race([browser.close().catch(() => {}), sleep(4000)]);
    }
}

const out: Record<string, unknown> = {};
const quit = (why: string) => { console.log(why); stopAll(); process.exit(1); };
process.on('SIGINT', () => quit('stopped'));
process.on('SIGTERM', () => quit('stopped'));
process.on('unhandledRejection', (e) => quit(String(e)));
/** At most this long (s), builds and all. */
setTimeout(() => quit('out of time (--limit)'), Number(opt('limit') ?? 1500) * 1000);
try {
    await serve();
    for (const p of pages) await measure(p, out);
    if (opt('json')) writeFileSync(opt('json')!, JSON.stringify(out));
} finally {
    stopAll();
}
process.exit(0);
