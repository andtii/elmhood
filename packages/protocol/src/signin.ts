// Signing in: everything under /api/account. No passwords: a 6-digit code by mail, a passkey, or
// Google. A guest who signs in for the first time becomes the account and keeps its public id, name
// and figure; someone who signs in on another device becomes the account they already have.
// Shared by the Worker (D1 store, deploy/cloudflare/src/players.ts) and the dev middleware
// (apps/client/vite.config.ts). Not exported from index.ts: the page uses signinTypes.ts.
// Design: docs/design/sign-in.md.
import { bannedText, cookieValue, isBanned, joinReply, memoryPlayer, memoryPlayerStore, sameOrigin, SESSION_COOKIE, type PlayerRow, type PlayerStore } from './accounts.ts';
import { hmacText, newSecret, sha256Hex } from './jointoken.ts';
import { NAME_MAX } from './limits.ts';
import { nameKey } from './names.ts';
import { googleUrl, googleUser, type GoogleConfig } from './google.ts';
import { askPasskeyOptions, checkNewPasskey, checkPasskey, newPasskeyOptions, passkeyIdOf, type Site, type StoredPasskey } from './passkeys.ts';
import { ACCOUNT_PATH, CODE_DIGITS, CODE_SECONDS, GOOGLE_CALLBACK_PATH, type AccountError, type AccountInfo, type SignInMethod } from './signinTypes.ts';

/** Changing how an account is signed in to, or deleting it, takes a sign-in this recent (s). */
export const FRESH_SECONDS = 15 * 60;
/** Guesses per mailed code. */
export const CODE_TRIES = 5;
/** Mails to one address, and to everyone together (the plan includes 3 000 a month). */
export const MAILS = { hour: 4, day: 10, allDay: 300 } as const;
const MAX_METHODS = 10;
const GOOGLE_COOKIE = 'eh_g';
const DAY = 24 * 3600;

/** A way to sign in. `id`: 'email:<address>', 'google:<sub>' or 'passkey:<credential id>'. */
export type Credential = {
    id: string; playerId: string; type: SignInMethod['type']; label: string;
    publicKey: string; counter: number; transports: string[];   // passkeys
    created: number; lastUsed: number;
};
/** How a session was signed in to. */
export type Via = '' | SignInMethod['type'];
/** A sign-in under way. `subject`: the address of a mailed code. */
export type Flow = { id: string; kind: 'mail' | 'passkey-new' | 'passkey' | 'google'; subject: string; data: string; created: number; expires: number };

export interface AccountStore extends PlayerStore {
    /** the player behind a session, when it signed in (unix s) and how ('': a guest's) */
    session(hash: string): Promise<{ player: PlayerRow; since: number; via: Via } | null>;
    addSession(playerId: string, hash: string, now: number, via: Via): Promise<void>;
    dropSession(hash: string): Promise<void>;
    player(id: string): Promise<PlayerRow | null>;
    /** the guest becomes an account with its first credential, both or neither */
    makeAccount(id: string, name: string, nameKey: string, c: Credential): Promise<'ok' | 'name taken' | 'credential taken'>;
    /** the player, its sessions and its credentials */
    removePlayer(id: string): Promise<void>;
    credential(id: string): Promise<Credential | null>;
    credentialsOf(playerId: string): Promise<Credential[]>;
    /** false: it exists already */
    addCredential(c: Credential): Promise<boolean>;
    useCredential(id: string, counter: number, now: number): Promise<void>;
    dropCredential(id: string): Promise<void>;
    sessionsOf(playerId: string): Promise<{ created: number; lastSeen: number }[]>;
    /** also forgets the flows of more than a day ago */
    addFlow(f: Flow): Promise<void>;
    /** one try at a flow that is neither ended, expired nor out of tries; null otherwise */
    tryFlow(id: string, kind: Flow['kind'], maxTries: number, now: number): Promise<Flow | null>;
    /** true for the one caller that ended it */
    endFlow(id: string): Promise<boolean>;
    /** mails asked for since then, to `address` or (null) to anyone */
    mailsSince(address: string | null, since: number): Promise<number>;
}

