// elmhood.com on Cloudflare: one Worker.
//   - Static assets (the built client, apps/client/dist) are served by Cloudflare directly.
//   - /ws, /trains, /planes, /buses, /events and /health go to the game server: the Velt binary in a Cloudflare Container,
//     owned by one Durable Object instance ("town"), so every player shares one world.
//   - /notes (the waiting hall's sticky notes) is answered by that Durable Object itself and kept in
//     its storage, so notes outlive deploys and the container's sleep, and need no running container.
//     With the GITHUB_TOKEN secret (set-github-token.sh), every note also becomes a GitHub issue in
//     the milestone "Anslagstavlan", closed when the note is taken down (packages/protocol/src/noteIssues.ts).
//   - /events (the event billboard's list and pictures) is answered by that Durable Object too: it
//     reads Älmhults kommun's calendar page itself (packages/protocol/src/eventsFeed.ts), because
//     the container's connections to www.almhult.se time out and the Worker's fetch gets through.
//     The game server answers /events in `pnpm dev` and the tests, and here when EVENTS_ICS_URL
//     names an iCalendar feed.
//   - /weather (SMHI's forecast for the radio's DJs) is answered by the Durable Object too, from a
//     cache it fills at most every 30 minutes while someone asks (packages/protocol/src/weather.ts).
//   - /radio/* (the radio's manifest and voice clips) are static assets of the client build, except
//     /radio/songs/*: the owner's songs, too big for git, from the R2 bucket `elmhood-radio`
//     (set-up-radio.sh, `pnpm radio upload`), answered by the Worker itself with range requests.
//   - /api/* (who is playing: POST /api/join) is answered by the Worker itself from D1 (players.ts).
//     It signs join tokens with JOIN_KEY; the game server checks them with the same key, which the
//     Durable Object hands to the container. Without the DB binding or the key, accounts are off:
//     /api/join says so (503) and the game runs as before, names taken from `hello`.
import { DurableObject } from 'cloudflare:workers';
import { handleNotes, PostLimiter, type Note, type NoteStore } from '../../../packages/protocol/src/notes.ts';
import { SerialSync, syncIssues, type IssueStore } from '../../../packages/protocol/src/noteIssues.ts';
import { handleJoin, handleProfile, JOIN_PATH, PROFILE_PATH, type JoinConfig } from '../../../packages/protocol/src/accounts.ts';
import { parseBlocklist } from '../../../packages/protocol/src/names.ts';
import { EventsFeed, IMAGE_GAP_MS } from '../../../packages/protocol/src/eventsFeed.ts';
import { EVENTS_PATH } from '../../../packages/protocol/src/events.ts';
import { WeatherCache, WEATHER_PATH } from '../../../packages/protocol/src/weather.ts';
import { d1PlayerStore, ensureSchema } from './players.ts';

interface Env {
    GAME: DurableObjectNamespace<GameServer>;
    ASSETS: Fetcher;
    /** optional secret: `wrangler secret put TRAFIKVERKET_API_KEY` (live train timetable) */
    TRAFIKVERKET_API_KEY?: string;
    /** optional secret: `wrangler secret put TRAFIKLAB_RT_KEY` (live bus positions, GTFS Regional Realtime) */
    TRAFIKLAB_RT_KEY?: string;
    /** optional: where the billboard's events come from (server/src/events.velt): almhult (the
     *  default: Älmhults kommun's calendar page), ics, sample or auto; a var */
    EVENTS_SOURCE?: string;
    /** optional: an iCalendar feed of the town's events for the billboard, used instead of the
     *  kommun's page when set; a var or a secret */
    EVENTS_ICS_URL?: string;
    /** id of the deployed game-server build (`wrangler deploy --var SERVER_BUILD:…`, see build.sh) */
    SERVER_BUILD?: string;
    /** players and sessions: the D1 database `elmhood` (EU jurisdiction), see set-up-accounts.sh */
    DB?: D1Database;
    /** secret: signs join tokens (set-up-accounts.sh); the game server checks them with it */
    JOIN_KEY?: string;
    /** secret: the private list of words names may not contain (set-name-blocklist.sh; names.ts) */
    NAME_BLOCKLIST?: string;
    /** rate limits (wrangler.jsonc `ratelimits`): new guests per address, join tokens per session */
    GUEST_LIMIT?: RateLimit;
    JOIN_LIMIT?: RateLimit;
    PROFILE_LIMIT?: RateLimit;
    /** the radio's songs: the R2 bucket `elmhood-radio` (set-up-radio.sh) */
    RADIO?: R2Bucket;
    /** optional secret: a fine-grained GitHub token with Issues read/write; notes become issues (set-github-token.sh) */
    GITHUB_TOKEN?: string;
    /** optional var: the repository the note issues go to, "owner/name" (default andtii/elmhood) */
    GITHUB_REPO?: string;
}

