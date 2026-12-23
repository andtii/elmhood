import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cookieValue, handleJoin, SESSION_COOKIE, type JoinReply } from './accounts.ts';
import { base64url, fromBase64url, verifyJoinToken, type JoinClaims } from './jointoken.ts';
import { cleanEmail, CODE_TRIES, FRESH_SECONDS, handleAccount, MAILS, memoryAccountStore, NAME_TRIES, newCode, type SignInConfig } from './signin.ts';
import { memoryScoreStore } from './scores.ts';
import type { AccountError, AccountInfo, CodeSent, SignInNew, SignInReply } from './signinTypes.ts';
import { addressKey } from './accounts.ts';

const KEY = 'test-key-0123456789abcdef0123456789';
const NOW = 1_800_000_000_000;
const ORIGIN = 'https://elmhood.com';

/** A town with a mailbox, and browsers that keep their cookies. */
function town(more: Partial<SignInConfig> = {}) {
    const store = memoryAccountStore();
    const mails: { to: string; code: string }[] = [];
    const cfg: SignInConfig = { key: KEY, sendCode: async (to, code) => { mails.push({ to, code }); }, ...more };
    const t = {
        store, mails, cfg, now: NOW,
        /** an account, not a guest, with this name */
        account: (name: string) => store.rows.players.find((p) => p.kind === 'account' && p.name === name),
        browser() {
            const jar = new Map<string, string>();
            const keep = (r: Response) => {
                for (const c of r.headers.getSetCookie()) {
                    const [pair] = c.split(';'), i = pair!.indexOf('=');
                    if (/Max-Age=0/.test(c)) jar.delete(pair!.slice(0, i)); else jar.set(pair!.slice(0, i), pair!.slice(i + 1));
                }
                return r;
            };
            const headers = () => ({ origin: ORIGIN, 'content-type': 'application/json', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
            const b = {
                jar,
                join: async (name?: string) => keep(await handleJoin(new Request(`${ORIGIN}/api/join`, { method: 'POST', headers: headers(), body: JSON.stringify({ name }) }), store, { key: KEY }, 'ip', t.now)),
                post: async (path: string, body: object = {}) => keep(await handleAccount(new Request(`${ORIGIN}/api/account${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }), store, cfg, 'ip', t.now)),
                get: async (path = '') => keep(await handleAccount(new Request(`${ORIGIN}/api/account${path}`, { headers: headers() }), store, cfg, 'ip', t.now)),
                info: async () => (await (await b.get()).json()) as AccountInfo,
                /** the whole way in by mail */
                mail: async (email: string) => {
                    const r = await b.post('/email', { email, age13: true });
                    assert.equal(r.status, 200, await r.clone().text());
                    const { flow } = (await r.json()) as { flow: string };
                    return b.post('/code', { flow, code: mails.at(-1)!.code });
                },
            };
            return b;
        },
    };
    return t;
}
const errorOf = async (r: Response) => (await r.json()) as AccountError;

test('addresses and codes', () => {
    assert.equal(cleanEmail('  Asa@Example.SE '), 'asa@example.se');
    for (const bad of ['', 'asa', 'asa@', '@x.se', 'a@b', 'a b@c.se', 'a@b.se,c@d.se', 'a@b.se\nbcc:x@y.se', '"Å" <a@b.se>', `${'a'.repeat(65)}@b.se`, 7, null]) assert.equal(cleanEmail(bad), null, String(bad));
    for (let i = 0; i < 200; i++) assert.match(newCode(), /^\d{6}$/);
});

test('a guest with a mailed code becomes an account: same pid, a new session, its name its own', async () => {
    const t = town(), a = t.browser();
    const guest = (await (await a.join('Åsa')).json()) as JoinReply;
    const before = a.jar.get(SESSION_COOKIE);
    const r = await a.mail(' Asa@Example.se');
    assert.equal(r.status, 201);
    const j = (await r.json()) as SignInReply;
    assert.equal(j.created, true);
    assert.equal(j.pid, guest.pid);
    assert.equal(((await verifyJoinToken(j.token, [KEY], NOW / 1000)) as JoinClaims).kind, 'account');
    assert.equal(t.mails[0]!.to, 'asa@example.se');
    // the cookie from before doesn't work any more
    assert.notEqual(a.jar.get(SESSION_COOKIE), before);
    assert.equal(t.store.rows.sessions.length, 1);
    assert.deepEqual((await a.info()).methods.map((m) => [m.type, m.label]), [['email', 'asa@example.se']]);
    // the store has neither the code nor the cookie
    assert.ok(!JSON.stringify(t.store.rows).includes(`"${t.mails[0]!.code}"`));
    assert.ok(!JSON.stringify(t.store.rows).includes(a.jar.get(SESSION_COOKIE)!));
    // no guest gets the name, not even one who had it before
    const b = t.browser();
    assert.equal((await b.join('asa')).status, 409);
    assert.equal((await (await a.join()).json() as JoinReply).kind, 'account');
});

test('a guest who has an account\'s name since before is asked for another', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Bo');
    await b.join('Bo');
    await a.mail('bo@example.se');
    assert.equal((await b.join()).status, 409);
    assert.equal((await b.join('Bosse')).status, 200);
});

test('another device: the same code by mail is the same account, and the guest there is gone', async () => {
    const t = town(), a = t.browser(), b = t.browser(), c = t.browser();
    await a.join('Åsa');
    const first = (await (await a.mail('asa@example.se')).json()) as SignInReply;
    await b.join('Gäst i farten');
    const r = await b.mail('asa@example.se');
    assert.equal(r.status, 200);
    const again = (await r.json()) as SignInReply;
    assert.deepEqual([again.pid, again.name, again.created], [first.pid, 'Åsa', false]);
    assert.equal(t.store.rows.players.length, 1);
    // straight from the join form, with no guest at all
    assert.equal(((await (await c.mail('asa@example.se')).json()) as SignInReply).pid, first.pid);
    // all three are still signed in
    assert.equal((await a.join()).status, 200);
    assert.equal((await b.join()).status, 200);
});

test('a name another account has gets a number', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Anna');
    await b.join('Anna');
    await a.mail('a@example.se');
    const r = (await (await b.mail('b@example.se')).json()) as SignInReply;
    assert.equal(r.name, 'Anna 2');
    assert.ok(t.account('Anna') && t.account('Anna 2'));
});

test('somebody new, with no guest here: the right code, a name, and they have an account', async () => {
    const t = town(), a = t.browser();
    const asked = (await (await a.post('/email', { email: 'ny@example.se', age13: true })).json()) as CodeSent;
    assert.equal(asked.several, false);
    const code = t.mails[0]!.code;
    const right = async () => (await (await a.post('/code', { flow: asked.flow, code })).json()) as SignInNew;
    // nothing is made until the name is picked, and the code stays good until then (an answer got lost)
    await right();
    const { pick } = await right();
    assert.ok(pick);
    assert.equal(t.store.rows.players.length, 0);
    assert.equal(a.jar.size, 0);
    // the name follows the rules, and a name that won't do is no reason to start over
    assert.equal((await a.post('/new', { flow: pick, name: 'x' })).status, 400);
    assert.equal((await a.post('/new', { flow: pick, name: 'Admin' })).status, 400);
    const r = await a.post('/new', { flow: pick, name: ' Nya  Nils ', look: 'nonsense' });
    assert.equal(r.status, 201, await r.clone().text());
    const j = (await r.json()) as SignInReply;
    assert.deepEqual([j.name, j.kind, j.created, j.look], ['Nya Nils', 'account', true, '']);
    const me = await a.info();
    assert.deepEqual([me.kind, me.name, me.methods.map((m) => m.label)], ['account', 'Nya Nils', ['ny@example.se']]);
    assert.deepEqual([t.store.rows.players.length, t.store.rows.sessions.length, t.store.rows.credentials.length], [1, 1, 1]);
    assert.equal(((await (await a.join()).json()) as JoinReply).pid, j.pid);
    // signed in just now, by mail: they may go on and make a passkey
    assert.equal((await a.post('/passkey/new')).status, 200);
    // neither the code nor the name's flow works again, and it says why
    const b = t.browser();
    const used = await b.post('/code', { flow: asked.flow, code });
    assert.equal(used.status, 400);
    assert.match((await errorOf(used)).error, /redan använd/);
    assert.equal((await errorOf(await b.post('/new', { flow: pick, name: 'Någon' }))).code, 'again');
    // the same address another day, in another browser: the same player, and no name is asked for
    assert.equal(((await (await b.mail('ny@example.se')).json()) as SignInReply).pid, j.pid);
});

test('a new account\'s name: taken, blocked, and not for ever', async () => {
    const t = town({ blocklist: { inside: ['fulord'], words: [] } }), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await a.mail('asa@example.se');
    const { pick } = (await (await b.mail('ny@example.se')).json()) as SignInNew;
    const taken = await b.post('/new', { flow: pick, name: 'asa' });
    assert.equal(taken.status, 409);
    assert.equal(t.store.rows.players.length, 1);
    assert.equal((await b.post('/new', { flow: pick, name: 'Fulordet' })).status, 400);
    for (let i = 1; i < NAME_TRIES; i++) await b.post('/new', { flow: pick, name: 'asa' });
    assert.equal((await errorOf(await b.post('/new', { flow: pick, name: 'Nils' }))).code, 'again');
    // the code was right and let nobody in, so it still does; ten minutes later it doesn't
    const again = (await (await b.post('/code', { flow: t.store.rows.flows.find((f) => f.kind === 'mail' && f.subject === 'ny@example.se')!.id, code: t.mails.at(-1)!.code })).json()) as SignInNew;
    t.now += 601_000;
    assert.equal((await errorOf(await b.post('/new', { flow: again.pick, name: 'Nils' }))).code, 'again');
    for (const bad of [{}, { name: 'Nils' }, { flow: 7, name: 'Nils' }, { flow: 'x', name: 'Nils' }]) assert.equal((await b.post('/new', bad)).status, 400);
    assert.equal(t.store.rows.players.length, 1);
});

test('a new account has the limits and bars of a new guest', async () => {
    const full = town({ allowNew: async () => false });
    const pick = async (t: ReturnType<typeof town>, b: ReturnType<typeof t.browser>, email: string) => ((await (await b.mail(email)).json()) as SignInNew).pick;
    let b = full.browser();
    assert.equal((await b.post('/new', { flow: await pick(full, b, 'a@example.se'), name: 'Nils' })).status, 429);
    const t = town();
    await t.store.bar(await addressKey(KEY, 'ip'), NOW / 1000 + 100);
    b = t.browser();
    assert.equal((await b.post('/new', { flow: await pick(t, b, 'a@example.se'), name: 'Nils' })).status, 403);
    assert.equal(full.store.rows.players.length + t.store.rows.players.length, 0);
    // the address of an account that was deleted while banned: no new one with it
    const s = town(), c = s.browser();
    await c.join('Elak');
    await c.mail('elak@example.se');
    s.store.rows.players[0]!.bannedUntil = NOW / 1000 + 1000;
    assert.equal((await c.post('/delete')).status, 200);
    assert.equal((await s.browser().mail('elak@example.se')).status, 403);
});

test('walked in as a guest before the name was picked: the guest becomes the account, with the name', async () => {
    const t = town(), a = t.browser();
    const { pick } = (await (await a.mail('ny@example.se')).json()) as SignInNew;
    const guest = (await (await a.join('Gunnar')).json()) as JoinReply;
    const j = (await (await a.post('/new', { flow: pick, name: 'Nils' })).json()) as SignInReply;
    assert.deepEqual([j.pid, j.name, j.kind], [guest.pid, 'Nils', 'account']);
    assert.equal(t.store.rows.players.length, 1);
});

test('nothing says whether an address has an account before the code is right', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await a.mail('asa@example.se');
    t.now += 3_700_000;
    const shape = async (email: string) => {
        const r = await b.post('/email', { email, age13: true });
        const { flow, ...rest } = (await r.json()) as CodeSent;
        const wrong = String((Number(t.mails.at(-1)!.code) + 1) % 1e6).padStart(6, '0');
        const w = await b.post('/code', { flow, code: wrong });
        return [r.status, { ...rest, email: '' }, w.status, await w.json()];
    };
    assert.deepEqual(await shape('asa@example.se'), await shape('ny@example.se'));
});

test('several codes: says so, and that the last one counts', async () => {
    const t = town(), a = t.browser();
    const ask = async () => (await (await a.post('/email', { email: 'ny@example.se', age13: true })).json()) as CodeSent;
    await ask();
    const second = await ask();
    assert.equal(second.several, true);
    if (t.mails[0]!.code !== t.mails[1]!.code) assert.match((await errorOf(await a.post('/code', { flow: second.flow, code: t.mails[0]!.code }))).error, /senaste/);
    assert.ok(((await (await a.post('/code', { flow: second.flow, code: t.mails[1]!.code })).json()) as SignInNew).pick);
    // later on only one has been sent lately
    t.now += 601_000;
    assert.equal((await ask()).several, false);
});

test('codes: wrong, too many tries, used, too late, too young', async () => {
    const t = town(), a = t.browser();
    await a.join('Åsa');
    assert.equal((await a.post('/email', { email: 'asa@example.se' })).status, 400);
    assert.equal(t.mails.length, 0);
    const ask = async () => ((await (await a.post('/email', { email: 'asa@example.se', age13: true })).json()) as { flow: string }).flow;
    const wrong = () => String((Number(t.mails.at(-1)!.code) + 1) % 1e6).padStart(6, '0');
    let flow = await ask();
    for (let i = 0; i < CODE_TRIES; i++) assert.equal((await a.post('/code', { flow, code: wrong() })).status, 400);
    // the right one doesn't help after that
    assert.equal((await a.post('/code', { flow, code: t.mails.at(-1)!.code })).status, 400);
    flow = await ask();
    t.now += 601_000;
    assert.equal((await a.post('/code', { flow, code: t.mails.at(-1)!.code })).status, 400);
    flow = await ask();
    // a code from another mail
    assert.equal((await a.post('/code', { flow, code: t.mails[0]!.code })).status, t.mails[0]!.code === t.mails.at(-1)!.code ? 201 : 400);
    // typed with a space
    const code = t.mails.at(-1)!.code;
    assert.equal((await a.post('/code', { flow, code: `${code.slice(0, 3)} ${code.slice(3)}` })).status, 201);
    assert.equal((await a.post('/code', { flow, code })).status, 400);
    for (const bad of [{}, { flow: 7, code: 7 }, { flow: 'x', code: '123456' }]) assert.equal((await a.post('/code', bad)).status, 400);
});

test('mails are limited per address, per day and per caller', async () => {
    const t = town(), a = t.browser();
    const ask = (email: string) => a.post('/email', { email, age13: true });
    for (let i = 0; i < MAILS.hour; i++) assert.equal((await ask('asa@example.se')).status, 200);
    assert.equal((await ask('ASA@example.se')).status, 429);
    assert.equal((await ask('bo@example.se')).status, 200);
    t.now += 3_700_000;
    assert.equal((await ask('asa@example.se')).status, 200);
    for (let i = t.mails.length; i < MAILS.allDay; i++) assert.equal((await ask(`n${i}@example.se`)).status, 200);
    assert.equal((await ask('one.more@example.se')).status, 503);
    const busy = town({ allow: async () => false });
    assert.equal((await busy.browser().post('/email', { email: 'asa@example.se', age13: true })).status, 429);
    const broken = town({ sendCode: async () => { throw new Error('no'); } });
    assert.equal((await broken.browser().post('/email', { email: 'asa@example.se', age13: true })).status, 503);
});

test('one account doesn\'t take another\'s address; its own again confirms who it is', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await b.join('Bo');
    await a.mail('asa@example.se');
    await b.mail('bo@example.se');
    const r = await b.mail('asa@example.se');
    assert.equal(r.status, 409);
    assert.equal((await errorOf(r)).code, 'taken');
    assert.equal((await b.info()).name, 'Bo');
    // later on, changes need a new code to the account's own address
    t.now += FRESH_SECONDS * 1000;
    assert.equal((await errorOf(await a.post('/delete'))).code, 'reauth');
    assert.equal((await errorOf(await a.post('/email', { email: 'asa2@example.se' }))).code, 'reauth');
    const { flow } = (await (await a.post('/email', { self: true })).json()) as { flow: string };
    assert.equal(t.mails.at(-1)!.to, 'asa@example.se');
    assert.equal((await a.post('/code', { flow, code: t.mails.at(-1)!.code })).status, 200);
    // a second address, then the first one goes
    assert.equal((await a.mail('asa2@example.se')).status, 200);
    assert.equal((await a.post('/remove', { id: 'email:bo@example.se' })).status, 404);
    assert.equal((await a.post('/remove', { id: 'email:asa@example.se' })).status, 200);
    assert.equal((await a.post('/remove', { id: 'email:asa2@example.se' })).status, 400);
    // the address that went is nobody's now
    assert.ok(((await (await t.browser().mail('asa@example.se')).json()) as SignInNew).pick);
});

test('logging out, taking the data out and deleting the account', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await a.mail('asa@example.se');
    const out = await a.get('/export');
    const text = await out.text();
    assert.match(out.headers.get('content-disposition')!, /attachment/);
    assert.ok(text.includes('asa@example.se') && text.includes('Åsa'));
    assert.equal((await b.get('/export')).status, 404);
    const cookie = a.jar.get(SESSION_COOKIE)!;
    await a.post('/logout');
    assert.equal(a.jar.has(SESSION_COOKIE), false);
    assert.equal((await a.info()).kind, 'none');
    a.jar.set(SESSION_COOKIE, cookie);
    assert.equal((await a.info()).kind, 'none');
    await b.mail('asa@example.se');
    assert.equal((await b.post('/delete')).status, 200);
    assert.deepEqual([t.store.rows.players, t.store.rows.sessions, t.store.rows.credentials], [[], [], []]);
    // the name is free again
    assert.equal((await t.browser().join('Åsa')).status, 201);
});

test('the top lists: in what one takes out, and gone with the account', async () => {
    const scores = memoryScoreStore();
    const t = town({ scores }), a = t.browser(), b = t.browser(), sec = NOW / 1000;
    await a.join('Åsa');
    await a.mail('asa@example.se');
    await b.join('Bo');
    const pid = t.account('Åsa')!.pid, bo = t.store.rows.players.find((p) => p.name === 'Bo')!.pid;
    const told = [{ game: 'bowling', pid, name: 'Åsa', guest: false, score: 150, at: sec }, { game: 'bowling', pid: bo, name: 'Bo', guest: true, score: 90, at: sec }];
    scores.hear(told, sec);
    await scores.add('tegelkross', { pid, name: 'Åsa', score: 700, at: sec }, NOW);
    const out = (await (await a.get('/export')).json()) as { topLists: unknown };
    const mine = [{ game: 'bowling', name: 'Åsa', score: 150, at: sec }, { game: 'tegelkross', name: 'Åsa', score: 700, at: sec }];
    assert.deepEqual(out.topLists, { days90: mine, week: mine });
    // a list that can't be reached: nothing is deleted, so it can be tried again
    const forget = scores.forget;
    scores.forget = async () => { throw new Error('storage'); };
    await assert.rejects(a.post('/delete'));
    assert.ok(t.account('Åsa'));
    scores.forget = forget;
    assert.equal((await a.post('/delete')).status, 200);
    // told again by the game server, as it is for two minutes: still gone
    scores.hear(told, sec);
    const left = [{ pid: bo, name: 'Bo', score: 90, at: sec, kind: 'guest' }];
    assert.deepEqual(await scores.all(sec), { bowling: left, 'week:bowling': left });
    // a guest who signs in to an account they had goes off the lists as well
    await b.mail('dag@example.se');
    const c = t.browser();
    await c.join('Eli');
    const eli = t.store.rows.players.find((p) => p.name === 'Eli')!.pid;
    scores.hear([{ game: 'basket', pid: eli, name: 'Eli', guest: true, score: 12, at: sec }], sec);
    await c.mail('dag@example.se');
    assert.equal((await scores.all(sec)).basket, undefined);
});

test('a banned player gets in no other way', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await a.mail('asa@example.se');
    t.account('Åsa')!.bannedUntil = NOW / 1000 + 3600;
    assert.equal((await b.mail('asa@example.se')).status, 403);
});

test('only our own pages, only JSON, only what there is', async () => {
    const t = town();
    const call = (path: string, init: RequestInit) => handleAccount(new Request(`${ORIGIN}/api/account${path}`, init), t.store, t.cfg, 'ip', NOW);
    const type = { 'content-type': 'application/json' };
    assert.equal((await call('/email', { method: 'POST', headers: type, body: '{}' })).status, 403);
    assert.equal((await call('/logout', { method: 'POST', headers: { ...type, origin: 'https://evil.example' }, body: '{}' })).status, 403);
    assert.equal((await call('/email', { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'text/plain' }, body: '{}' })).status, 415);
    for (const body of ['[]', 'null', '{', '7']) assert.equal((await call('/email', { method: 'POST', headers: { ...type, origin: ORIGIN }, body })).status, 400, body);
    assert.equal((await call('/email', { method: 'POST', headers: { ...type, origin: ORIGIN }, body: JSON.stringify({ email: 'x'.repeat(20000) }) })).status, 413);
    assert.equal((await call('/email', { method: 'PUT', headers: { ...type, origin: ORIGIN }, body: '{}' })).status, 405);
    for (const path of ['/nope', '/constructor', '/email', '/delete']) assert.equal((await call(path, {})).status, 404, path);
    // not set up: nothing to sign in with, but the guest's own things work
    const off = town({ sendCode: undefined, members: true });
    // (members only means nothing where nobody can become one)
    assert.deepEqual((await off.browser().info()).can, { email: false, google: false, passkey: false, members: false });
    assert.equal((await town({ members: true }).browser().info()).can.members, true);
    assert.equal((await town().browser().info()).can.members, false);
    assert.equal((await off.browser().post('/email', { email: 'a@b.se', age13: true })).status, 404);
    assert.equal((await off.browser().post('/passkey/ask')).status, 404);
    assert.equal((await off.browser().post('/logout')).status, 200);
});

// --- Google ---

function googleTown(user: { sub?: string; email?: string; email_verified?: boolean; hd?: string; aud?: string; nonce?: string; iss?: string } = {}) {
    let nonce = '';
    const asked: URLSearchParams[] = [];
    const fake = (async (_url: string, init: RequestInit) => {
        asked.push(new URLSearchParams(init.body as string));
        const claims = { iss: 'https://accounts.google.com', aud: 'the-client', sub: 'g1', email: 'Asa@gmail.com', email_verified: true, exp: NOW / 1000 + 3600, nonce, ...user };
        return Response.json({ id_token: `x.${base64url(new TextEncoder().encode(JSON.stringify(claims)))}.x` });
    }) as unknown as typeof fetch;
    const t = town({ google: { clientId: 'the-client', clientSecret: 'shh', fetch: fake } });
    const google = async (b: ReturnType<typeof t.browser>) => {
        const r = await b.post('/google', { age13: true });
        assert.equal(r.status, 200);
        const url = new URL(((await r.json()) as { url: string }).url);
        nonce = url.searchParams.get('nonce')!;
        return url.searchParams;
    };
    /** all the way: where the player ends up */
    const go = async (b: ReturnType<typeof t.browser>) => (await b.get(`/google/callback?code=c&state=${(await google(b)).get('state')}`)).headers.get('location');
    return { ...t, google, go, asked };
}

test('Google: a guest becomes an account, with the address as a way in too', async () => {
    const t = googleTown(), a = t.browser(), b = t.browser();
    const guest = (await (await a.join('Åsa')).json()) as JoinReply;
    const q = await t.google(a);
    assert.equal(q.get('redirect_uri'), 'https://elmhood.com/api/account/google/callback');
    assert.equal(q.get('scope'), 'openid email');
    const r = await a.get(`/google/callback?code=c&state=${q.get('state')}`);
    assert.equal(r.headers.get('location'), '/?konto=ny');
    // the verifier sent to Google is the one whose hash was in the link
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t.asked[0]!.get('code_verifier')!));
    assert.equal(base64url(new Uint8Array(hash)), q.get('code_challenge'));
    assert.deepEqual((await a.info()).methods.map((m) => m.type).sort(), ['email', 'google']);
    assert.ok(!a.jar.has('eh_g'));
    // on another device by mail, and by Google
    assert.equal(((await (await b.mail('asa@gmail.com')).json()) as SignInReply).pid, guest.pid);
    const c = t.browser();
    assert.equal(await t.go(c), '/?konto=ok');
    assert.equal((await c.info()).name, 'Åsa');
});

test('Google and an address that has an account already', async () => {
    const t = googleTown(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await a.mail('asa@gmail.com');
    assert.equal(await t.go(b), '/?konto=ok');
    assert.equal((await b.info()).name, 'Åsa');
    // an address Google doesn't run proves nothing today: sign in by mail first, then add Google
    const t2 = googleTown({ email: 'asa@example.se' }), c = t2.browser(), d = t2.browser();
    await c.join('Åsa');
    await c.mail('asa@example.se');
    await d.join('Någon');
    assert.equal(await t2.go(d), '/?konto=finns');
    assert.equal((await d.info()).kind, 'guest');
    assert.equal(await t2.go(c), '/?konto=ok');
    assert.equal((await c.info()).methods.length, 2);
    // an unverified address isn't looked at
    const t3 = googleTown({ email_verified: false }), e = t3.browser();
    await e.join('Eva');
    assert.equal(await t3.go(e), '/?konto=ny');
    assert.deepEqual((await e.info()).methods.map((m) => m.type), ['google']);
});

test('Google: somebody new picks a name, and has an account with the address too', async () => {
    const t = googleTown(), a = t.browser();
    assert.equal(await t.go(a), '/?konto=namn');
    assert.equal(t.store.rows.players.length, 0);
    // who they are is in a cookie only this browser has
    assert.equal((await t.browser().post('/new', { name: 'Nils' })).status, 400);
    const r = await a.post('/new', { name: 'Nils' });
    assert.equal(r.status, 201, await r.clone().text());
    assert.deepEqual([...a.jar.keys()], [SESSION_COOKIE]);
    const me = await a.info();
    assert.deepEqual([me.kind, me.name, me.methods.map((m) => m.type).sort()], ['account', 'Nils', ['email', 'google']]);
    // and is the same player the next time
    const b = t.browser();
    assert.equal(await t.go(b), '/?konto=ok');
    assert.equal((await b.info()).name, 'Nils');
    // an address Google says nothing sure about is no way in
    const t2 = googleTown({ email: 'asa@example.se', email_verified: false }), c = t2.browser();
    await t2.go(c);
    await c.post('/new', { name: 'Nils' });
    assert.deepEqual((await c.info()).methods.map((m) => m.type), ['google']);
});

test('Google: what doesn\'t hold is refused', async () => {
    for (const bad of [{ aud: 'another' }, { nonce: 'old' }, { iss: 'https://evil.example' }, { sub: '' }]) {
        const t = googleTown(bad), a = t.browser();
        await a.join('Åsa');
        assert.equal(await t.go(a), '/?konto=fel', JSON.stringify(bad));
        assert.equal((await a.info()).kind, 'guest');
    }
    const t = googleTown(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    const state = (await t.google(a)).get('state');
    // another browser's state (someone sends you their link)
    assert.equal((await b.get(`/google/callback?code=c&state=${state}`)).headers.get('location'), '/?konto=fel');
    assert.equal((await a.get(`/google/callback?error=access_denied&state=${state}`)).headers.get('location'), '/?konto=avbrutet');
    // each state works once
    assert.equal((await a.get(`/google/callback?code=c&state=${state}`)).headers.get('location'), '/?konto=fel');
    assert.equal(await t.go(b), '/?konto=namn');
    assert.equal(town().cfg.google, undefined);
    assert.equal((await town().browser().post('/google', { age13: true })).status, 404);
});

// --- passkeys: an authenticator in a few lines ---

const bytes = (...parts: (Uint8Array | number[])[]) => new Uint8Array(parts.flatMap((p) => [...p]));
const sha = async (x: Uint8Array | string) => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof x === 'string' ? new TextEncoder().encode(x) : new Uint8Array(x)));
const text = (s: string) => bytes([0x60 + s.length], new TextEncoder().encode(s));

async function authenticator(rpId = 'elmhood.com', origin = ORIGIN) {
    const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));
    const id = crypto.getRandomValues(new Uint8Array(16));
    let count = 0;
    const client = (type: string, challenge: string) => new TextEncoder().encode(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
    const base = { id: base64url(id), rawId: base64url(id), type: 'public-key', clientExtensionResults: {} };
    return {
        async create(challenge: string) {
            const cose = bytes([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 32], pub.slice(1, 33), [0x22, 0x58, 32], pub.slice(33));
            const data = bytes(await sha(rpId), [0x45, 0, 0, 0, 0], new Uint8Array(16), [0, 16], id, cose);
            const object = bytes([0xa3], text('fmt'), text('none'), text('attStmt'), [0xa0], text('authData'), [0x58, data.length], data);
            return { ...base, response: { clientDataJSON: base64url(client('webauthn.create', challenge)), attestationObject: base64url(object), transports: ['internal'] } };
        },
        async get(challenge: string, flags = 0x05) {
            count++;
            const data = bytes(await sha(rpId), [flags, 0, 0, 0, count]), c = client('webauthn.get', challenge);
            const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, bytes(data, await sha(c))));
            // r || s as DER
            const int = (x: Uint8Array) => { let i = 0; while (i < x.length - 1 && x[i] === 0) i++; const y = x.slice(i); const z = y[0]! & 0x80 ? bytes([0], y) : y; return bytes([2, z.length], z); };
            const rs = bytes(int(raw.slice(0, 32)), int(raw.slice(32)));
            return { ...base, response: { clientDataJSON: base64url(c), authenticatorData: base64url(data), signature: base64url(bytes([0x30, rs.length], rs)) } };
        },
    };
}
type Asked = { flow: string; options: { challenge: string; rpId?: string; rp?: { id: string }; user?: { id: string } } };

test('passkeys: added to an account, then the way in on a device that has it', async () => {
    const t = town(), a = t.browser();
    await a.join('Åsa');
    // a guest has nothing to add it to
    assert.equal((await a.post('/passkey/new')).status, 404);
    const me = (await (await a.mail('asa@example.se')).json()) as SignInReply;
    const dev = await authenticator();
    const make = (await (await a.post('/passkey/new', { label: 'iPhone <b>' })).json()) as Asked;
    assert.equal(make.options.rp!.id, 'elmhood.com');
    // on whatever the player picks, unless the device says it keeps them itself
    type Choice = { options: { authenticatorSelection: { authenticatorAttachment?: string } } };
    const kept = async (here?: unknown) => ((await (await a.post('/passkey/new', { here })).json()) as Choice).options.authenticatorSelection.authenticatorAttachment;
    assert.deepEqual([await kept(), await kept('yes'), await kept(true)], [undefined, undefined, 'platform']);
    // for another device: the browser is told to go straight to the QR code
    const phone = ((await (await a.post('/passkey/new', { phone: true })).json()) as Choice & { options: { hints?: string[] } }).options;
    assert.deepEqual([phone.hints, phone.authenticatorSelection.authenticatorAttachment], [['hybrid'], 'cross-platform']);
    const r = await a.post('/passkey/add', { flow: make.flow, response: await dev.create(make.options.challenge) });
    assert.equal(r.status, 200, await r.clone().text());
    assert.deepEqual((await a.info()).methods.map((m) => [m.type, m.label]), [['email', 'asa@example.se'], ['passkey', 'iPhone b']]);

    const b = t.browser();
    await b.join('Gäst');
    const ask = async () => (await (await b.post('/passkey/ask')).json()) as Asked;
    const one = await ask();
    const good = await dev.get(one.options.challenge);
    const r2 = await b.post('/passkey/login', { flow: one.flow, response: good });
    assert.equal(r2.status, 200, await r2.clone().text());
    assert.equal(((await r2.json()) as SignInReply).pid, me.pid);
    assert.equal(t.store.rows.players.length, 1);
    // the same answer again
    assert.equal((await b.post('/passkey/login', { flow: one.flow, response: good })).status, 400);
    assert.equal((await b.post('/passkey/login', { flow: (await ask()).flow, response: good })).status, 400);
});

test('passkeys: what doesn\'t hold is refused', async () => {
    const t = town(), a = t.browser(), b = t.browser();
    await a.join('Åsa');
    await a.mail('asa@example.se');
    const dev = await authenticator();
    const add = async (d: Awaited<ReturnType<typeof authenticator>>) => {
        const m = (await (await a.post('/passkey/new')).json()) as Asked;
        return a.post('/passkey/add', { flow: m.flow, response: await d.create(m.options.challenge) });
    };
    // made for another site
    assert.equal((await add(await authenticator('evil.example', 'https://evil.example'))).status, 400);
    assert.equal((await add(await authenticator('elmhood.com', 'https://evil.example'))).status, 400);
    assert.equal((await add(dev)).status, 200);
    const login = async (d: Awaited<ReturnType<typeof authenticator>>, flags?: number) => {
        const m = (await (await b.post('/passkey/ask')).json()) as Asked;
        return b.post('/passkey/login', { flow: m.flow, response: await d.get(m.options.challenge, flags) });
    };
    // one nobody has added; one that didn't check who holds it; a forged signature
    assert.equal((await errorOf(await login(await authenticator()))).code, 'no-account');
    assert.equal((await login(dev, 0x01)).status, 400);
    const m = (await (await b.post('/passkey/ask')).json()) as Asked;
    const forged = await dev.get(m.options.challenge);
    const sig = fromBase64url(forged.response.signature);
    sig[sig.length - 1]! ^= 1;
    assert.equal((await b.post('/passkey/login', { flow: m.flow, response: { ...forged, response: { ...forged.response, signature: base64url(sig) } } })).status, 400);
    for (const response of [null, 7, {}, { id: 7 }]) assert.notEqual((await b.post('/passkey/login', { flow: ((await (await b.post('/passkey/ask')).json()) as Asked).flow, response })).status, 200);
    assert.equal((await b.info()).kind, 'none');
    // a while after signing in, adding one takes a new sign-in, and the passkey is one
    t.now += FRESH_SECONDS * 1000;
    assert.equal((await errorOf(await a.post('/passkey/new'))).code, 'reauth');
    const again = (await (await a.post('/passkey/ask')).json()) as Asked;
    assert.equal((await a.post('/passkey/login', { flow: again.flow, response: await dev.get(again.options.challenge) })).status, 200);
    assert.equal((await a.post('/passkey/new')).status, 200);
    // another account's passkey isn't a way to change accounts
    const c = t.browser();
    await c.join('Cia');
    await c.mail('cia@example.se');
    const other = (await (await c.post('/passkey/ask')).json()) as Asked;
    assert.equal((await errorOf(await c.post('/passkey/login', { flow: other.flow, response: await dev.get(other.options.challenge) }))).code, 'taken');
});

test('the cookie is as safe as a guest\'s', async () => {
    const t = town(), a = t.browser();
    await a.join('Åsa');
    const r = await a.mail('asa@example.se');
    const c = r.headers.get('set-cookie')!;
    assert.match(c, /^eh_s=[A-Za-z0-9_-]{43}; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=31536000$/);
    assert.equal(cookieValue(c.split(';')[0]!, SESSION_COOKIE), a.jar.get(SESSION_COOKIE));
});

test('a banned guest that deletes itself leaves its address barred: no new guest from it while the ban lasts', async () => {
    const t = town(), g = t.browser();
    await g.join('Bråkig');
    t.store.rows.players[0]!.bannedUntil = NOW / 1000 + 3600;
    assert.equal((await g.post('/delete')).status, 200);
    assert.equal(t.store.rows.players.length, 0);
    assert.equal((await t.browser().join('Ny')).status, 403, 'the same address');
    t.now = NOW + 3601_000;
    assert.equal((await t.browser().join('Ny')).status, 201, 'after the ban');
});