export type SignInConfig = {
    /** JOIN_KEY: signs the join tokens and the mailed codes' hashes */
    key: string;
    /** where a banned player can ask about it */
    contact?: string;
    /** mails a code; left out: no sign-in by mail */
    sendCode?: (to: string, code: string) => Promise<void>;
    google?: GoogleConfig;
    /** false when this address tries too often */
    allow?: (ip: string) => Promise<boolean>;
};

type Me = { player: PlayerRow; since: number; via: Via };
type Ctx = { req: Request; url: URL; store: AccountStore; cfg: SignInConfig; site: Site; ip: string; sec: number; me: Me | null; hash: string; body: Record<string, unknown> };
type Refusal = AccountError & { status: number };
type Entered = { player: PlayerRow; secret: string; created: boolean };

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const no = (status: number, error: string, code?: AccountError['code']): Refusal => ({ status, error, ...(code ? { code } : {}) });
const refuse = ({ status, ...body }: Refusal) => json(body, status);
const refused = (x: object): x is Refusal => 'error' in x;

const REAUTH = no(403, 'Bekräfta först att det är du.', 'reauth');
const TAKEN = no(409, 'Det hör redan till ett annat konto. Logga ut först om du vill byta konto.', 'taken');
const NO_ACCOUNT = no(404, 'Det finns inget konto där. Skriv ett namn och gå in, så kan du skapa ett i menyn.', 'no-account');
const TOO_MANY = no(429, 'För många försök. Vänta en stund.');
const AGE = no(400, 'Du behöver ha fyllt 13 år för att ha ett konto.');
const STALE = no(400, 'Det tog för lång tid. Försök igen.');