/** Notes are mirrored to GitHub issues after every change; what failed or is left is retried from the alarm this much later. */
const ISSUE_RETRY_MS = 10 * 60_000;
/** A note's request waits this long for GitHub at most; what isn't done is done on a later sync. */
const ISSUE_WAIT_MS = 8_000;

const PORT = 8080;
const GAME_PATHS = new Set(['/ws', '/trains', '/planes', '/buses', '/events', '/health']);
/** paths the Worker's Durable Object answers itself (no container needed) */
const WORKER_PATHS = new Set(['/notes', '/weather']);
/** The Durable Object answers /events itself, from the kommun's calendar page; an iCalendar feed
 *  (or a source named on purpose) is the game server's. */
const eventsHere = (env: Env) => !env.EVENTS_ICS_URL && ['', 'auto', 'almhult'].includes((env.EVENTS_SOURCE ?? '').trim().toLowerCase());
/** answered by the Worker itself (accounts, D1) */
const API_ROUTE = '/api/*';
/** the radio's songs, answered by the Worker itself from R2 */
const SONGS_ROUTE = '/radio/songs/*';
/** a song's file name as `pnpm radio add` makes it: `<song id>-<content hash>.<ext>` */
const SONG_FILE = /^[a-z0-9][a-z0-9-]{0,80}\.(mp3|m4a|ogg)$/;

/** /radio/songs/<file> from R2, with range requests (media elements seek with them). The name
 *  carries the file's hash, so a song never changes under its name: cached for a year. */
