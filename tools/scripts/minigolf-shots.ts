// Pictures of bangolf's holes from the workbench (apps/client/bangolf.html), with this checkout's `pnpm dev` running:
//   node tools/scripts/minigolf-shots.ts --out <folder> [--holes 1,2,3] [--phone] [--moments <file.json>]
// For each hole: from the tee and from above. `--moments`: [{ name, hole, t, x?, y?, aim?, v?, after?, survey? }],
// each drawn exactly then (workbench.ts, Still). One sheet of them all beside the pictures: sheet.jpg.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Bench, Still } from '../../apps/client/src/minigolf/workbench.ts';

declare const window: { bench: Bench };
const { values: o } = parseArgs({ options: { out: { type: 'string' }, holes: { type: 'string' }, phone: { type: 'boolean' }, moments: { type: 'string' }, site: { type: 'string' } } });
if (!o.out) throw new Error('--out <folder>');
const wt = resolve(import.meta.dirname, '../../.worktree.json');
const site = o.site ?? `http://localhost:${existsSync(wt) ? (JSON.parse(readFileSync(wt, 'utf8')) as { clientPort: number }).clientPort : 5180}`;
const holes = o.holes ? o.holes.split(',').map(Number) : Array.from({ length: 18 }, (_, i) => i + 1);
const moments: (Still & { name: string })[] = o.moments ? JSON.parse(readFileSync(o.moments, 'utf8')) as (Still & { name: string })[]
    : holes.flatMap((hole) => [{ name: `${hole}-tee`, hole, t: 6 }, { name: `${hole}-above`, hole, t: 6, survey: true }]);
mkdirSync(o.out, { recursive: true });

const gpu = ({ darwin: 'metal', win32: 'd3d11' } as Record<string, string>)[process.platform];
const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ channel: 'chromium', args: gpu ? [`--use-angle=${gpu}`, '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage({ viewport: o.phone ? { width: 390, height: 844 } : { width: 1280, height: 720 } });
    page.on('pageerror', (e) => { console.error(`shots: ${e.message}`); process.exitCode = 1; });
    page.on('console', (m) => { if (m.type() === 'error') console.error(`shots: ${m.text()}`); });
    await page.goto(`${site}/bangolf.html`, { waitUntil: 'load', timeout: 90_000 });
    await page.waitForFunction(() => !!window.bench, null, { timeout: 60_000 });
    const tiles: string[] = [];
    for (const m of moments) {
        // (what is drawn for the first time isn't there until the browser has made its shaders: again until two pictures running have as much in them)
        let r = await page.evaluate((s) => window.bench.still(s), m);
        for (let i = 0, was = -1; i < 40 && (!r.calls || r.calls !== was); i++) { was = r.calls; await page.waitForTimeout(100); r = await page.evaluate((s) => window.bench.still(s), m); }
        if (!r.calls) { console.error(`shots: ${m.name} is empty`); process.exitCode = 1; }
        const jpg = await page.screenshot({ type: 'jpeg', quality: 85, path: join(o.out, `${m.name}.jpg`) });
        tiles.push(`<figure><img src="data:image/jpeg;base64,${jpg.toString('base64')}"><figcaption>${m.name}</figcaption></figure>`);
        console.log(`${m.name}: ${r.calls} calls, ${r.triangles} triangles${r.holed === undefined ? '' : r.holed ? `, holed in ${r.time!.toFixed(1)} s` : `, stops after ${r.time!.toFixed(1)} s`}`);
    }
    const w = o.phone ? 300 : 620, per = o.phone ? 6 : 3;
    const sheet = await browser.newPage({ viewport: { width: w * per, height: 400 } });
    await sheet.setContent(`<style>body{margin:0;background:#111;display:flex;flex-wrap:wrap}figure{margin:0;width:${w}px;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:6px;top:4px;color:#fff;font:bold 20px sans-serif;text-shadow:0 0 4px #000}</style>${tiles.join('')}`);
    writeFileSync(join(o.out, 'sheet.jpg'), await sheet.screenshot({ type: 'jpeg', quality: 80, fullPage: true }));
} finally { await browser.close(); }