/** An address as we keep it, or null. */
export function cleanEmail(x: unknown): string | null {
    if (typeof x !== 'string') return null;
    const e = x.trim().toLowerCase();
    return e.length <= 254 && /^[^\s@<>"(),:;\\[\]]{1,64}@[a-z0-9¡-￿-]+(\.[a-z0-9¡-￿-]+)+$/.test(e) ? e : null;
}

/** A random code, every one equally likely. */
export function newCode(): string {
    const n = 10 ** CODE_DIGITS, top = Math.floor(2 ** 32 / n) * n;
    for (;;) {
        const v = crypto.getRandomValues(new Uint32Array(1))[0]!;
        if (v < top) return String(v % n).padStart(CODE_DIGITS, '0');
    }
}

/** What the store keeps of a code: useless without JOIN_KEY. */
const codeHash = (key: string, flow: string, code: string) => hmacText(key, `code:${flow}:${code}`);
/** What is kept of a banned account's ways in after it is deleted. */
const wayIn = (c: Ctx, id: string) => hmacText(c.cfg.key, `way in:${id}`);

const signInOn = (cfg: SignInConfig) => !!(cfg.sendCode || cfg.google);
/** Signed in just now; staff with their passkey, so that their mailbox is no way to become them. */
const isFresh = (c: Ctx) => !!c.me && c.sec - c.me.since < FRESH_SECONDS && (!c.me.player.role || c.me.via === 'passkey');
const banned = (c: Ctx, p: PlayerRow): Refusal | null => isBanned(p, c.sec) ? no(403, bannedText(p, c.cfg.contact)) : null;
const allowed = async (c: Ctx) => !c.cfg.allow || c.cfg.allow(c.ip);
const secure = (url: URL) => (url.protocol === 'https:' ? '; Secure' : '');
const noCookie = (url: URL) => `${SESSION_COOKIE}=; HttpOnly${secure(url)}; SameSite=Lax; Path=/; Max-Age=0`;
const credential = (c: Ctx, id: string, type: Credential['type'], label: string, key?: StoredPasskey): Credential => ({
    id, type, label, playerId: '', publicKey: key?.publicKey ?? '', counter: key?.counter ?? 0, transports: key?.transports ?? [], created: c.sec, lastUsed: c.sec,
});
const asPasskey = (k: Credential): StoredPasskey => ({ id: k.id.slice('passkey:'.length), publicKey: k.publicKey, counter: k.counter, transports: k.transports });

async function startFlow(c: Ctx, kind: Flow['kind'], subject: string, data: object, id = newSecret()): Promise<string> {
    await c.store.addFlow({ id, kind, subject, data: JSON.stringify(data), created: c.sec, expires: c.sec + CODE_SECONDS });
    return id;
}

/** A flow that takes one answer, right or wrong. */
async function takeFlow(c: Ctx, kind: Flow['kind'], id: unknown): Promise<Flow | null> {
    if (typeof id !== 'string') return null;
    const f = await c.store.tryFlow(id, kind, 1, c.sec);
    return f && (await c.store.endFlow(f.id)) ? f : null;
}

/** A new session for `p` in this browser. The old cookie stops working, so nobody who knew it from
 *  before the sign-in gets in with it. */
async function signInAs(c: Ctx, p: PlayerRow, created: boolean, via: Via): Promise<Entered> {
    const secret = newSecret();
    await c.store.addSession(p.id, await sha256Hex(secret), c.sec, via);
    if (c.me) await c.store.dropSession(c.hash);
    return { player: p, secret, created };
}

/** Whoever holds `cred` (proved by now) is in: as the account it belongs to, or it becomes a way in
 *  to the account signed in here, or the guest here becomes an account with it. */
async function enter(c: Ctx, cred: Credential): Promise<Entered | Refusal> {
    const me = c.me?.player ?? null;
    const known = await c.store.credential(cred.id);
    if (known) {
        if (me?.kind === 'account' && me.id !== known.playerId) return TAKEN;
        const p = await c.store.player(known.playerId);
        if (!p) return NO_ACCOUNT;
        const out = banned(c, p);
        if (out) return out;
        const e = await signInAs(c, p, false, cred.type);
        await c.store.useCredential(known.id, known.counter, c.sec);
        // the guest this browser was until now is nobody any more
        if (me?.kind === 'guest') await c.store.removePlayer(me.id);
        return e;
    }
    if (!me) return NO_ACCOUNT;
    const out = banned(c, me);
    if (out) return out;
    if (await c.store.isBarred(await wayIn(c, cred.id), c.sec)) return no(403, 'Du är avstängd från spelet just nu.');
    if (me.kind === 'account') {
        if (!isFresh(c)) return REAUTH;
        if ((await c.store.credentialsOf(me.id)).length >= MAX_METHODS) return no(400, `Högst ${MAX_METHODS} sätt att logga in.`);
        if (!(await c.store.addCredential({ ...cred, playerId: me.id }))) return TAKEN;
        // another way in says nothing new about who this is
        return signInAs(c, me, false, c.me!.via);
    }
    // an account's name is its own: with a number if another account has it
    for (let n = 1; n < 100; n++) {
        const tail = n === 1 ? '' : ` ${n}`;
        const name = [...me.name].slice(0, NAME_MAX - tail.length).join('').trim() + tail;
        const r = await c.store.makeAccount(me.id, name, nameKey(name), { ...cred, playerId: me.id });
        if (r === 'ok') return signInAs(c, { ...me, kind: 'account', name, nameKey: nameKey(name) }, true, cred.type);
        if (r === 'credential taken') return TAKEN;
    }
    return no(409, 'Det namnet är upptaget. Byt namn och försök igen.');
}

const entered = async (c: Ctx, e: Entered | Refusal): Promise<Response> =>
    refused(e) ? refuse(e) : joinReply(c.req, e.player, e.secret, c.cfg.key, c.sec, e.created ? 201 : 200, { created: e.created });

async function info(c: Ctx): Promise<Response> {
    const p = c.me?.player;
    const methods = p?.kind === 'account' ? await c.store.credentialsOf(p.id) : [];
    const on = signInOn(c.cfg);
    return json({
        kind: p?.kind ?? 'none', name: p?.name ?? '', role: p?.role ?? '',
        methods: methods.map(({ id, type, label, created }) => ({ id, type, label, created })),
        can: { email: !!c.cfg.sendCode, google: !!c.cfg.google, passkey: on },
    } satisfies AccountInfo);
}

/** {email, age13} or, to confirm that it's still you, {self: true}: mails a code. Says the same
 *  whether or not the address has an account. */
async function mailCode(c: Ctx): Promise<Response> {
    if (!c.cfg.sendCode) return refuse(no(404, 'Finns inte.'));
    const isAccount = c.me?.player.kind === 'account';
    if (!isAccount && c.body.age13 !== true) return refuse(AGE);
    // another address for the account: only just after signing in (said now, not after the code)
    if (isAccount && c.body.self !== true && !isFresh(c)) return refuse(REAUTH);
    const email =c.body.self === true && isAccount
        ? (await c.store.credentialsOf(c.me!.player.id)).find((k) => k.type === 'email')?.label ?? null
        : cleanEmail(c.body.email);
    if (!email) return refuse(no(400, 'Skriv en e-postadress.'));
    if (!(await allowed(c))) return refuse(TOO_MANY);
    if ((await c.store.mailsSince(email, c.sec - 3600)) >= MAILS.hour || (await c.store.mailsSince(email, c.sec - DAY)) >= MAILS.day)
        return refuse(no(429, 'Vi har redan skickat flera koder dit. Titta i skräpposten, eller försök igen om en timme.'));
    if ((await c.store.mailsSince(null, c.sec - DAY)) >= MAILS.allDay) {
        console.error('sign-in: the day\'s mails are used up');
        return refuse(no(503, 'Vi kan inte skicka fler mail i dag. Försök igen i morgon.'));
    }
    const code = newCode(), id = newSecret();
    await startFlow(c, 'mail', email, { hash: await codeHash(c.cfg.key, id, code) }, id);
    try { await c.cfg.sendCode(email, code); } catch (e) {
        // no address in the logs
        console.error(`sign-in: mail not sent: ${(e as { code?: string }).code ?? (e as Error).name}`);
        return refuse(no(503, 'Mailet gick inte att skicka just nu. Försök igen om en stund.'));
    }
    return json({ flow: id, email });
}

/** {flow, code} */
async function checkCode(c: Ctx): Promise<Response> {
    if (!(await allowed(c))) return refuse(TOO_MANY);
    const { flow, code } = c.body;
    if (typeof flow !== 'string' || typeof code !== 'string') return refuse(STALE);
    const f = await c.store.tryFlow(flow, 'mail', CODE_TRIES, c.sec);
    if (!f) return refuse(no(400, 'Koden gäller inte längre. Be om en ny.'));
    if ((JSON.parse(f.data) as { hash: string }).hash !== (await codeHash(c.cfg.key, f.id, code.replace(/\D/g, '')))) return refuse(no(400, 'Fel kod. Försök igen.'));
    if (!(await c.store.endFlow(f.id))) return refuse(STALE);
    return entered(c, await enter(c, credential(c, `email:${f.subject}`, 'email', f.subject)));
}

/** {label, here}: options for a new passkey on the account signed in here. `here`: the device says it keeps them itself */
async function passkeyNew(c: Ctx): Promise<Response> {
    if (c.me?.player.kind !== 'account') return refuse(NO_ACCOUNT);
    if (!isFresh(c)) return refuse(REAUTH);
    const have = await c.store.credentialsOf(c.me.player.id);
    if (have.length >= MAX_METHODS) return refuse(no(400, `Högst ${MAX_METHODS} sätt att logga in.`));
    const options = await newPasskeyOptions(c.site, c.me.player.id, c.me.player.name, have.filter((k) => k.type === 'passkey').map(asPasskey), c.body.here === true);
    const label = typeof c.body.label === 'string' ? c.body.label.replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 30) : '';
    return json({ flow: await startFlow(c, 'passkey-new', '', { challenge: options.challenge, player: c.me.player.id, label }), options });
}

