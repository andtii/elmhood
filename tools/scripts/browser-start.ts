// What holds the page's main thread from "Spela" until one stands in town and a while after: every task over 50 ms, the
// longest first, with when it came, how much of it was the thread's own work, the functions in it and the built file they
// are in. By hand, never in CI.
//
//   pnpm browser:start [--no-build] [--slow 4] [--times 3] [--page phone|tablet|desktop] [--wait 6] [--after 10] [--json <file>]
//                                       [--card d3d11|metal|gl [--channel msedge]] [--chromium <path>] [--headed] [--no-draw]
//
// Without --card the picture is drawn by the processor (software WebGL), and what the page waits for it says nothing about a
// real one: --no-draw leaves the picture's draw calls out. With --card it is the machine's own graphics card. The page's
// processor is held back `--slow` times, its workers are not. The title stands `--wait` seconds first: the game's files are
// fetched ahead meanwhile (0: whoever presses at once). `--query time=12` adds to the page's address.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { opt } from './args.ts';
import { LocalTown, SLOT, sleep, until } from './localTown.ts';
import { builtSource, trace } from './holds.ts';
import { heaviest, inside, type Profile } from './perf-read.ts';
import { SOFTWARE_GL } from './softwareGl.ts';

const ROOT = resolve(import.meta.dirname, '..', '..'), OUT = resolve(opt('out') ?? join(ROOT, 'browser-check-out'));
const argv = process.argv.slice(2), SLOW = Number(opt('slow') ?? 4), TIMES = Number(opt('times') ?? 3), AFTER = Number(opt('after') ?? 10), WAIT = Number(opt('wait') ?? 6), HELD = 50, CARD = opt('card');
const PAGES: Record<string, object> = {
    phone: { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
    tablet: { viewport: { width: 1366, height: 876 }, screen: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
    desktop: { viewport: { width: 1280, height: 720 } },
};
const PAGE = opt('page') ?? 'phone';
const src = builtSource();
type Hold = { run: number; at: number; clock: number; own: number; by: string[]; most: [string, number][]; events: string[]; files: string[] };
const holds: Hold[] = [], stood: number[] = [], log = (s: string) => console.log(s);

/** The built files the time was spent in, longest first (ms). */
function filesOf(p: Profile): string[] {
    const url = new Map(p.nodes.map((n) => [n.id, n.callFrame])), out = new Map<string, number>();
    p.samples.forEach((id, i) => { const f = url.get(id)!, k = /([^/]+)$/.exec(f.url)?.[1] ?? f.functionName; out.set(k, (out.get(k) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000); });
    return [...out].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, ms]) => `${k} ${ms.toFixed(0)}`);
}

const town = new LocalTown({ client: 6820 + SLOT, server: 9720 + SLOT }, OUT, log);
mkdirSync(OUT, { recursive: true });
if (!argv.includes('--no-build')) await town.build(true);
const { chromium } = await import('playwright-core');
try {
    await town.serve();
    for (let run = 1; run <= TIMES; run++) {
        const b = await chromium.launch({ headless: !argv.includes('--headed'), channel: opt('channel'), executablePath: opt('chromium'), args: CARD ? [`--use-angle=${CARD}`, '--ignore-gpu-blocklist', '--enable-gpu'] : [...SOFTWARE_GL] });
        try {
            const ctx = await b.newContext(PAGES[PAGE]!);
            await ctx.addInitScript((draw) => {
                localStorage.setItem('elmhood:name', 'start'); localStorage.setItem('elmhood:look', '{}'); localStorage.removeItem('elmhood:pos');
                addEventListener('submit', () => performance.mark('spela'), true);
                if (!draw) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) (WebGL2RenderingContext.prototype as unknown as Record<string, unknown>)[f] = () => {};
            }, !argv.includes('--no-draw'));
            const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), browser = await b.newBrowserCDPSession();
            page.on('pageerror', (e) => log(`uncaught: ${e.message}`));
            await page.goto(`${town.client}/?probe=1&${opt('query') ?? 'time=12&date=2026-06-10&weather=clear'}`, { waitUntil: 'load', timeout: 60_000 });
            await page.locator('.join button[type=submit]').waitFor({ timeout: 60_000 });
            if (run === 1) log(`drawn by: ${await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!, x = g.getExtension('WEBGL_debug_renderer_info'); return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); })}`);
            await sleep(WAIT * 1000);
            await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
            const end = await trace(browser, cdp, HELD);
            const began = Date.now();
            await page.locator('.join button[type=submit]').click({ timeout: 60_000 });
            await until('to stand in town', 180_000, () => page.evaluate(() => { const e = (window as unknown as { __elmhood: { state(): { connected: boolean; travelling: boolean; tilesLoaded: number }; player(): unknown } }).__elmhood, s = e.state(); return s.connected && !s.travelling && s.tilesLoaded > 0 && !!e.player(); }), 300);
            stood.push((Date.now() - began) / 1000);
            await sleep(AFTER * 1000);
            const { tasks: all, marks } = await end(), from = marks.get('spela')!, tasks = all.filter((t) => t.ts + t.clock * 1000 > from);
            for (const t of tasks) holds.push({ run, at: (t.ts - from) / 1e6, clock: t.clock, own: t.own, by: heaviest(t.part, src, 0.4), most: inside(t.part, src).slice(0, 60), files: filesOf(t.part), events: t.events.slice(0, 8) });
            log(`run ${run}: on the ground after ${stood.at(-1)!.toFixed(1)} s; ${tasks.length} holds over ${HELD} ms, ${(tasks.reduce((s, t) => s + t.clock, 0) / 1000).toFixed(1)} s in all; the longest ${tasks.map((t) => t.clock).sort((x, y) => y - x).slice(0, 6).map((x) => x.toFixed(0)).join(', ')} ms`);
        } finally { await Promise.race([b.close().catch(() => {}), sleep(4000)]); }
    }
} finally { town.stop(); }
if (opt('json')) writeFileSync(opt('json')!, JSON.stringify({ slow: SLOW, card: CARD, page: PAGE, stood, holds }));
console.log(`\n${PAGE}, held back ${SLOW} times; the longest holds of all runs:`);
for (const h of holds.sort((a, b) => b.clock - a.clock).slice(0, 14)) {
    console.log(`\n${h.clock.toFixed(0)} ms (${h.own.toFixed(0)} of its own), run ${h.run}, ${h.at.toFixed(1)} s after Spela\n  way down: ${h.by.slice(-9).join(' > ') || '-'}\n  inside: ${h.most.slice(0, 24).map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', ')}\n  files: ${h.files.join(', ')}\n  the browser's: ${h.events.join(', ')}`);
}
process.exit(0);
