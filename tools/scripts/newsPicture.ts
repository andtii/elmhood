// A picture of the game for a piece of news (`pnpm news picture`): plays this checkout's `pnpm dev` in
// headless Chromium, with the machine's graphics card, and holds the camera where it is told.
import type { Page } from 'playwright-core';

export type PictureOptions = {
  site: string; w: number; h: number; maxBytes: number;
  /** where the camera is (world), which way it looks (radians) and its picture's height in degrees */
  x: number; z: number; yaw: number; pitch: number; fov: number;
  /** date, time and weather, as in the page's address */
  sky: string;
  /** walk ahead for so many seconds first, and take the picture with the player's own eyes (into a room) */
  walk: number;
  /** more for the page's address */
  query: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GPU: Record<string, string> = { darwin: 'metal', win32: 'd3d11' };

type Hooks = {
  state(): { connected: boolean; tilesLoaded: number; travelling: boolean };
  player(): { x: number; z: number } | null;
  look(at: { x: number; z: number; yaw: number; pitch: number; fov: number } | null): void;
};
declare const window: { __elmhood: Hooks };

/** Until the player stands at (x, z) and no more tiles come. */
async function settle(page: Page, x: number, z: number) {
  const end = Date.now() + 180_000;
  for (let same = 0, last = -1; same < 5;) {
    if (Date.now() > end) throw new Error('the town did not load in three minutes: are `pnpm dev` and `pnpm run server` running?');
    await sleep(400);
    const s = await page.evaluate(([px, pz]) => {
      const e = window.__elmhood, st = e?.state(), p = e?.player();
      return st?.connected && !st.travelling && p && Math.hypot(p.x - px!, p.z - pz!) < 25 ? st.tilesLoaded : -1;
    }, [x, z]).catch(() => -1);
    same = s > 0 && s === last ? same + 1 : 0;
    last = s;
  }
}

export async function playPicture(o: PictureOptions): Promise<Buffer> {
  const { chromium } = await import('playwright-core');
  const gpu = GPU[process.platform];
  const browser = await chromium.launch({ channel: 'chromium', args: gpu ? [`--use-angle=${gpu}`, '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h } });
    await ctx.addInitScript(() => {
      localStorage.setItem('elmhood:name', 'bild');
      localStorage.setItem('elmhood:look', '{}');
      localStorage.removeItem('elmhood:pos');
    });
    const page = await ctx.newPage();
    await page.goto(`${o.site}/?probe=1&deer=calm&${o.sky}&pos=${o.x},${o.z},${o.yaw}${o.query ? `&${o.query}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.locator('.join button[type=submit]').click({ timeout: 120_000 });
    await settle(page, o.x, o.z);
    await page.addStyleTag({ content: '.hud, .touch, [class*="-tag"] { display: none !important; }' });
    if (o.walk > 0) {
      await page.keyboard.down('w');
      await sleep(o.walk * 1000);
      await page.keyboard.up('w');
    } else await page.evaluate((v) => window.__elmhood.look(v), { x: o.x, z: o.z, yaw: o.yaw, pitch: o.pitch, fov: o.fov });
    await sleep(5000); // hand-made houses, the light, what loads for a nearer look
    for (let quality = 84; ; quality -= 8) {
      const b = await page.screenshot({ type: 'jpeg', quality });
      if (b.length <= o.maxBytes || quality < 40) return b;
    }
  } finally { await browser.close(); }
}