/** {flow, response} */
async function passkeyAdd(c: Ctx): Promise<Response> {
    const f = await takeFlow(c, 'passkey-new', c.body.flow);
    if (!f) return refuse(STALE);
    const d = JSON.parse(f.data) as { challenge: string; player: string; label: string };
    if (c.me?.player.kind !== 'account' || c.me.player.id !== d.player) return refuse(STALE);
    const key = await checkNewPasskey(c.site, d.challenge, c.body.response);
    if (!key) return refuse(no(400, 'Passkeyn gick inte att spara.'));
    if (!(await c.store.addCredential({ ...credential(c, `passkey:${key.id}`, 'passkey', d.label || 'Passkey', key), playerId: d.player }))) return refuse(TAKEN);
    return json({ ok: true });
}

async function passkeyAsk(c: Ctx): Promise<Response> {
    if (!(await allowed(c))) return refuse(TOO_MANY);
    const options = await askPasskeyOptions(c.site);
    return json({ flow: await startFlow(c, 'passkey', '', { challenge: options.challenge }), options });
}

/** {flow, response} */
async function passkeyLogin(c: Ctx): Promise<Response> {
    if (!(await allowed(c))) return refuse(TOO_MANY);
    const f = await takeFlow(c, 'passkey', c.body.flow);
    if (!f) return refuse(STALE);
    const k = await c.store.credential(`passkey:${passkeyIdOf(c.body.response)}`);
    if (!k) return refuse(no(404, 'Den passkeyn hör inte till något konto här.', 'no-account'));
    const counter = await checkPasskey(c.site, (JSON.parse(f.data) as { challenge: string }).challenge, c.body.response, asPasskey(k));
    if (counter === null) return refuse(no(400, 'Passkeyn gick inte att kontrollera.'));
    await c.store.useCredential(k.id, counter, c.sec);
    return entered(c, await enter(c, { ...k, counter }));
}

