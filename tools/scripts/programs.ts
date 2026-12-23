// Every shader program a first visit makes, in order: when it was asked for, was ready and was first drawn with, in seconds
// from "Spela" (before it: minus), how long the page stood still for it, how long its two shaders are, and what it is. The
// browser is new each time, so it has none from before. On Windows (Direct3D) one takes seconds.
//
//   node tools/scripts/programs.ts --url http://localhost:4173 [--query "date=2026-06-21&time=12"] [--seconds 45]
//        [--title 4] (s on the title screen first) [--channel msedge] [--chromium <path>] [--software] [--headed] [--long]
//
// `ready` is empty where the browser can't tell (software graphics). Serve a build: the dev server's page is another.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flag, opt } from './args.ts';

type Program = { n: number; asked: number; ready: number; drawn: number; block: number; type: string; name: string; v: number; f: number; loops: number; tex: number; defs: string };

const { chromium } = await import('playwright-core'), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const query = opt('query'), url = `${opt('url') ?? 'http://localhost:4173'}/?probe=1${query ? `&${query}` : ''}`, seconds = Number(opt('seconds') ?? 45);
const browser = await chromium.launch({
    headless: !flag('headed'), channel: opt('channel'), executablePath: opt('chromium'),
    args: flag('software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'sv-SE' })).newPage();
await page.addInitScript({ content: `(() => {\n${readFileSync(join(import.meta.dirname, 'programs-page.js'), 'utf8')}\n})();` });
await page.goto(url);
await page.locator('.join input').first().waitFor();
await wait(Number(opt('title') ?? 4) * 1000);
await page.locator('.join input').first().fill('Alva');
const from = await page.evaluate(`(() => { const t = performance.now(); document.querySelector('.join button[type=submit]').click(); return t; })()`) as number;
// (somebody new picks their clothes first)
void page.getByRole('button', { name: 'Gå ut i byn' }).click({ timeout: 15_000 }).catch(() => {});
const shown: Record<number, string> = {}, end = Date.now() + seconds * 1000;
while (Date.now() < end) {
    const s = await page.evaluate('[performance.now(), window.__elmhood?.state?.().tilesLoaded ?? 0]').catch(() => null) as [number, number] | null;
    if (s) for (const k of [1, 4, 9]) if (s[1] >= k) shown[k] ??= ((s[0] - from) / 1000).toFixed(1);
    await wait(100);
}
const all = await page.evaluate('window.__programs.map(({ gl, pr, ...e }) => e)') as Program[], at = (t: number) => (t ? ((t - from) / 1000).toFixed(2) : '-').padStart(7);
console.log(`tiles shown (s from Spela): ${Object.entries(shown).map(([n, t]) => `${n} at ${t}`).join(', ') || 'none'}; ${all.length} programs`);
console.log('  #   asked   ready   drawn  took s stood ms  vertex fragment loops reads  what');
for (const e of all) console.log([String(e.n).padStart(3), at(e.asked), at(e.ready), at(e.drawn), (e.ready ? ((e.ready - e.asked) / 1000).toFixed(2) : '-').padStart(7), e.block.toFixed(0).padStart(8), String(e.v).padStart(7), String(e.f).padStart(8), String(e.loops).padStart(5), String(e.tex).padStart(5), '', `${e.type} ${e.name}`.trim(), flag('long') ? e.defs : e.defs.slice(0, 110)].join(' '));
await browser.close();
