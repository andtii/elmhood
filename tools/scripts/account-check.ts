// Signing in, in real browsers: a guest makes an account with a mailed code, saves a passkey, and
// is the same player on another device, by passkey and by mail; then confirms, logs out, deletes.
//
//   JOIN_KEY=dev pnpm server                          (in one terminal)
//   JOIN_KEY=dev pnpm dev 2>&1 | tee /tmp/dev.log     (in another)
//   node tools/scripts/account-check.ts --mail /tmp/dev.log [--out <dir>]
//
// The mailed codes are read from the dev server's output. Passkeys come from Chrome's virtual
// authenticator, which shows no dialog. --out: pictures of each step.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? '' : process.argv[i + 1] ?? ''; };
const ROOT = resolve(import.meta.dirname, '..', '..');
const FILE = join(ROOT, WORKTREE_FILE), PLAYERS = join(ROOT, 'apps/client/node_modules/.elmhood-players.json');
const info = (existsSync(FILE) && parseWorktreeInfo(readFileSync(FILE, 'utf8'))) || portsFor(0);
// not 127.0.0.1: a passkey belongs to a name
const URL_ = `http://localhost:${process.env.ELMHOOD_CLIENT_PORT ?? info.clientPort}`;
const MAIL = arg('mail'), OUT = arg('out');
const EMAIL = `asa${Date.now()}@example.se`, NAME = `Asa ${String(Date.now()).slice(-4)}`;

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const picture = async (p: Page, name: string) => { if (OUT) await p.screenshot({ path: join(OUT, `${name}.png`) }); };

