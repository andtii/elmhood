// Pictures of the game beside photos of the real place (`pnpm photos compare`, AGENTS.md section
// 34): plays this checkout's `pnpm dev` in headless Chromium, with the machine's graphics card.
import { writeFileSync } from 'node:fs';
import type { Page } from 'playwright-core';
import type { View } from './photosView.ts';
import { groundLoaded } from './probeState.ts';

/** One picture to take: the photo it goes beside, what to write over it, and where it goes. */
export type Shot = { photo: Buffer; w: number; h: number; title: string; view: View; date: string; time: string; out: string };

const HEIGHT = 900;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function until(what: string, ms: number, fn: () => Promise<boolean>) {
  const end = Date.now() + ms;
  for (;;) {
    try { if (await fn()) return; } catch { /* not yet */ }
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(300);
  }
}

type Hooks = {
  state(): { connected: boolean; tilesLoaded: number; lightShown?: number; travelling: boolean };
  player(): { x: number; z: number } | null;
  go(x: number, z: number, yaw: number): void;
  look(at: Omit<View, 'from'> | null): void;
  sky(q: string): void;
};
declare const window: { __elmhood: Hooks };

/** Until the player is at (x, z) and no more ground comes. */
async function settle(page: Page, x: number, z: number) {
  await until(`the player at ${x.toFixed(0)}, ${z.toFixed(0)}`, 120_000, () => page.evaluate(([px, pz]) => {
    const e = window.__elmhood, s = e.state(), p = e.player();
    return s.connected && !s.travelling && !!p && Math.hypot(p.x - px!, p.z - pz!) < 25;
  }, [x, z]));
  let last = -1, same = 0;
  // the tiles round it, or between the towns the light ground's cells (probeState.ts): some, and no more coming
  await until('the ground', 120_000, async () => {
    const n = groundLoaded(await page.evaluate(() => window.__elmhood.state()));
    same = n > 0 && n === last ? same + 1 : 0;
    last = n;
    return same >= 4;
  });
}

const GPU: Record<string, string> = { darwin: 'metal', win32: 'd3d11' };

/** Takes every picture and saves each beside its photo. */
export async function takePictures(site: string, shots: Shot[], weather: string, done: (s: Shot) => void): Promise<void> {
  const { chromium } = await import('playwright-core');
  const gpu = GPU[process.platform];
  const browser = await chromium.launch({ channel: 'chromium', args: gpu ? [`--use-angle=${gpu}`, '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: HEIGHT } });
    await ctx.addInitScript(() => {
      localStorage.setItem('elmhood:name', 'photos');
      localStorage.setItem('elmhood:look', '{}');
      localStorage.removeItem('elmhood:pos');
    });
    const page = await ctx.newPage(), sheet = await browser.newPage();
    const first = shots[0]!.view;
    await page.goto(`${site}/?probe=1&deer=calm&pos=${first.x},${first.z},${first.yaw}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.locator('.join button[type=submit]').click({ timeout: 120_000 });
    await settle(page, first.x, first.z);
    await page.addStyleTag({ content: '.hud, [class*="-tag"] { display: none !important; }' });

    for (const [n, s] of shots.entries()) {
      const { from: _, ...at } = s.view;
      if (n) {
        await page.evaluate((v) => window.__elmhood.go(v.x, v.z, v.yaw), at);
        await sleep(1300); // the server takes one jump a second
        await settle(page, at.x, at.z);
      }
      const width = Math.round((HEIGHT * s.w) / s.h);
      await page.setViewportSize({ width, height: HEIGHT });
      await page.evaluate(([v, q]) => { window.__elmhood.sky(q); window.__elmhood.look(v); }, [at, `date=${s.date}&time=${s.time}&weather=${weather}`] as const);
      await sleep(4000); // hand-made houses, the light, what loads for a nearer look
      const game = await page.screenshot({ type: 'jpeg', quality: 90 });
      await page.evaluate(() => window.__elmhood.look(null));

      const img = (b: Buffer) => `<img height="${HEIGHT}" width="${width}" src="data:image/jpeg;base64,${b.toString('base64')}">`;
      await sheet.setViewportSize({ width: width * 2 + 8, height: HEIGHT + 34 });
      await sheet.setContent(`<style>body{margin:0;background:#222;color:#fff;font:18px/34px sans-serif}div{display:flex;gap:8px}b{width:${width}px;padding-left:8px;box-sizing:border-box;white-space:nowrap;overflow:hidden}</style><div><b>Photo: ${s.title}</b><b>Game</b></div><div>${img(s.photo)}${img(game)}</div>`);
      await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
      writeFileSync(s.out, await sheet.screenshot({ type: 'jpeg', quality: 88 }));
      done(s);
    }
  } finally {
    await Promise.race([browser.close().catch(() => {}), sleep(4000)]);
  }
}
