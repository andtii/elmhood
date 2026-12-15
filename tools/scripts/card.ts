// `pnpm card`: the picture people see when a link to elmhood.com is shared, and the game's icons
// (AGENTS.md section 55). Needs this checkout's `pnpm dev` running.
//
//   pnpm card                  draws the card and the icons anew, and writes the card's address in index.html and om.html
//   pnpm card --look <folder>  only looks: every design as a PNG, also as small and as square as it gets
//
// The card's name says what it holds (elmhood-<hash>.jpg): WhatsApp and Facebook keep a picture for
// weeks by its address. The old one is taken away, so a card already sent keeps its copy there.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { icoOf, iconSvg } from './cardFiles.ts';

const { values: o } = parseArgs({ options: { look: { type: 'string' }, site: { type: 'string' } } });
const ROOT = resolve(import.meta.dirname, '../..'), PUBLIC = join(ROOT, 'apps/client/public'), PAGES = ['index.html', 'om.html'].map((f) => join(ROOT, 'apps/client', f));
const wt = join(ROOT, '.worktree.json');
const site = o.site ?? `http://localhost:${existsSync(wt) ? (JSON.parse(readFileSync(wt, 'utf8')) as { clientPort: number }).clientPort : 5180}`;
const GPU: Record<string, string> = { darwin: 'metal', win32: 'd3d11' }, gpu = GPU[process.platform];
const MAX = 300_000;

const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ channel: 'chromium', args: gpu ? [`--use-angle=${gpu}`, '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    page.on('pageerror', (e) => { console.error(`card: ${e.message}`); process.exitCode = 1; });
    if (o.look) {
        mkdirSync(o.look, { recursive: true });
        for (const name of ['day', 'evening']) { await show(page, name); await page.screenshot({ path: join(o.look, `${name}.png`) }); }
    } else {
        await show(page, 'day');
        let jpg: Buffer, quality = 92;
        do jpg = await page.screenshot({ type: 'jpeg', quality }); while (jpg.length > MAX * 0.95 && (quality -= 4) > 40);
        const dir = join(PUBLIC, 'share'), name = `elmhood-${createHash('sha256').update(jpg).digest('hex').slice(0, 10)}.jpg`;
        mkdirSync(dir, { recursive: true });
        for (const f of readdirSync(dir)) if (/^elmhood-\w+\.jpg$/.test(f) && f !== name) unlinkSync(join(dir, f));
        writeFileSync(join(dir, name), jpg);
        for (const f of PAGES) writeFileSync(f, readFileSync(f, 'utf8').replace(/\/share\/elmhood-\w+\.jpg/g, `/share/${name}`));
        console.log(`share/${name}: ${Math.round(jpg.length / 1000)} kB (quality ${quality})`);

        const svg = readFileSync(join(PUBLIC, 'favicon.svg'), 'utf8');
        mkdirSync(join(PUBLIC, 'icons'), { recursive: true });
        const png = (size: number, kind: 'round' | 'full' | 'maskable') => icon(page, iconSvg(svg, kind), size);
        writeFileSync(join(PUBLIC, 'icons/icon-192.png'), await png(192, 'round'));
        writeFileSync(join(PUBLIC, 'icons/icon-512.png'), await png(512, 'round'));
        writeFileSync(join(PUBLIC, 'icons/maskable-512.png'), await png(512, 'maskable'));
        writeFileSync(join(PUBLIC, 'apple-touch-icon.png'), await png(180, 'full'));   // iOS rounds it itself
        writeFileSync(join(PUBLIC, 'favicon.ico'), icoOf(await png(32, 'round'), 32));
        console.log('icons/*.png, apple-touch-icon.png, favicon.ico');
    }
} finally { await browser.close(); }

async function show(page: Page, name: string) {
    await page.goto(`${site}/card/?card=${name}`, { waitUntil: 'load', timeout: 90_000 });
    await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60_000 });
    await page.waitForTimeout(700);
}

async function icon(page: Page, svg: string, size: number): Promise<Buffer> {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    // (drawn, and not the page before it)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0)))));
    const png = await page.screenshot({ omitBackground: true });
    return png;
}