async function mailedCode(after: number): Promise<string> {
    for (let i = 0; i < 100; i++) {
        const all = [...readFileSync(MAIL, 'utf8').matchAll(new RegExp(`\\[mail\\] ${EMAIL.replaceAll('.', '\\.')}: (\\d{6})`, 'g'))];
        if (all.length > after) return all.at(-1)![1]!;
        await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error(`no mail to ${EMAIL} in ${MAIL}`);
}
let mails = 0;

const browsers: Browser[] = [];
/** A device: its own browser and cookies, and an authenticator (`keys`: passkeys synced to it). */
async function device(opts: BrowserContextOptions, keys: Passkey[] = []) {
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
    await page.goto(`${URL_}/?probe=1&deer=calm&traffic=off`, { waitUntil: 'domcontentloaded' });
    return { page, errors, keys: async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials };
}
type Device = Awaited<ReturnType<typeof device>>;
type Passkey = Awaited<ReturnType<Device['keys']>>[number];

/** Past the figure creator, into the game. */
async function inGame(d: Device) {
    await d.page.locator('.kc-go, .hud').first().waitFor({ timeout: 60000 });
    if (await d.page.locator('.kc-go').isVisible()) await d.page.locator('.kc-go').click();
    await d.page.locator('.hud').waitFor({ timeout: 60000 });
    await d.page.waitForFunction(() => (window as unknown as { __elmhood?: { state(): { id: number } } }).__elmhood?.state().id! >= 0, undefined, { timeout: 60000 });
    // software WebGL draws the town slowly: don't
    await d.page.evaluate(() => (window as unknown as { __elmhood: { draw?(on: boolean): void } }).__elmhood.draw?.(false));
}
const who = (d: Device) => d.page.evaluate(async () => {
    const r = await fetch('/api/account');
    const pid = (window as unknown as { __elmhood: { who(): { me: { pid: string } } } }).__elmhood.who().me.pid;
    return { ...(await r.json()) as { kind: string; name: string; methods: { type: string }[] }, pid };
});
async function openAccount(d: Device) {
    await d.page.locator('.dock-menu').click();
    await d.page.locator('.hud-menu .menu-row', { hasText: 'onto' }).first().click();
    await d.page.locator('.account-panel').waitFor();
}
async function byMail(d: Device, where: string) {
    await d.page.locator(`${where} input[type=email]`).fill(EMAIL);
    await d.page.locator(`${where} .sign-age input`).check();
    await d.page.locator(`${where} .sign-go`).click();
    await d.page.locator(`${where} .sign-code`).waitFor();
    await d.page.locator(`${where} .sign-code`).fill(await mailedCode(mails++));
}

try {
    // the first device: a guest, then an account
    const a = await device({ viewport: { width: 1100, height: 760 } });
    await a.page.locator('.join input').fill(NAME);
    await a.page.locator('.join .sign-link').waitFor();
    await picture(a.page, '1-join');
    await a.page.locator('.join button[type=submit]').click();
    await inGame(a);
    const guest = await who(a);
    check(guest.kind === 'guest' && guest.name === NAME, `a guest walks in: ${guest.kind} "${guest.name}" ${guest.pid}`);
    await openAccount(a);
    await picture(a.page, '2-guest');
    await a.page.locator('.account-panel .sign-go').click();
    await a.page.locator('.account-panel input[type=email]').fill(EMAIL);
    await a.page.locator('.account-panel .sign-go').click();
    check(await a.page.locator('.account-panel .sign-error').innerText().then((t) => t.includes('13')), 'no account without saying 13');
    await byMail(a, '.account-panel');
    await a.page.locator('.account-offer').waitFor();
    await picture(a.page, '3-account');
    const acc = await who(a);
    check(acc.kind === 'account' && acc.pid === guest.pid && acc.name === NAME, `by a mailed code the guest becomes an account, the same player: ${acc.kind} "${acc.name}" ${acc.pid}`);
    // signed in a while ago: it has to be confirmed, with what the account has, and then goes on
    const rows = JSON.parse(readFileSync(PLAYERS, 'utf8')) as { sessions: { created?: number }[] };
    for (const s of rows.sessions) s.created = (s.created ?? 0) - 3600;
    writeFileSync(PLAYERS, JSON.stringify(rows));
    await a.page.locator('.account-offer').click();
    await a.page.locator('.account-panel .sign-in').waitFor();
    check(!(await a.page.locator('.account-panel .sign-in').innerText()).includes('passkey'), 'an account without a passkey isn\'t asked to confirm with one');
    await picture(a.page, '3b-confirm');
    await a.page.locator('.account-panel .sign-in .sign-go').click();
    await a.page.locator('.account-panel .sign-code').fill(await mailedCode(mails++));
    await a.page.locator('.account-panel .sign-go', { hasText: 'Skapa passkey' }).waitFor();
    await picture(a.page, '3c-make');
    await a.page.locator('.account-panel .sign-go', { hasText: 'Skapa passkey' }).click();
    await a.page.locator('.account-method', { hasText: 'Passkey' }).waitFor();
    await picture(a.page, '4-passkey');
    const keys = await a.keys();
    check(keys.length === 1, 'a passkey is saved');

    // another device that has the passkey, synced
    const b = await device({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, keys);
    await b.page.locator('.join .sign-link').click();
    await picture(b.page, '5-phone-sign-in');
    await b.page.locator('.sign-other', { hasText: 'passkey' }).click();
    await inGame(b);
    const onB = await who(b);
    check(onB.pid === acc.pid && onB.name === NAME, `another device by passkey: the same player "${onB.name}" ${onB.pid}`);
    await a.page.locator('.join.over').waitFor({ timeout: 20000 });
    check(true, 'and the first one is told it plays in another window');

    // a third, as a guest first, by mail in the menu
    const c = await device({ viewport: { width: 1100, height: 760 } });
    await c.page.locator('.join input').fill('Nagon annan');
    await c.page.locator('.join button[type=submit]').click();
    await inGame(c);
    await openAccount(c);
    await byMail(c, '.account-panel');
    await c.page.locator('.account-method').first().waitFor();
    await c.page.waitForFunction((pid) => (window as unknown as { __elmhood: { who(): { me: { pid: string } } } }).__elmhood.who().me.pid === pid, acc.pid, { timeout: 20000 });
    check((await who(c)).name === NAME, 'a guest on a third device signs in by mail and plays on as the account');

    // a phone's panel, and what it looks like while deleting
    await b.page.locator('.join.over button').click();
    await b.page.waitForTimeout(1500);
    await openAccount(b);
    await b.page.locator('.account-data button').click();
    await picture(b.page, '6-phone-account');

    // out, and back as nobody
    await c.page.locator('.join.over').waitFor({ timeout: 20000 });
    await c.page.reload({ waitUntil: 'domcontentloaded' });
    await inGame(c);
    check((await who(c)).pid === acc.pid && !(await c.page.locator('.title').count()), 'a reload goes straight into town, past the title screen');

    // not let in: the title screen says why, and has no field for another name
    for (const [status, says] of [[403, 'Du är avstängd'], [503, 'Det gick inte att nå spelet']] as const) {
        await c.page.route('**/api/join', (r) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error: 'Du är avstängd' }) }));
        await c.page.reload({ waitUntil: 'domcontentloaded' });
        await c.page.locator('.title .error', { hasText: says }).waitFor({ timeout: 30000 });
        check(!(await c.page.locator('.join input').count()), `not let in (${status}): the title screen says "${says}"`);
        if (status === 403) await picture(c.page, '6b-refused');
        await c.page.unroute('**/api/join');
    }
    await c.page.locator('.join button[type=submit]').click();
    await inGame(c);

    // another name, in the account panel only
    const NEW = `${NAME} Ny`;
    await openAccount(c);
    await c.page.locator('.account-method button', { hasText: 'Ändra' }).click();
    await c.page.locator('.account-name input').fill(NEW);
    await picture(c.page, '7-name');
    await c.page.locator('.account-name .sign-go').click();
    await c.page.locator('.account-note', { hasText: NEW }).waitFor();
    check((await who(c)).name === NEW && (await c.page.locator('.you-name').innerText()) === NEW, `another name in the account panel: "${NEW}"`);
    const kept = await c.page.evaluate(async () => (await (await fetch('/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"name":"Nagon helt annan"}' })).json()) as { name: string });
    check(kept.name === NEW, 'and walking in with another doesn\'t change it');

    // out of it, it is the title screen again
    await c.page.locator('.account-panel .menu-row', { hasText: 'Logga ut' }).click();
    await c.page.locator('.title .sign-link').waitFor({ timeout: 60000 });
    check((await c.page.locator('.join input').inputValue()) === '', 'signed out: the title screen, for anybody');
    await picture(c.page, '8-out');

    // (the third took over from it)
    await b.page.locator('.join.over button').click();
    await b.page.locator('.account-delete .sign-go').click();
    await b.page.locator('.join .sign-link').waitFor({ timeout: 60000 });
    const gone = await b.page.evaluate(async () => (await (await fetch('/api/account')).json()) as { kind: string });
    check(gone.kind === 'none', 'the account is deleted: nobody is signed in');
    const c2 = await a.page.evaluate(async () => (await (await fetch('/api/account')).json()) as { kind: string });
    check(c2.kind === 'none', 'on the other devices too');
    for (const [n, d] of [['first', a], ['phone', b], ['third', c]] as const) check(d.errors.length === 0, `no errors on the ${n} device${d.errors.length ? `: ${d.errors.join('; ')}` : ''}`);
} catch (e) {
    check(false, (e as Error).message);
    for (const [i, b] of browsers.entries()) for (const p of b.contexts().flatMap((c) => c.pages())) await picture(p, `failed-${i}`);
} finally {
    for (const b of browsers) await b.close();
}
process.exit(failed ? 1 : 0);