/** {age13}: where to send the player. The cookie ties Google's answer to this browser. */
async function googleStart(c: Ctx): Promise<Response> {
    if (!c.cfg.google) return refuse(no(404, 'Finns inte.'));
    if (c.me?.player.kind !== 'account' && c.body.age13 !== true) return refuse(AGE);
    if (!(await allowed(c))) return refuse(TOO_MANY);
    const verifier = newSecret(), nonce = newSecret();
    const state = await startFlow(c, 'google', '', { verifier, nonce });
    const to = await googleUrl(c.cfg.google, c.url.origin + GOOGLE_CALLBACK_PATH, state, nonce, verifier);
    return json({ url: to }, 200, { 'set-cookie': `${GOOGLE_COOKIE}=${state}; HttpOnly${secure(c.url)}; SameSite=Lax; Path=${GOOGLE_CALLBACK_PATH}; Max-Age=${CODE_SECONDS}` });
}

/** Google sent the player back. They end up on the front page, which reads ?konto=. */
async function googleBack(c: Ctx): Promise<Response> {
    const back = (konto: string, cookie?: string) => {
        const headers = new Headers({ location: `/?konto=${konto}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
        headers.append('set-cookie', `${GOOGLE_COOKIE}=; HttpOnly${secure(c.url)}; SameSite=Lax; Path=${GOOGLE_CALLBACK_PATH}; Max-Age=0`);
        if (cookie) headers.append('set-cookie', cookie);
        return new Response(null, { status: 302, headers });
    };
    const q = c.url.searchParams, state = q.get('state');
    if (!c.cfg.google || !state || state !== cookieValue(c.req.headers.get('cookie'), GOOGLE_COOKIE)) return back('fel');
    const f = await takeFlow(c, 'google', state);
    if (!f) return back('fel');
    const code = q.get('code');
    if (!code) return back('avbrutet');
    const { verifier, nonce } = JSON.parse(f.data) as { verifier: string; nonce: string };
    const g = await googleUser(c.cfg.google, c.url.origin + GOOGLE_CALLBACK_PATH, code, nonce, verifier, c.sec);
    if (!g) return back('fel');

    const cred = credential(c, `google:${g.sub}`, 'google', 'Google');
    const mail = g.email ? credential(c, `email:${g.email}`, 'email', g.email) : null;
    const mine = mail && !(await c.store.credential(cred.id)) ? await c.store.credential(mail.id) : null;
    if (mine && mine.playerId !== c.me?.player.id) {
        // an account has this address already: it's theirs if Google runs the address, else they
        // sign in there by mail first and add Google
        if (!g.emailSure) return back('finns');
        if (c.me?.player.kind === 'account') return back('taken');
        await c.store.addCredential({ ...cred, playerId: mine.playerId });
    }
    const e = await enter(c, cred);
    if (refused(e)) return back(e.code ?? 'fel');
    // a new account gets its address as a way in too, so it isn't lost with the Google account
    if (e.created && mail && g.emailSure) await c.store.addCredential({ ...mail, playerId: e.player.id });
    const r = await joinReply(c.req, e.player, e.secret, c.cfg.key, c.sec, 200);
    return back(e.created ? 'ny' : 'ok', r.headers.get('set-cookie')!);
}

async function logout(c: Ctx): Promise<Response> {
    if (c.me) await c.store.dropSession(c.hash);
    return json({ ok: true }, 200, { 'set-cookie': noCookie(c.url) });
}

/** {id}: one of the account's ways in goes. One that works from any device has to stay. */
async function removeMethod(c: Ctx): Promise<Response> {
    if (c.me?.player.kind !== 'account') return refuse(NO_ACCOUNT);
    if (!isFresh(c)) return refuse(REAUTH);
    const all = await c.store.credentialsOf(c.me.player.id);
    const k = all.find((x) => x.id === c.body.id);
    if (!k) return refuse(no(404, 'Finns inte.'));
    if (!all.some((x) => x !== k && x.type !== 'passkey')) return refuse(no(400, 'E-post eller Google måste finnas kvar, så att du alltid kan komma in igen.'));
    if (c.me.player.role && k.type === 'passkey' && all.filter((x) => x.type === 'passkey').length === 1) return refuse(no(400, 'Den som är moderator eller admin behöver ha en passkey kvar.'));
    await c.store.dropCredential(k.id);
    return json({ ok: true });
}

async function removeMe(c: Ctx): Promise<Response> {
    if (!c.me) return refuse(NO_ACCOUNT);
    const p = c.me.player;
    if (p.kind === 'account' && !isFresh(c)) return refuse(REAUTH);
    // a ban isn't got rid of with a new account
    if (isBanned(p, c.sec)) for (const k of await c.store.credentialsOf(p.id)) await c.store.bar(await wayIn(c, k.id), p.bannedUntil!);
    await c.store.removePlayer(p.id);
    return json({ ok: true }, 200, { 'set-cookie': noCookie(c.url) });
}

/** Everything we have on the player (GDPR articles 15 and 20). */
async function exportMe(c: Ctx): Promise<Response> {
    if (!c.me) return refuse(NO_ACCOUNT);
    const p = c.me.player;
    return json({
        player: { pid: p.pid, kind: p.kind, name: p.name, look: p.look, bannedUntil: p.bannedUntil, bannedWhy: p.bannedWhy, role: p.role },
        signIn: (await c.store.credentialsOf(p.id)).map(({ id, type, label, created, lastUsed, publicKey }) => ({ id, type, label, created, lastUsed, publicKey })),
        sessions: await c.store.sessionsOf(p.id),
    }, 200, { 'content-disposition': 'attachment; filename="elmhood.json"' });
}

const GET: Record<string, (c: Ctx) => Promise<Response>> = { '': info, '/export': exportMe, '/google/callback': googleBack };
const POST: Record<string, (c: Ctx) => Promise<Response>> = {
    '/email': mailCode, '/code': checkCode,
    '/passkey/new': passkeyNew, '/passkey/add': passkeyAdd, '/passkey/ask': passkeyAsk, '/passkey/login': passkeyLogin,
    '/google': googleStart, '/logout': logout, '/remove': removeMethod, '/delete': removeMe,
};
/** what still works while signing in is off */
const ALWAYS = new Set(['', '/export', '/logout', '/delete']);

/** Everything under /api/account. `ip`: the caller's address (rate limit); `now` in ms. */
export async function handleAccount(req: Request, store: AccountStore, cfg: SignInConfig, ip: string, now = Date.now()): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.slice(ACCOUNT_PATH.length).replace(/\/$/, '');
    const isGet = req.method === 'GET';
    const table = isGet ? GET : POST;
    const run = Object.hasOwn(table, path) ? table[path] : undefined;
    if (!run || (!signInOn(cfg) && !ALWAYS.has(path))) return refuse(no(404, 'Finns inte.'));
    let body: Record<string, unknown> = {};
    if (!isGet) {
        if (req.method !== 'POST') return json({ error: 'Fel metod.' }, 405, { allow: 'POST' });
        if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return refuse(no(415, 'Fel innehållstyp.'));
        if (!sameOrigin(req)) return refuse(no(403, 'Fel ursprung.'));
        const raw = await req.text();
        if (raw.length > 16384) return refuse(no(413, 'För stor.'));
        try {
            const b = JSON.parse(raw || '{}') as unknown;
            if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Error('not an object');
            body = b as Record<string, unknown>;
        } catch { return refuse(no(400, 'Trasig förfrågan.')); }
    }
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const hash = secret ? await sha256Hex(secret) : '';
    const me = secret ? await store.session(hash) : null;
    return run({ req, url, store, cfg, site: { rpId: url.hostname, origin: url.origin }, ip, sec: Math.floor(now / 1000), me, hash, body });
}

type MemoryRows = Parameters<typeof memoryPlayerStore>[0] & object & {
    credentials?: Credential[];
    flows?: (Flow & { tries: number; ended: boolean })[];
};

/** Accounts in memory (tests; the dev middleware saves `rows` to a file). */
export function memoryAccountStore(start: MemoryRows = { players: [], sessions: [] }): AccountStore & { rows: MemoryRows & Required<Pick<MemoryRows, 'credentials' | 'flows'>> } {
    const players = memoryPlayerStore(start);
    const rows = Object.assign(start, { credentials: start.credentials ?? [], flows: start.flows ?? [] });
    return {
        ...players,
        rows,
        session: async (hash) => {
            const p = await players.bySession(hash), s = rows.sessions.find((x) => x.hash === hash);
            return p && s ? { player: p, since: s.created ?? 0, via: (s.via ?? '') as Via } : null;
        },
        addSession: async (id, hash, now, via) => { rows.sessions.push({ hash, id, created: now, lastSeen: now, via }); },
        dropSession: async (hash) => { rows.sessions = rows.sessions.filter((s) => s.hash !== hash); },
        player: async (id) => {
            const p = rows.players.find((x) => x.id === id);
            return p ? memoryPlayer(p) : null;
        },
        makeAccount: async (id, name, key, c) => {
            if (rows.players.some((x) => x.kind === 'account' && x.nameKey === key && x.id !== id)) return 'name taken';
            if (rows.credentials.some((x) => x.id === c.id)) return 'credential taken';
            Object.assign(rows.players.find((x) => x.id === id)!, { kind: 'account', name, nameKey: key });
            rows.credentials.push(c);
            return 'ok';
        },
        removePlayer: async (id) => {
            rows.players = rows.players.filter((x) => x.id !== id);
            rows.sessions = rows.sessions.filter((x) => x.id !== id);
            rows.credentials = rows.credentials.filter((x) => x.playerId !== id);
        },
        credential: async (id) => rows.credentials.find((x) => x.id === id) ?? null,
        credentialsOf: async (playerId) => rows.credentials.filter((x) => x.playerId === playerId),
        addCredential: async (c) => {
            if (rows.credentials.some((x) => x.id === c.id)) return false;
            rows.credentials.push(c);
            return true;
        },
        useCredential: async (id, counter, now) => { Object.assign(rows.credentials.find((x) => x.id === id) ?? {}, { counter, lastUsed: now }); },
        dropCredential: async (id) => { rows.credentials = rows.credentials.filter((x) => x.id !== id); },
        sessionsOf: async (id) => rows.sessions.filter((s) => s.id === id).map((s) => ({ created: s.created ?? 0, lastSeen: s.lastSeen })),
        addFlow: async (f) => {
            rows.flows = rows.flows.filter((x) => x.created > f.created - DAY);
            rows.flows.push({ ...f, tries: 0, ended: false });
        },
        tryFlow: async (id, kind, maxTries, now) => {
            const f = rows.flows.find((x) => x.id === id && x.kind === kind && !x.ended && x.expires > now && x.tries < maxTries);
            if (f) f.tries++;
            return f ?? null;
        },
        endFlow: async (id) => {
            const f = rows.flows.find((x) => x.id === id && !x.ended);
            if (f) f.ended = true;
            return !!f;
        },
        mailsSince: async (address, since) => rows.flows.filter((f) => f.kind === 'mail' && f.created > since && (address === null || f.subject === address)).length,
    };
}
