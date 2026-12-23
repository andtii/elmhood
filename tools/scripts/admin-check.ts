// The admin page (/admin/, docs/design/admin.md) in real browsers: who gets in, then a player is put
// out of the game, let in again and given another name, a note comes down, and the server says how it is; an admin, and only
// an admin, opens the photo page (/foto/) with no key.
//
//   JOIN_KEY=dev pnpm server                          (in one terminal)
//   JOIN_KEY=dev pnpm dev 2>&1 | tee /tmp/dev.log     (in another)
//   node tools/scripts/admin-check.ts --mail /tmp/dev.log [--out <dir>]
//
// As account-check.ts: mailed codes from the dev server's output, passkeys from Chrome's virtual
// authenticator. It makes its own account an admin in the dev server's file of players.
import { readFileSync, writeFileSync } from 'node:fs';
import { NOTE_BOARDS } from '../../packages/protocol/src/notes.ts';
import { GAME, OUT, PLAYERS, URL_, byMail, check, device, inGame, mailedCode, noErrors, openAccount, picture, run, type Device } from './signInDevice.ts';

const N = String(Date.now()).slice(-4), EMAIL = `eva${Date.now()}@example.se`, NAME = `Eva ${N}`, OTHER = `Bosse ${N}`, NOTE = `En dum lapp ${N}`;

/** Into the game under `name`, past the figure creator. */
async function walkIn(d: Device, name: string) {
    const { page } = d;
    await page.goto(GAME, { waitUntil: 'domcontentloaded' });
    await page.locator('.join input').fill(name);
    await page.locator('.join button[type=submit]').click();
    await inGame(d);
}
interface Rows { players: { name: string; role?: string }[]; sessions: { created?: number }[] }
/** The dev server's players (apps/client/vite.config.ts), read again while it is half written. */
async function players(): Promise<Rows> {
    for (let i = 0; ; i++) {
        try { return JSON.parse(readFileSync(PLAYERS, 'utf8')); } catch (e) { if (i > 20) throw e; }
        await new Promise((ok) => setTimeout(ok, 50));
    }
}
const nameOf = (page: Device['page']) => page.evaluate(async () => ((await (await fetch('/api/account')).json()) as { name: string }).name);

