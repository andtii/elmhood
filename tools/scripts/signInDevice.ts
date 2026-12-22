// What the sign-in and the admin page's checks (account-check.ts, admin-check.ts) have in common: a
// device with passkeys of its own against `pnpm dev`, the codes it mails, and the telling.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import { opt } from './args.ts';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';

const ROOT = resolve(import.meta.dirname, '..', '..'), FILE = join(ROOT, WORKTREE_FILE);
/** The dev server's players (apps/client/vite.config.ts). */
export const PLAYERS = join(ROOT, 'apps/client/node_modules/.elmhood-players.json');
const info = (existsSync(FILE) && parseWorktreeInfo(readFileSync(FILE, 'utf8'))) || portsFor(0);
/** The dev client. Not 127.0.0.1: a passkey belongs to a name. */
export const URL_ = `http://localhost:${process.env.ELMHOOD_CLIENT_PORT ?? info.clientPort}`;
/** The game as the checks open it. */
export const GAME = `${URL_}/?probe=1&deer=calm&traffic=off`;
export const MAIL = opt('mail') ?? '', OUT = opt('out') ?? '';

let failed = 0;
export const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
export const picture = async (p: Page, name: string) => { if (OUT) await p.screenshot({ path: join(OUT, `${name}.png`) }); };
/** Nothing went wrong in the pages of these devices. */
export function noErrors(who: readonly (readonly [string, Device])[], of = (n: string) => `on the ${n} device`) {
    for (const [n, d] of who) check(d.errors.length === 0, `no errors ${of(n)}${d.errors.length ? `: ${d.errors.join('; ')}` : ''}`);
}

const read = new Map<string, number>();
/** The code in the next mail to `to`, from the dev server's output; waits 10 s for it. */
export async function mailedCode(to: string): Promise<string> {
    const after = read.get(to) ?? 0;
    read.set(to, after + 1);
    for (let i = 0; i < 100; i++) {
        const all = [...readFileSync(MAIL, 'utf8').matchAll(new RegExp(`\\[mail\\] ${to.replaceAll('.', '\\.')}: (\\d{6})`, 'g'))];
        if (all.length > after) return all.at(-1)![1]!;
        await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error(`no mail to ${to} in ${MAIL}`);
}

const browsers: Browser[] = [];
/** A device: its own browser and cookies, and an authenticator that shows no dialog (`keys`: passkeys synced to it). */
export async function device(opts: BrowserContextOptions, keys: Passkey[] = []) {
    const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    browsers.push(browser);
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    for (const credential of keys) await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });
    return { page, errors, keys: async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials };
}
export type Device = Awaited<ReturnType<typeof device>>;
/** A passkey as the authenticator hands it out and takes it in (Chrome's WebAuthn.Credential). */
export interface Passkey { credentialId: string; isResidentCredential: boolean; rpId?: string; privateKey: string; userHandle?: string; signCount: number }

/** Past the figure creator, if it comes, into the game. */
async function pastCreator(page: Page) {
    await page.locator('.kc-go, .hud').first().waitFor({ timeout: 60000 });
    if (await page.locator('.kc-go').isVisible()) await page.locator('.kc-go').click();
}
/** Software WebGL draws the town slowly: don't. */
const stopDrawing = (page: Page) => page.evaluate(() => (window as unknown as { __elmhood: { draw?(on: boolean): void } }).__elmhood.draw?.(false));

/** Past the figure creator and in town: joined, and not drawing. */
export async function inGame({ page }: Device) {
    await pastCreator(page);
    await page.locator('.hud').waitFor({ timeout: 60000 });
    await page.waitForFunction(() => (window as unknown as { __elmhood?: { state?(): { id: number } } }).__elmhood?.state?.().id! >= 0, undefined, { timeout: 60000 });
    await stopDrawing(page);
}
/** The account panel, from the menu's row: "Bli medlem eller logga in" for a guest, "Konto" for an account (hud/Menu.tsx). */
export async function openAccount({ page }: Device) {
    await page.locator('.dock-menu').click();
    await page.locator('.hud-menu .menu-row', { hasText: /^(Konto|Bli medlem)/ }).click();
    await page.locator('.account-panel').waitFor();
}
/** Signs in with a code mailed to `email`, in the form in the account panel. */
export async function byMail({ page }: Device, email: string) {
    const form = page.locator('.account-panel');
    await form.locator('input[type=email]').fill(email);
    await form.locator('.sign-age input').check();
    await form.locator('.sign-go').click();
    await form.locator('.sign-code').fill(await mailedCode(email));
}

/** Runs the check; what it throws fails it, with a picture of every page. Ends the process. */
export async function run(steps: () => Promise<void>): Promise<never> {
    try { await steps(); } catch (e) {
        check(false, (e as Error).message);
        for (const [i, b] of browsers.entries()) for (const p of b.contexts().flatMap((c) => c.pages())) await picture(p, `failed-${i}`);
    } finally {
        for (const b of browsers) await b.close();
    }
    process.exit(failed ? 1 : 0);
}
