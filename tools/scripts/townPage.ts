// A page of the built game for the scripts that go about in it (browser-round.ts, browser-moves.ts): in town as somebody
// new, all it complains of noted with where it was.
import type { Page } from 'playwright-core';
import { complaint, type Complaints } from './complaints.ts';
import { until } from './localTown.ts';

/** Everything the page complains of goes into `said`: uncaught errors, the console's errors and warnings, failed requests. */
export function listen(page: Page, said: Complaints, where: () => string) {
    // (a jump that came too soon after the last is the script's own haste: the game sends it again)
    const add = (kind: string, text: string, stack = '') => { if (!/teleporting too often/.test(text)) complaint(said, kind, text, where(), stack); };
    page.on('pageerror', (e) => add('uncaught', e.message, e.stack));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') add(`console ${m.type()}`, m.text(), m.location().url ? `${m.location().url}:${m.location().lineNumber}` : ''); });
    page.on('response', (r) => { if (r.status() >= 400) add(`HTTP ${r.status()}`, r.url()); });
    page.on('requestfailed', (r) => add('request failed', `${r.url()} (${r.failure()?.errorText})`));
    page.on('crash', () => add('crash', 'the page crashed'));
}

type W = { __elmhood: { draw(on: boolean): void; state(): { connected: boolean; id: number }; player(): unknown } };

/** Opens the game at x, z and goes in as `name`. `draw`: false for a page that draws nothing until it is asked to. */
export async function enterTown(page: Page, client: string, name: string, at: { x: number; z: number }, query: Record<string, string>, draw: boolean) {
    await page.addInitScript((n) => { localStorage.setItem('elmhood:name', n); localStorage.setItem('elmhood:look', '{}'); localStorage.removeItem('elmhood:pos'); }, name);
    const q = new URLSearchParams({ probe: '1', ...query, pos: `${at.x},${at.z},0` });
    await page.goto(`${client}/?${q}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    if (!draw) await until('the probe', 30_000, () => page.evaluate(() => { (window as unknown as W).__elmhood.draw(false); return true; }));
    await page.locator('.join button[type=submit]').click({ timeout: 60_000 });
    await until(`${name} to be in town`, 120_000, () => page.evaluate(() => { const e = (window as unknown as W).__elmhood, s = e.state(); return s.connected && s.id >= 0 && !!e.player(); }), 500);
}
