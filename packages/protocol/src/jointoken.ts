// Join tokens: who a player is, signed by the Worker (POST /api/join) and checked by the game
// server on `hello` (server/src/token.velt), so a client can't claim another player's name.
//
//   token = base64url(JSON claims) "." base64url(HMAC-SHA256(JOIN_KEY, base64url(JSON claims)))
//
// Web Crypto only, so the same code runs in the Worker, in Node (dev middleware, tests) and in the
// browser. The key is a Worker secret (`JOIN_KEY`), handed to the game server's container through
// its environment (deploy/cloudflare/src/worker.ts).

/** How long a token is good for: the client fetches a new one for every (re)connect. */
export const TOKEN_SECONDS = 300;

export const TOKEN_VERSION = 1;

export type PlayerKind = 'guest' | 'account';

/** What a join token says. `pid`: the player's public id ('p_' + 10 characters), stable across
 *  visits for the same cookie. `look`: the figure's look code (look.ts; '' if none yet). `exp`:
 *  unix seconds. `test`: one of a load test's players (docs/design/load-test.md), no real one. */
export type JoinClaims = {
    v: 1;
    pid: string;
    kind: PlayerKind;
    name: string;
    look: string;
    exp: number;
    test?: true;
};

const enc = new TextEncoder();
const dec = new TextDecoder();

export function base64url(bytes: Uint8Array): string {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64url(s: string): Uint8Array<ArrayBuffer> {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url');
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    const out = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
}

const hmacKey = (key: string, use: 'sign' | 'verify') =>
    crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, [use]);

/** Signs `claims` with `key`. The fields are written in a fixed order, so equal claims give equal tokens. */
export async function signJoinToken(claims: JoinClaims, key: string): Promise<string> {
    const c: JoinClaims = { v: claims.v, pid: claims.pid, kind: claims.kind, name: claims.name, look: claims.look, exp: claims.exp, ...(claims.test ? { test: true as const } : {}) };
    const body = base64url(enc.encode(JSON.stringify(c)));
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(key, 'sign'), enc.encode(body)));
    return `${body}.${base64url(sig)}`;
}

/** The claims of a good token, or why it is refused (the same reasons as server/src/token.velt). */
export async function verifyJoinToken(token: string, keys: string[], nowSec: number): Promise<JoinClaims | string> {
    const dot = token.indexOf('.');
    if (dot < 0) return 'malformed';
    const body = token.slice(0, dot);
    let sig: Uint8Array<ArrayBuffer>;
    try { sig = fromBase64url(token.slice(dot + 1)); } catch { return 'malformed'; }
    let good = false;
    for (const k of keys) {
        if (await crypto.subtle.verify('HMAC', await hmacKey(k, 'verify'), sig, enc.encode(body))) { good = true; break; }
    }
    if (!good) return 'bad signature';
    let c: JoinClaims;
    try { c = JSON.parse(dec.decode(fromBase64url(body))) as JoinClaims; } catch { return 'malformed'; }
    if (c.v !== TOKEN_VERSION) return 'bad version';
    if (!(c.exp >= nowSec)) return 'expired';
    return c;
}

/** What the Worker tells the game server to do (POST /orders, server/src/token.velt `checkOrder`),
 *  for the admin page (admin.ts).
 *  who: which players are online, by pid;
 *  drop: the player's connection goes, with `text` for them to read ('' none), and they aren't let
 *  in again for `hold` seconds (their join token may be good for a while yet);
 *  free: let in again;
 *  games: the disc golf rounds being played (games.ts `GamesSave`), for the Worker to keep while
 *  the server restarts;
 *  restore: a new server takes such rounds back from the request's body, which `sum` signs
 *  (`signSave`); every player's seat is held as after a reload (SEAT_HOLD_MS);
 *  stats: how the server is doing, with its minutes after `since` (epoch ms; serverStats.ts);
 *  with `steps` (a load test) also where the time has gone since it was last asked so (loadSteps.ts);
 *  trains, settled: the same for the trains and what is settled of them (trainKeep.ts). */
export type Order = { act: 'who' } | { act: 'drop'; pid: string; hold: number; text: string } | { act: 'free'; pid: string } | { act: 'games' } | { act: 'stats'; since: number; steps?: boolean } | { act: 'restore'; sum: string } | { act: 'quota'; sum: string } | { act: 'trains' } | { act: 'settled'; sum: string };
export const ORDERS_PATH = '/orders';
/** The header with the signed order, and how long it is good for. */
export const ORDER_HEADER = 'x-order';
const ORDER_SECONDS = 30;

/** Like a join token, but signed with "order:" before the body: neither passes for the other. */
export async function signOrder(o: Order, key: string, nowSec: number): Promise<string> {
    const body = base64url(enc.encode(JSON.stringify({ ...o, exp: nowSec + ORDER_SECONDS })));
    return `${body}.${await hmacText(key, `order:${body}`)}`;
}

/** The `sum` of a `restore` order: the saved rounds' text signed with "games:" before it. */
export function signSave(text: string, key: string): Promise<string> {
    return hmacText(key, `games:${text}`);
}

/** HMAC-SHA256 of a text, base64url. */
export async function hmacText(key: string, text: string): Promise<string> {
    return base64url(new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(key, 'sign'), enc.encode(text))));
}

/** A random public id: 'p_' and 10 characters of [A-Za-z0-9]. */
export function newPid(): string {
    const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const r = crypto.getRandomValues(new Uint8Array(10));
    let s = 'p_';
    for (const b of r) s += ABC[b % 62];
    return s;
}

/** 32 random bytes, base64url: a session cookie's value. */
export function newSecret(): string {
    return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

/** sha256 of a string, hex: what the database keeps of a session cookie. */
export async function sha256Hex(s: string): Promise<string> {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
    return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
