// The live start page opened in a browser, as a visitor who only looks: nothing is pressed, and what isn't a plain
// GET never leaves the browser, so no player, note or visit is left behind on the site. Only the title screen: the
// town itself is the browser check's (browser-check.ts), before the release.
import { SOFTWARE_GL } from './softwareGl.ts';

/** `problems`: what the page said was wrong; `none`: it couldn't be looked at here, and why. */
export type Look = { problems: string[] } | { none: string };

/** Chromium's own notes that are no fault of the page. */
const FINE = /GPU stall due to ReadPixels/;

export async function lookAt(site: string): Promise<Look> {
  let browser;
  try {
    const { chromium } = await import('playwright-core');
    const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
    browser = await chromium.launch({ timeout: 30_000, args: [...SOFTWARE_GL], ...(proxy && /^https:/.test(site) ? { proxy: { server: proxy } } : {}) });
  } catch (e) {
    return { none: `no browser here (${(e as Error).message.trim().split('\n')[0]!.slice(0, 100)}); once: pnpm exec playwright-core install --only-shell chromium` };
  }
  const problems: string[] = [], host = new URL(site).host;
  try {
    const page = await browser.newPage();
    await page.route('**/*', (r) => (r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 204 })));
    page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !FINE.test(m.text())) problems.push(`console: ${m.text()}`); });
    page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).host === host) problems.push(`HTTP ${r.status()} ${r.url()}`); });
    await page.goto(`${site}/`, { waitUntil: 'load', timeout: 60_000 });
    await page.locator('.join button[type=submit]').waitFor({ timeout: 30_000 });
    // what it fetches once it is drawn: the game's files
    await page.waitForTimeout(5000);
  } catch (e) {
    problems.push(`the title screen did not show: ${(e as Error).message.split('\n')[0]}`);
  } finally {
    await browser.close().catch(() => {});
  }
  return { problems: [...new Set(problems)] };
}