await run(async () => {
    // an account with a passkey, and somebody else in town
    const eva = await device({ viewport: { width: 1100, height: 760 } }), bosse = await device({ viewport: { width: 1100, height: 760 } });
    await walkIn(eva, NAME);
    await openAccount(eva);
    await byMail(eva, EMAIL);
    await eva.page.locator('.account-offer').waitFor();
    await walkIn(bosse, OTHER);
    await bosse.page.evaluate(async ([text, board]) => {
        await fetch('/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ board, token: 'admin-check-token-1', text, author: 'Bosse' }) });
    }, [NOTE, NOTE_BOARDS[0]!]);

    // the page
    const page = eva.page;
    /** a page by its address, as its link in the menu has it (apps/client/src/admin/pages.ts) */
    const open = async (hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(300); };
    const button = (text: string) => page.locator('.ad-gate button', { hasText: text });
    await page.goto(`${URL_}/admin/`);
    await button('Logga in med passkey').waitFor();
    check(!(await page.locator('.ad-side').isVisible()), `a player is kept out: "${(await page.locator('.ad-gate p').first().innerText())}"`);
    await button('Logga in med passkey').click();
    await page.locator('.ad-gate .ad-error').waitFor({ timeout: 90000 });
    await picture(page, '1-no-passkey');
    check(await page.getByText('Visades en QR-kod?').isVisible(), 'without a passkey, signing in says what that was');
    // signed in a while ago: a mailed code first
    const edit = async (fn: (rows: Rows) => void) => {
        const rows = await players();
        fn(rows);
        writeFileSync(PLAYERS, JSON.stringify(rows));
    };
    await edit((r) => { for (const s of r.sessions) s.created = (s.created ?? 0) - 3600; });
    await button('Skapa en').click();
    await button('Skapa passkey').click();
    await button('Skicka en kod').click();
    await page.locator('.ad-gate input[name=code]').fill(await mailedCode(EMAIL));
    await button('Skapa passkey').waitFor();
    await picture(page, '1b-setup');
    await button('Skapa passkey').click();
    await page.locator('.ad-gate .ad-note').waitFor();
    check(true, 'a mailed code, and the passkey is made there');
    await button('Logga in med passkey').click();
    await page.getByText('varken moderator eller admin').waitFor();
    check(!(await page.locator('.ad-side').isVisible()), 'a player with a passkey is kept out too');

    await edit((r) => { r.players.find((p) => p.name === NAME)!.role = 'admin'; });
    await page.reload();
    await page.locator('.ad-side').waitFor();

    // an admin with a new phone: signed in there by a mailed code, it says where the passkey is; and from here another device can have one
    const phone = await device({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await phone.page.goto(`${URL_}/admin/`);
    await phone.page.locator('.ad-gate button', { hasText: 'Skapa en' }).click();
    await phone.page.locator('.ad-gate input[type=email]').fill(EMAIL);
    await phone.page.locator('.ad-gate input[name=age]').check();
    await phone.page.locator('.ad-gate button', { hasText: 'Skicka en kod' }).click();
    await phone.page.locator('.ad-gate input[name=code]').fill(await mailedCode(EMAIL));
    await phone.page.getByText('Din passkey finns på en annan enhet').waitFor();
    await picture(phone.page, '1c-new-phone');
    check(!(await phone.page.locator('.ad-gate button', { hasText: 'Skapa passkey' }).count()), 'an admin on a new phone reads where the passkey is, and is offered none by mail');
    await phone.page.context().browser()!.close();
    await page.locator('.ad-side button', { hasText: 'Lägg till en annan enhet' }).click();
    await page.locator('[role=dialog]', { hasText: 'Bluetooth' }).waitFor();
    await picture(page, '1d-other-device');
    await page.locator('[role=dialog] button', { hasText: 'Avbryt' }).click();

    await page.locator('.ad-side .ad-it', { hasText: 'Spelare' }).click();
    await page.locator('.ad-sub a', { hasText: 'I stan nu' }).click();
    const item = page.locator('.ad-table tbody tr', { hasText: OTHER }), panel = page.locator('.ad-panel');
    await item.waitFor({ timeout: 20000 });
    await picture(page, '2-online');
    check(true, 'with it the page opens, and the menu leads to who is in town');

    // put out
    await item.locator('button', { hasText: 'Hantera' }).click();
    await panel.locator('input[name=why]').fill('Elak i chatten');
    await picture(page, '3-ban');
    await panel.locator('button[type=submit]').click();
    await page.locator('.ad-note').waitFor();
    const said = await page.locator('.ad-note').innerText();
    check(!said.includes('svarade inte'), `put out: "${said}"`);
    await bosse.page.getByText('Elak i chatten').first().waitFor({ timeout: 30000 });
    await picture(bosse.page, '4-put-out');
    check(true, `the player is out, and reads why`);
    await open('#avstangda');
    await item.waitFor();
    await picture(page, '5-banned');
    await item.locator('button', { hasText: 'Släpp in' }).click();
    await page.locator('.ad-note').waitFor();
    await walkIn(bosse, OTHER);
    check(true, 'let in again, the player walks in');

    // another name
    await open('#spelare');
    await item.waitFor({ timeout: 30000 });
    await item.locator('button', { hasText: 'Hantera' }).click();
    await panel.locator('button', { hasText: 'Ta bort namnet' }).click();
    await panel.locator('.ad-form button.red').click();
    await bosse.page.getByText('Namnlös').first().waitFor({ timeout: 30000 });
    await picture(bosse.page, '6-renamed');
    check((await nameOf(bosse.page)).startsWith('Namnlös'), `another name: ${await nameOf(bosse.page)}, and the player is told`);

    // the log, the notes, and a phone
    await open('#logg');
    await page.locator('.ad-log li').first().waitFor();
    check((await page.locator('.ad-log li').allInnerTexts()).slice(0, 3).some((t) => t.includes('släppte in')), 'the log has what was done');
    await picture(page, '7-log');
    await open('#lappar');
    const note = page.locator('.ad-lapp', { hasText: NOTE });
    await note.locator('button').click();
    await note.locator('button.red').click();
    await note.waitFor({ state: 'detached' });
    check(true, 'a note comes down');

    // how the server is doing
    await open('#servern');
    await page.locator('.ad-cards .ad-num').first().waitFor({ timeout: 20000 });
    // (the player just given another name may be between two connections: the next reading has them)
    await page.locator('.ad-card', { hasText: 'Cyklar ute' }).locator('div', { hasText: /^Spelare\s*[1-9]/ }).waitFor({ timeout: 25000 }).catch(() => undefined);
    const state = await page.locator('.ad-state h2').innerText(), town = await page.locator('.ad-card', { hasText: 'Cyklar ute' }).innerText();
    check(/mår bra|ansträngd/.test(state) && /Spelare\s+[1-9]/.test(town), `Servern: "${state}", ${town.replace(/\s+/g, ' ')}`);
    await picture(page, '7b-server');
    await page.setViewportSize({ width: 390, height: 844 });
    await picture(page, '7c-server-phone');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'and on a phone without scrolling sideways');
    await open('#spelare');
    await page.locator('.ad-table tbody tr').first().waitFor();
    await page.locator('.ad-table button', { hasText: 'Hantera' }).first().click();
    await picture(page, '8-phone');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a phone shows it without scrolling sideways');

    // a load test round the other player, with the passkey once more; he sees them; stopped, they are gone
    await page.setViewportSize({ width: 1100, height: 760 });
    await edit((r) => { for (const x of r.sessions) x.created = (x.created ?? 0) - 20 * 60; });
    await open('#belastningstest');
    const load = page.locator('.ad-load');
    await load.locator('input[name=players]').fill('500');
    check(await load.locator('button[type=submit]').isDisabled() && await load.getByText('Välj mellan 1 och 100 spelare').isVisible(), 'a load test of 500 can not be started');
    await load.locator('input[name=players]').fill('12');
    await load.locator('input[name=name]').fill('Tolv hos en spelare');
    await load.locator('select[name=pace]').selectOption('0');
    await load.locator('select[name=at]').selectOption('player');
    await load.locator('select[name=pid]').selectOption({ index: 1 });
    await picture(page, '8b-load');
    await load.locator('button', { hasText: 'Spara' }).click();
    await page.locator('.ad-saved li', { hasText: 'Tolv hos en spelare' }).waitFor();
    await load.locator('button[type=submit]').click();
    await page.locator('.ad-again button.main').click();
    await page.getByText('12 av 12 är inne').waitFor({ timeout: 40000 });
    type Probe = { __elmhood: { who(): { others: { name: string }[] } } };
    const tests = () => bosse.page.evaluate(() => (window as unknown as Probe).__elmhood.who().others.filter((p) => p.name.startsWith('Test ')).length);
    const seen = await tests();
    check(seen === 12, `a load test round a player, who sees ${seen} of 12`);
    await page.waitForTimeout(12000);
    await picture(page, '8c-load-on');
    if (OUT) {
        await bosse.page.evaluate(() => (window as unknown as { __elmhood: { draw(on: boolean): void } }).__elmhood.draw(true));
        await bosse.page.getByRole('button', { name: 'Okej' }).click();
        await bosse.page.waitForTimeout(3000);
        await picture(bosse.page, '8d-crowd');
        await bosse.page.evaluate(() => (window as unknown as { __elmhood: { draw(on: boolean): void } }).__elmhood.draw(false));
    }
    check(!(await bosse.page.locator('.hud').innerText()).includes('Chatta med Test'), 'and is not offered to chat with them');
    await page.locator('.ad-state button.red').click();
    await page.getByText('Stoppat på admin-sidan.').waitFor({ timeout: 40000 });
    await bosse.page.waitForFunction(() => !(window as unknown as Probe).__elmhood.who().others.some((p) => p.name.startsWith('Test ')), undefined, { timeout: 10000 });
    check(!(await page.getByText('var kvar på servern').isVisible()), 'stopped from the page: nobody is left');
    await page.setViewportSize({ width: 390, height: 844 });
    await picture(page, '8e-load-phone');
    await page.locator('.ad-curves summary').click();
    await page.locator('.ad-curves .ad-num').first().waitFor();
    await page.locator('.ad-curves').scrollIntoViewIfNeeded();
    await picture(page, '8f-load-curves');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the load test on a phone without scrolling sideways');
    // a second, smaller one, and the two side by side
    await page.setViewportSize({ width: 1100, height: 760 });
    await load.locator('input[name=name]').fill('Fem på torget');
    await load.locator('input[name=players]').fill('5');
    await load.locator('select[name=at]').selectOption('torget');
    await load.locator('button[type=submit]').click();
    await page.getByText('5 av 5 är inne').waitFor({ timeout: 40000 });
    await page.waitForTimeout(12000);
    await page.locator('.ad-state button.red').click();
    const runs = page.locator('.ad-saved input[type=checkbox]');
    await page.getByText('Fem på torget är klart').waitFor({ timeout: 40000 });
    for (const i of [0, 1]) await runs.nth(i).check();
    await page.locator('button', { hasText: 'Jämför' }).click();
    await page.locator('.ad-beside').scrollIntoViewIfNeeded();
    await picture(page, '8g-two');
    const two = await page.locator('.ad-beside tr', { hasText: 'Testspelare' }).first().innerText();
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('.ad-beside button', { hasText: 'Kopiera rapport' }).click();
    const report = await page.evaluate(() => navigator.clipboard.readText());
    check(report.includes('Tolv hos en spelare,') && report.includes('Fem på torget,') && /\n\s*tid\s+inne/.test(report), 'both copied as a report');
    check(/12\s+5/.test(two), `two tests side by side: ${two.replace(/\s+/g, ' ')}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.ad-beside').scrollIntoViewIfNeeded();
    await picture(page, '8h-two-phone');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'also on a phone');
    await open('#logg');
    await page.locator('.ad-log li').first().waitFor();
    check((await page.locator('.ad-log li').first().innerText()).includes('stoppade belastningstestet'), 'and the log says who stopped it');

    // photo jobs: an admin's way in, from this page and from the game's menu, with no key
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('.ad-side a', { hasText: 'Fotojobb' }).click();
    await page.locator('.foto-top').waitFor({ timeout: 30000 });
    const jobs = await page.evaluate(async () => (await fetch('/api/photos/jobs')).status);
    await page.waitForTimeout(2000);
    await picture(page, '9-foto');
    check(jobs === 200 && !(await page.locator('.foto-locked').isVisible()), `an admin opens the photo page from the admin page, no key asked (its API: ${jobs})`);
    // twelve hours on: the photo page asks for the passkey itself
    await edit((r) => { for (const x of r.sessions) x.created = (x.created ?? 0) - 13 * 3600; });
    await page.reload();
    await page.locator('.foto-locked button', { hasText: 'Logga in med passkey' }).click({ timeout: 30000 });
    await page.locator('.foto-locked').waitFor({ state: 'detached', timeout: 30000 });
    await picture(page, '9b-foto-signed-in');
    check(true, 'after twelve hours the photo page asks for the passkey, and is open again with it');
    await page.goto(GAME, { waitUntil: 'domcontentloaded' });
    await inGame(eva);
    await page.locator('.dock-menu').click();
    const foto = page.locator('.hud-menu .menu-row', { hasText: 'Fotografera här' });
    check(await foto.waitFor({ timeout: 15000 }).then(() => true, () => false), "the game's menu has Fotografera här for an admin");
    await page.goto(`${URL_}/admin/`);
    // (its requests write the players back: done before the change below)
    await page.locator('.ad-side').waitFor();
    await page.waitForLoadState('networkidle');

    // a moderator has no log and no staff, and no photos
    const again = await players();
    again.players.find((p) => p.name === NAME)!.role = 'moderator';
    writeFileSync(PLAYERS, JSON.stringify(again));
    await page.reload();
    await page.locator('.ad-side').waitFor();
    check(!(await page.locator('.ad-side').innerText()).includes('Team'), 'a moderator has neither staff nor log');
    check(!(await page.locator('.ad-side a', { hasText: 'Fotojobb' }).isVisible()), 'nor the way to the photo page');
    await page.goto(`${URL_}/foto/`);
    await page.locator('.foto-locked').waitFor({ timeout: 30000 });
    check((await page.locator('.foto-locked').innerText()).includes('inte admin'), 'and is kept out of it');
    noErrors([['staff', eva], ['player', bosse]]);
});