async function song(request: Request, env: Env): Promise<Response> {
    const name = new URL(request.url).pathname.slice(SONGS_ROUTE.length - 1);
    if (!env.RADIO || !SONG_FILE.test(name) || (request.method !== 'GET' && request.method !== 'HEAD')) return new Response('Finns inte.', { status: 404 });
    const obj = await env.RADIO.get(`songs/${name}`, { range: request.headers, onlyIf: request.headers });
    if (!obj) return new Response('Finns inte.', { status: 404 });
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('etag', obj.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('cache-control', 'public, max-age=31536000, immutable');
    if (!('body' in obj)) return new Response(null, { status: 304, headers });   // If-None-Match matched
    const r = obj.range as { offset?: number; length?: number; suffix?: number } | undefined;
    if (r && request.headers.has('range')) {
        const offset = r.suffix !== undefined ? obj.size - r.suffix : r.offset ?? 0;
        const length = r.length ?? obj.size - offset;
        headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
        headers.set('content-length', String(length));
        return new Response(request.method === 'HEAD' ? null : obj.body, { status: 206, headers });
    }
    headers.set('content-length', String(obj.size));
    return new Response(request.method === 'HEAD' ? null : obj.body, { headers });
}

/** Accounts need both the database and the key; without either, players join as before. */
const accountsOn = (env: Env) => !!(env.DB && env.JOIN_KEY);
let warned = false;
function warnAccountsOff(env: Env) {
    if (warned) return;
    warned = true;
    console.warn(`accounts off: ${env.DB ? '' : 'no D1 binding DB; '}${env.JOIN_KEY ? '' : 'no JOIN_KEY secret; '}players join with the name they type (deploy/cloudflare/set-up-accounts.sh)`);
}

const apiError = (error: string, status: number) =>
    new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function api(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path !== JOIN_PATH && path !== PROFILE_PATH) return apiError('Finns inte.', 404);
    if (!accountsOn(env)) {
        warnAccountsOff(env);
        // not an error for the page: it joins with the name it has, as before accounts
        return new Response(JSON.stringify({ off: true }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }
    try {
        await ensureSchema(env.DB!);
        const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
        const limit = (rl: RateLimit | undefined) => rl ? async (key: string) => (await rl.limit({ key })).success : undefined;
        const cfg: JoinConfig = {
            key: env.JOIN_KEY!,
            blocklist: parseBlocklist(env.NAME_BLOCKLIST),
            allowNewGuest: limit(env.GUEST_LIMIT),
            allowJoin: limit(env.JOIN_LIMIT),
            allowProfile: limit(env.PROFILE_LIMIT),
        };
        const store = d1PlayerStore(env.DB!);
        return path === PROFILE_PATH ? await handleProfile(request, store, cfg) : await handleJoin(request, store, cfg, ip);
    } catch (e) {
        console.error(`${path} failed: ${(e as Error).message}`);
        return apiError('Kunde inte logga in just nu. Försök igen.', 503);
    }
}

export class GameServer extends DurableObject<Env> {
    private starting: Promise<void> | null = null;
    private limiter = new PostLimiter();
    private feed: EventsFeed | null = null;
    private weather = new WeatherCache();

    override async fetch(request: Request): Promise<Response> {
        const path = new URL(request.url).pathname;
        if (path === WEATHER_PATH) return this.weather.reply();
        if (WORKER_PATHS.has(path)) return this.notes(request);
        if (path === EVENTS_PATH && eventsHere(this.env)) return this.events(request);
        try {
            this.starting ??= this.start().finally(() => { this.starting = null; });
            await this.starting;
        } catch (e) {
            return new Response(`game server is starting, try again shortly (${(e as Error).message})`, { status: 503 });
        }
        const url = new URL(request.url);
        url.protocol = 'http:';
        url.host = 'container';
        const forwarded = new Request(url, request);
        forwarded.headers.delete('host');
        // returned as is, so WebSocket upgrades pass straight through
        return this.ctx.container!.getTcpPort(PORT).fetch(forwarded);
    }

    /** one sync to GitHub at a time (packages/protocol/src/noteIssues.ts, SerialSync) */
    private issueSync: SerialSync | null = null;
    /** the first /notes this run schedules a sync, so notes from before the token get their issues */
    private issuesPrimed = false;

    private noteStore(): NoteStore {
        const storage = this.ctx.storage;
        return {
            all: async () => [...(await storage.list<{ note: Note; token: string }>({ prefix: 'note:' })).values()],
            put: (note, token) => storage.put(`note:${note.id}`, { note, token }),
            remove: async (id) => { await storage.delete(`note:${id}`); },
        };
    }

    private issues(): SerialSync | null {
        const token = this.env.GITHUB_TOKEN;
        if (!token) return null;
        const storage = this.ctx.storage;
        const store: IssueStore = {
            issues: async () => new Map([...(await storage.list<number>({ prefix: 'issue:' }))].map(([k, n]) => [k.slice('issue:'.length), n])),
            setIssue: (id, n) => storage.put(`issue:${id}`, n),
            dropIssue: async (id) => { await storage.delete(`issue:${id}`); },
            milestone: () => storage.get<number>('issues:milestone'),
            setMilestone: (n) => storage.put('issues:milestone', n),
        };
        const cfg = { token, repo: this.env.GITHUB_REPO || 'andtii/elmhood', fetch: (u: RequestInfo | URL, i?: RequestInit) => fetch(u, i) };
        this.issueSync ??= new SerialSync(async () => syncIssues((await this.noteStore().all()).map((x) => x.note), cfg, store));
        return this.issueSync;
    }

    /** Asks the alarm to sync the issues `inMs` from now (sooner if it is already due sooner). */
    private async retryIssues(inMs: number) {
        const at = Date.now() + inMs, storage = this.ctx.storage;
        const due = await storage.get<number>('issues:retryAt');
        if (due === undefined || due > at) await storage.put('issues:retryAt', at);
        const alarm = await storage.getAlarm();
        if (alarm === null || alarm > at) await storage.setAlarm(at);
    }

    /** From the alarm: the issue sync if it is due. Returns ms to the next one, or null. */
    private async issueAlarm(now: number): Promise<number | null> {
        const storage = this.ctx.storage;
        const due = await storage.get<number>('issues:retryAt');
        const sync = this.issues();
        if (due === undefined || !sync) return null;
        if (now < due) return due - now;
        const r = await sync.run();
        if (r.errors.length) console.warn(`note issues: ${r.errors.join(' | ')}`);
        if (!r.more) { await storage.delete('issues:retryAt'); return null; }
        await storage.put('issues:retryAt', now + ISSUE_RETRY_MS);
        return ISSUE_RETRY_MS;
    }

    private async notes(request: Request): Promise<Response> {
        const res = await handleNotes(request, this.noteStore(), this.limiter, request.headers.get('cf-connecting-ip') ?? 'unknown');
        const sync = this.issues();
        if (!sync) return res;
        // mirror to GitHub after a note goes up or comes down: awaited (up to ISSUE_WAIT_MS) because a
        // Durable Object isn't promised to finish work after it has answered; the rest goes to the alarm.
        // A GET never waits on GitHub.
        if (res.ok && (request.method === 'POST' || request.method === 'DELETE')) {
            const r = await Promise.race([sync.run(), new Promise<null>((ok) => setTimeout(() => ok(null), ISSUE_WAIT_MS))]);
            if (r === null || r.more) await this.retryIssues(r === null ? ISSUE_WAIT_MS : ISSUE_RETRY_MS);
            if (r?.errors.length) console.warn(`note issues: ${r.errors.join(' | ')}`);
        } else if (!this.issuesPrimed) {
            this.issuesPrimed = true;
            await this.retryIssues(1000);
        }
        return res;
    }

    private eventsFeed(): EventsFeed {
        const storage = this.ctx.storage;
        this.feed ??= new EventsFeed({
            fetch: (url, init) => fetch(url, init),
            store: {
                get: <T>(key: string) => storage.get<T>(key),
                put: (key, value) => storage.put(key, value),
                delete: async (key) => { await storage.delete(key); },
            },
        });
        return this.feed;
    }

    /** GET /events: the board, read from the calendar's site at most every 30 min while asked;
     *  GET /events?img=<id>: a picture the feed holds. */
    private async events(request: Request): Promise<Response> {
        const feed = this.eventsFeed();
        const cors = { 'access-control-allow-origin': '*' };
        const img = new URL(request.url).searchParams.get('img');
        if (img) {
            const p = await feed.picture(img);
            if (!p) return new Response('no such picture\n', { status: 404, headers: { ...cors, 'cache-control': 'no-store' } });
            return new Response(p.bytes, { headers: { ...cors, 'content-type': p.type, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
        }
        // a refresh (every 30 min at most) is awaited before the reply: a Durable Object is not
        // promised to finish work after it has answered
        const work: Promise<unknown>[] = [];
        const board = await feed.board(Date.now(), (p) => { work.push(p); });
        await Promise.all(work);
        // the pictures: one at a time from the alarm, while someone is looking
        if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + IMAGE_GAP_MS);
        return new Response(JSON.stringify(board), { headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }

    /** The next picture of the events' list, and the notes' GitHub sync when due; then the next alarm. */
    override async alarm() {
        const now = Date.now();
        const waits = [await this.eventsFeed().nextPicture(now), await this.issueAlarm(now)].filter((w): w is number => w !== null);
        if (waits.length) await this.ctx.storage.setAlarm(Date.now() + Math.min(...waits));
    }

    private async start() {
        const c = this.ctx.container!;
        // A running container keeps the image and environment it started with: restart it when
        // the deployed server build or the secret changed since. Without this a deploy that
        // changes the server never reaches players while anyone stays connected. Only a SHA-256
        // fingerprint is stored, never the key.
        // a new JOIN_KEY restarts the server too: everyone reconnects with a token under the new key
        const keys = accountsOn(this.env) ? this.env.JOIN_KEY! : '';
        const fp = await fingerprint(`${this.env.SERVER_BUILD ?? ''}\n${this.env.TRAFIKVERKET_API_KEY ?? ''}\n${this.env.TRAFIKLAB_RT_KEY ?? ''}\n${this.env.EVENTS_ICS_URL ?? ''}\n${this.env.EVENTS_SOURCE ?? ''}\n${keys}`);
        if (c.running && (await this.ctx.storage.get<string>('keyFingerprint')) !== fp) {
            await c.destroy();
            for (let i = 0; i < 40 && c.running; i++) await new Promise((ok) => setTimeout(ok, 250));
        }
        if (!c.running) {
            await this.ctx.storage.put('keyFingerprint', fp);
            const env: Record<string, string> = {};
            if (this.env.TRAFIKVERKET_API_KEY) env.TRAFIKVERKET_API_KEY = this.env.TRAFIKVERKET_API_KEY;
            if (this.env.TRAFIKLAB_RT_KEY) env.TRAFIKLAB_RT_KEY = this.env.TRAFIKLAB_RT_KEY;
            if (this.env.EVENTS_ICS_URL) env.EVENTS_ICS_URL = this.env.EVENTS_ICS_URL;
            if (this.env.EVENTS_SOURCE) env.EVENTS_SOURCE = this.env.EVENTS_SOURCE;
            // join tokens: only with the database too, or nobody could get a token to join with
            if (accountsOn(this.env)) {
                env.JOIN_KEY = this.env.JOIN_KEY!;
            } else {
                warnAccountsOff(this.env);
            }
            // lite: 1/16 vCPU, 256 MiB (raise to 'basic' for more players); internet: Trafikverket and Trafiklab APIs
            c.start({ image: c.images.base, instance: 'lite', enableInternet: true, env });
        }
        // sleep when nobody is connected for a while (billing stops while asleep)
        await c.setInactivityTimeout(10 * 60 * 1000);
        // wait until the server answers
        for (let i = 0; i < 60; i++) {
            try {
                const r = await c.getTcpPort(PORT).fetch('http://container/health');
                if (r.ok) return;
            } catch { /* not listening yet */ }
            await new Promise((ok) => setTimeout(ok, 500));
        }
        throw new Error('no answer on /health');
    }
}

async function fingerprint(s: string): Promise<string> {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        if (url.hostname === 'www.elmhood.com') {
            url.hostname = 'elmhood.com';
            return Response.redirect(url.toString(), 301);
        }
        if (url.pathname.startsWith(API_ROUTE.slice(0, -1))) return api(request, env);
        if (url.pathname.startsWith(SONGS_ROUTE.slice(0, -1))) return song(request, env);
        if (GAME_PATHS.has(url.pathname) || WORKER_PATHS.has(url.pathname)) return env.GAME.getByName('town').fetch(request);
        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
