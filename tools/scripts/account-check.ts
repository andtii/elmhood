// Signing in, in real browsers: somebody new goes from the title screen to town with an account of
// their own (by a mailed code, on a phone; and back from Google); a guest makes an account with a mailed code, saves a passkey, and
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

async function mailedCode(after: number, to = EMAIL): Promise<string> {
    for (let i = 0; i < 100; i++) {
        const all = [...readFileSync(MAIL, 'utf8').matchAll(new RegExp(`\\[mail\\] ${to.replaceAll('.', '\\.')}: (\\d{6})`, 'g'))];
        if (all.length > after) return all.at(-1)![1]!;
        await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error(`no mail to ${to} in ${MAIL}`);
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
    await d.page.waitForFunction(() => (window as unknown as { __elmhood?: { state?(): { id: number } } }).__elmhood?.state?.().id! >= 0, undefined, { timeout: 60000 });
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

/** Somebody new, from a fresh browser: title screen, code, name, town. */
async function someoneNew() {
    const d = await device({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = d.page;
    const to = `ny${Date.now()}@example.se`, name = `Nya ${String(Date.now()).slice(-4)}`;
    const handed: string[] = [];
    p.on('request', (r) => { if (r.url().endsWith('/api/account/code')) handed.push((JSON.parse(r.postData()!) as { code: string }).code); });
    const says = (text: string) => p.locator('.sign-in', { hasText: text }).waitFor({ timeout: 20000 });
    await p.locator('.join input').fill(name);
    await p.locator('.join .sign-link').click();
    await picture(p, 'n1-sign-in');
    await p.locator('input[type=email]').fill(to);
    await p.locator('.sign-age input').check();
    await p.locator('.sign-go').click();
    await says('Vi har skickat en kod');
    await picture(p, 'n2-code');
    const first = await mailedCode(0, to);
    await p.locator('.sign-in .sign-link').click();
    await p.locator('.sign-go').click();
    await says('den senaste');
    const second = await mailedCode(1, to);
    if (first !== second) {
        await p.locator('.sign-code').fill(first);
        await says('det senaste mailet');
        await picture(p, 'n3-older');
        // the same code isn't handed in again
        await p.locator('.sign-go').click();
        await p.waitForTimeout(500);
        check(handed.length === 1, `an older code says which one to write, and Fortsätt doesn't hand it in again (${handed.length} time)`);
    }
    // filled in by the phone, twice, and Fortsätt pressed as well
    handed.length = 0;
    await p.evaluate((code) => {
        const el = document.querySelector<HTMLInputElement>('.sign-code')!;
        for (let i = 0; i < 2; i++) { el.value = code; el.dispatchEvent(new Event('input', { bubbles: true })); }
        document.querySelector<HTMLButtonElement>('.sign-in .sign-go')!.click();
    }, second);
    await p.locator('.sign-name').waitFor({ timeout: 20000 });
    check(handed.length === 1, `typed twice and Fortsätt: handed in ${handed.length} time`);
    check((await p.locator('.sign-name').inputValue()) === name, 'the name from the ticket is there already');
    await picture(p, 'n4-name');
    await p.locator('.sign-name').fill('Admin');
    await p.locator('.sign-go').click();
    await p.locator('.sign-error').waitFor();
    await picture(p, 'n5-name-refused');
    await p.locator('.sign-name').fill(name);
    await p.locator('.sign-go').click();
    await inGame(d);
    const me = await who(d);
    check(me.kind === 'account' && me.name === name && me.methods.length === 1, `somebody new, from the title screen to town: ${me.kind} "${me.name}" ${me.pid}`);
    await p.waitForTimeout(1500);
    await picture(p, 'n6-town');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await inGame(d);
    check((await who(d)).pid === me.pid, 'and after a reload straight into town again');

    // back from Google (which isn't asked: the server's word that this is somebody new is put in its file)
    const g = await device({ viewport: { width: 1100, height: 760 } }), sec = Math.floor(Date.now() / 1000), sub = `g${Date.now()}`;
    const rows = JSON.parse(readFileSync(PLAYERS, 'utf8')) as { flows: object[] };
    rows.flows.push({ id: `flow-${sub}`, kind: 'new', subject: '', created: sec, expires: sec + 600, tries: 0, ended: false, data: JSON.stringify({ cred: { id: `google:${sub}`, playerId: '', type: 'google', label: 'Google', publicKey: '', counter: 0, transports: [], created: sec, lastUsed: sec } }) });
    writeFileSync(PLAYERS, JSON.stringify(rows));
    await g.page.context().addCookies([{ name: 'eh_n', value: `flow-${sub}`, domain: 'localhost', path: '/api/account', httpOnly: true, sameSite: 'Lax' }]);
    await g.page.evaluate((n) => sessionStorage.setItem('elmhood:ticket-name', n), `G ${name}`);
    await g.page.goto(`${URL_}/?probe=1&deer=calm&traffic=off&konto=namn`, { waitUntil: 'domcontentloaded' });
    await g.page.locator('.sign-name').waitFor({ timeout: 30000 });
    await picture(g.page, 'n7-google');
    check((await g.page.locator('.sign-name').inputValue()) === `G ${name}`, 'back from Google, new here: asked for a name, the ticket\'s filled in');
    await g.page.locator('.sign-name').fill(`Go ${name}`);
    await g.page.locator('.ti-tag', { hasText: `Go ${name}` }).waitFor({ timeout: 5000 });
    await g.page.locator('.sign-go').click();
    await inGame(g);
    const gw = await who(g);
    check(gw.kind === 'account' && gw.name === `Go ${name}` && gw.methods[0]?.type === 'google', `and is in town with an account: "${gw.name}"`);
    for (const [n, x] of [['new', d], ['Google', g]] as const) check(x.errors.length === 0, `no errors for the ${n} one${x.errors.length ? `: ${x.errors.join('; ')}` : ''}`);
    for (const x of [d, g]) await x.page.context().browser()!.close();
}

try {
    await someoneNew();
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
