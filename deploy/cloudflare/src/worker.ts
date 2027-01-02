// elmhood.com on Cloudflare: one Worker.
//   - Static assets (the built client, apps/client/dist) are served by Cloudflare directly.
//   - /ws, /trains, /planes, /buses, /events and /health go to the game server: the Velt binary in a Cloudflare Container,
//     owned by one Durable Object instance ("town"), so every player shares one world.
//   - /notes (Idéväggen's sticky notes) is answered by that Durable Object itself and kept in
//     its storage, so notes outlive deploys and the container's sleep, and need no running container.
//   - /events (the event billboard's list and pictures) is answered by that Durable Object too: it
//     reads Älmhults kommun's calendar page itself (packages/protocol/src/eventsFeed.ts), because
//     the container's connections to www.almhult.se time out and the Worker's fetch gets through.
//     The game server answers /events in `pnpm dev` and the tests, and here when EVENTS_ICS_URL
//     names an iCalendar feed.
//   - /folkan (Folkets Hus' programme for the posters on the house) too, from the house's start page,
//     read at most once a week while someone asks, and its posters' pictures (`/folkan?img=<id>`), kept in
//     storage (packages/protocol/src/folkan.ts).
//   - /iss (the space station's orbit, from CelesTrak or SatNOGS) and /starlink (the newest launches') too: asked for at most twice a day while
//     someone plays, and kept in storage (packages/protocol/src/iss.ts).
//   - /weather (SMHI's forecast, MET Norway's rain radar, and with TRAFIKVERKET_API_KEY what is
//     measured by the road just now) is answered by the Durable Object too, from a cache it fills at
//     most every 30 minutes (5 for the radar and what is measured) while someone asks (packages/protocol/src/weather.ts).
//   - /radio/* (the radio's manifest and voice clips) are static assets of the client build, except
//     /radio/songs/*: the owner's songs, too big for git, from the R2 bucket `elmhood-radio`
//     (set-up-radio.sh, `pnpm radio upload`), answered by the Worker itself with range requests.
//   - /folk/* (the townsfolk's voices and sounds): the manifest is a static asset of the build, the
//     clips (too many for git) come from the same bucket under folk/ (`pnpm folk upload`).
//   - /api/* (who is playing: POST /api/join) is answered by the Worker itself from D1 (players.ts).
//     It signs join tokens with JOIN_KEY; the game server checks them with the same key, which the
//     Durable Object hands to the container. Without the DB binding or the key, accounts are off:
//     /api/join says so (503) and the game runs as before, names taken from `hello`.
//   - /api/account/* (signing in: a mailed code, a passkey or Google) too, from the same database
//     (packages/protocol/src/signin.ts). Off until set-up-sign-in.sh has been run.
//   - /api/admin/* (what moderators and admins see and do, packages/protocol/src/admin.ts; the page
//     is /admin/ in the client build) too. It asks the Durable Object for the notes, and through it
//     the game server who is online (signed orders to /orders, which nothing passes on from outside).
//     Load tests are started there too, and run in Durable Objects of their own (loadTest.ts).
//   - /integritet is the privacy page (packages/protocol/src/privacy.ts), 404 until then.
//   - / goes through the Worker only to send www.elmhood.com to elmhood.com: one address, or a
//     player would be two (cookies and passkeys belong to an address).
//   - /api/turn (the ICE servers for voice calls) too: with the secrets TURN_KEY_ID and
//     TURN_KEY_API_TOKEN it gets a player credentials for Cloudflare's TURN relay.
//   - /api/greeting/* (Hälsningstavlan, packages/protocol/src/greeting.ts) too, from D1 and the
//     photo jobs' bucket (deploy/cloudflare/src/greeting.ts).
//   - /api/photos/* (photo jobs: builders' photos of the real town, AGENTS.md section 34) too, from
//     D1 and the private R2 bucket `elmhood-photos` (photos.ts, set-up-photos.sh).
//   - /api/scores (the arcade's shared top list, packages/protocol/src/scores.ts) too: who posts
//     from D1, the lists in the Durable Object's storage.
import { DurableObject } from 'cloudflare:workers';
import { jsonReply } from '../../../packages/protocol/src/api.ts';
import { AddressLimiter } from '../../../packages/protocol/src/addressLimiter.ts';
import { handleNotes, NOTE_POSTER_HEADER, NOTES_PATH, posterOf, NOTE, type Note, type NoteStore } from '../../../packages/protocol/src/notes.ts';
import { findPoster } from '../../../packages/protocol/src/poster.ts';
import { handlePlays, PLAY, PLAYS_PATH, type PlayCount, type PlayStore } from '../../../packages/protocol/src/plays.ts';
import { cookieValue, handleJoin, handleProfile, JOIN_PATH, PROFILE_PATH, SESSION_COOKIE, type JoinConfig } from '../../../packages/protocol/src/accounts.ts';
import { ORDER_HEADER, ORDERS_PATH, sha256Hex, signOrder, signSave, type Order } from '../../../packages/protocol/src/jointoken.ts';
import { keepRounds, SAVE_EVERY_MS, type KeeperIo } from '../../../packages/protocol/src/gameSave.ts';
import { QUOTA_HEADER } from '../../../packages/protocol/src/callQuota.ts';
import { keepQuota } from '../../../packages/protocol/src/callQuotaKeep.ts';
import { KEEP_EVERY_MS, Quiet, ServerHistory, serverView, SLEEP_MS, type ServerView } from '../../../packages/protocol/src/serverKeep.ts';
import type { ServerStats } from '../../../packages/protocol/src/serverStats.ts';
import { handOver, oweHandOver } from '../../../packages/protocol/src/handOver.ts';
import { keepTrains } from '../../../packages/protocol/src/trainKeep.ts';
import { handleAccount, signInOn, type SignInConfig } from '../../../packages/protocol/src/signin.ts';
import { MEMBERS_ONLY_SETTING } from '../../../packages/protocol/src/members.ts';
import { handleAdmin, photoAdmin, type LoadApi, type Town } from '../../../packages/protocol/src/admin.ts';
import { ADMIN_PATH } from '../../../packages/protocol/src/adminTypes.ts';
import { ACCOUNT_PATH } from '../../../packages/protocol/src/signinTypes.ts';
import { codeMail, MAIL_FROM } from '../../../packages/protocol/src/codeMail.ts';
import { privacyPage } from '../../../packages/protocol/src/privacy.ts';
import { handleTurn, TURN_PATH } from '../../../packages/protocol/src/turn.ts';
import { parseBlocklist } from '../../../packages/protocol/src/names.ts';
import { EventsFeed, IMAGE_GAP_MS } from '../../../packages/protocol/src/eventsFeed.ts';
import { EVENTS_PATH } from '../../../packages/protocol/src/events.ts';
import { readBoard, WishesFeed, WISHES_PATH } from '../../../packages/protocol/src/wishes.ts';
import { FolkanFeed, FOLKAN_PATH } from '../../../packages/protocol/src/folkan.ts';
import { IssFeed, ISS_PATH, StarlinkFeed, STARLINK_PATH } from '../../../packages/protocol/src/iss.ts';
import { DOTS_PATH, handleDots } from '../../../packages/protocol/src/dots.ts';
import { d1DotStore, ensureDotsSchema, forgetDots } from './dots.ts';
import { FOUND_PATH, handleFound } from '../../../packages/protocol/src/found.ts';
import { d1FoundStore, ensureFoundSchema, forgetFound } from './found.ts';
import { GRAFFITI_PATH, handleGraffiti } from '../../../packages/protocol/src/graffiti.ts';
import { d1TagStore, ensureGraffitiSchema, forgetTags } from './graffiti.ts';
import { WeatherCache, WEATHER_PATH } from '../../../packages/protocol/src/weather.ts';
import { handlePhotos, PHOTOS_PATH } from '../../../packages/protocol/src/photos.ts';
import { GREETING_PATH, handleGreeting } from '../../../packages/protocol/src/greeting.ts';
import { greetingAdmin } from '../../../packages/protocol/src/greetingAdmin.ts';
import { d1GreetingStore, ensureGreetingSchema } from './greeting.ts';
import { d1AccountStore, d1AdminStore, d1PlayerStore, d1ReportStore, ensureSchema, forgetOld, newGuestToday } from './players.ts';
import { handleReport, handleReportList } from '../../../packages/protocol/src/report.ts';
import { REPORT_PATH, REPORTS_ADMIN_PATH } from '../../../packages/protocol/src/reportTypes.ts';
import { d1FriendStore, d1GroupStore, ensureFriendsSchema, forgetFriends, forgetGroups } from './friends.ts';
import { FRIENDS_PATH, handleFriends } from '../../../packages/protocol/src/friends.ts';
import { GROUPS_PATH, handleGroups, passGroups } from '../../../packages/protocol/src/groups.ts';
import { fresh, handleScores, listKeys, ScoreLimiter, type ScoreStore, SCORES_PATH, SERVER_LISTS, takeResults, withoutPlayer, withScore, type TopEntry, type TopLists } from '../../../packages/protocol/src/scores.ts';
import { WordFilter } from '../../../packages/protocol/src/wordfilter.ts';
import { d1PhotoStore, ensurePhotoSchema } from './photos.ts';
import { LOAD_HEADER, LoadTest, loadLeader, testsTown } from './loadTest.ts';
import { cachedGitHub, handleDevelop, READ_ONLY_CACHE_MS, restGitHub, routineClaude, type GitHub } from '../../../packages/protocol/src/develop.ts';
import { DEVELOP_PATH } from '../../../packages/protocol/src/developTypes.ts';
import { d1Assignments, d1Rejects, ensureDevelopSchema, forgetTasks } from './develop.ts';
import { moveIn, pageOf, RETIRED_KEY, type MoveStorage, type Retired } from './move.ts';

interface Env {
    GAME: DurableObjectNamespace<GameServer>;
    /** load tests (loadTest.ts) */
    LOAD?: DurableObjectNamespace<LoadTest>;
    ASSETS: Fetcher;
    /** optional secret: `wrangler secret put TRAFIKVERKET_API_KEY` (live train timetable) */
    TRAFIKVERKET_API_KEY?: string;
    /** optional secret: `wrangler secret put TRAFIKLAB_RT_KEY` (live bus positions, GTFS Regional Realtime) */
    TRAFIKLAB_RT_KEY?: string;
    /** optional: where the billboard's events come from (server/src/events.velt): almhult (the
     *  default: Älmhults kommun's calendar page), ics, sample or auto; a var */
    EVENTS_SOURCE?: string;
    /** `off`: the cars drive as if there were no buses (server/src/busroad.velt) */
    BUSES_IN_TRAFFIC?: string;
    /** optional: an iCalendar feed of the town's events for the billboard, used instead of the
     *  kommun's page when set; a var or a secret */
    EVENTS_ICS_URL?: string;
    /** id of the deployed game-server build (`wrangler deploy --var SERVER_BUILD:…`, see build.sh) */
    SERVER_BUILD?: string;
    /** the commit that was deployed (package.json `deploy`), for the admin page and the next release */
    COMMIT?: string;
    /** players and sessions: the D1 database `elmhood` (EU jurisdiction), see set-up-accounts.sh */
    DB?: D1Database;
    /** secret: signs join tokens (set-up-accounts.sh); the game server checks them with it */
    JOIN_KEY?: string;
    /** secret: the private list of words names (names.ts) and chat lines (wordfilter.ts, in the
     *  game server) may not contain (set-name-blocklist.sh) */
    NAME_BLOCKLIST?: string;
    /** rate limits (wrangler.jsonc `ratelimits`): new guests per address, join tokens per session */
    GUEST_LIMIT?: RateLimit;
    JOIN_LIMIT?: RateLimit;
    PROFILE_LIMIT?: RateLimit;
    /** sign-in attempts per address */
    SIGNIN_LIMIT?: RateLimit;
    /** mails the sign-in codes */
    EMAIL?: SendEmail;
    /** secrets: who is responsible for the players' data, for the privacy page (set-up-sign-in.sh);
     *  without both there is no signing in */
    CONTROLLER_NAME?: string;
    CONTROLLER_CONTACT?: string;
    /** secrets: sign-in with Google (set-google-key.sh) */
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    /** relay credentials per address */
    TURN_LIMIT?: RateLimit;
    /** secrets: the TURN key voice calls are relayed with (set-turn-key.sh) */
    TURN_KEY_ID?: string;
    TURN_KEY_API_TOKEN?: string;
    /** the radio's songs and the townsfolk's clips: the R2 bucket `elmhood-radio` (set-up-radio.sh) */
    RADIO?: R2Bucket;
    /** builders' photos of the real town: the private R2 bucket `elmhood-photos` (set-up-photos.sh) */
    PHOTOS?: R2Bucket;
    /** secrets: the develop board (set-develop.sh). A fine-grained GitHub token for the repository
     *  (Issues: read and write, Pull requests: read), and which repository (default andtii/elmhood) */
    DEVELOP_GITHUB_TOKEN?: string;
    DEVELOP_GITHUB_REPO?: string;
    /** secrets: the Claude Code routine the board starts sessions with, and its API token */
    CLAUDE_ROUTINE_ID?: string;
    CLAUDE_ROUTINE_TOKEN?: string;
}

/**
 * Where the town stands (README.md, "Where the town stands"): its Durable Object, and with it the
 * game server's container, in the EU jurisdiction, hinted to western Europe. The first time it is
 * asked for anything it brings over what the old object (`old`, made before, in North America)
 * keeps (move.ts), and the old one stops. GOING BACK is this one line: `home: null` makes the old
 * object the town again, with its data as it was at the move.
 */
const TOWN: { home: 'eu' | null; name: string; hint: DurableObjectLocationHint; old: string } = { home: 'eu', name: 'town-eu', hint: 'weur', old: 'town' };

/** The town's Durable Object: every way to it goes through here. */
function town(env: Env): DurableObjectStub<GameServer> {
    return TOWN.home ? env.GAME.jurisdiction(TOWN.home).getByName(TOWN.name, { locationHint: TOWN.hint }) : env.GAME.getByName(TOWN.old);
}

testsTown((env) => town(env as Env));
export { LoadTest };

const PORT = 8080;
/** The container's size: 1/16 vCPU, 256 MiB (raise to 'basic' for more players). */
const SIZE = 'lite';
const GAME_PATHS = new Set(['/ws', '/trains', '/planes', '/buses', '/events', '/health']);
/** paths the Worker's Durable Object answers itself (no container needed) */
const WORKER_PATHS = new Set(['/notes', '/weather', '/wishes', '/folkan', '/iss', '/starlink', '/plays']);
/** The Durable Object answers /events itself, from the kommun's calendar page; an iCalendar feed
 *  (or a source named on purpose) is the game server's. */
const eventsHere = (env: Env) => !env.EVENTS_ICS_URL && ['', 'auto', 'almhult'].includes((env.EVENTS_SOURCE ?? '').trim().toLowerCase());
/** answered by the Worker itself (accounts, D1) */
const API_ROUTE = '/api/*';
/** the privacy page, answered by the Worker itself */
const PRIVACY_ROUTE = '/integritet';
/** the radio's songs, answered by the Worker itself from R2 */
const SONGS_ROUTE = '/radio/songs/*';
/** a song's file name as `pnpm radio add` makes it: `<song id>-<content hash>.<ext>` */
const SONG_FILE = /^[a-z0-9][a-z0-9-]{0,80}\.(mp3|m4a|ogg)$/;
/** the townsfolk's voices and sounds: the manifest from the build, the clips from R2 */
const FOLK_ROUTE = '/folk/*';
/** a clip's path under /folk/ as `pnpm folk` names it (tools/scripts/folkContent.ts) */
const FOLK_CLIP = /^(voice\/[a-z]+|sfx)\/[a-z.]+(-\d+|\.[0-9a-f]{6})\.mp3$/;

/**
 * /radio/songs/<file>: the name carries the file's hash, so a song never changes under its name and
 * is cached for good: by browsers (and the music player's own cache), and here in front of R2 by
 * Cloudflare's cache in this data centre, which answers ranges and If-None-Match by itself. On a miss
 * the answer comes from R2 and the whole file is put in the cache after it (a range can't be).
 */
async function song(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url), name = url.pathname.slice(SONGS_ROUTE.length - 1), forever = 'public, max-age=31536000, immutable';
    if (!SONG_FILE.test(name)) return new Response('Finns inte.', { status: 404 });
    const key = `${url.origin}${url.pathname}`;
    const hit = request.method === 'GET' ? await caches.default.match(new Request(key, { headers: request.headers })).catch(() => undefined) : undefined;
    if (hit) return hit;
    const res = await fromR2(request, env, `songs/${name}`, forever);
    if (request.method === 'GET' && (res.status === 200 || res.status === 206)) {
        const whole = res.status === 200 ? Promise.resolve(res.clone()) : fromR2(new Request(key), env, `songs/${name}`, forever);
        ctx.waitUntil(whole.then((r) => (r.status === 200 ? caches.default.put(key, r) : undefined)).catch(() => { /* served from R2 next time too */ }));
    }
    return res;
}

/** /folk/<voice or sfx>/<key>.mp3 from R2; anything else under /folk/ (the manifest) is the build's.
 *  A clip voiced again keeps its name, so it is cached for a day, not for ever. */
function folk(request: Request, env: Env): Promise<Response> {
    const name = new URL(request.url).pathname.slice(FOLK_ROUTE.length - 1);
    if (!FOLK_CLIP.test(name)) return env.ASSETS.fetch(request);
    return fromR2(request, env, `folk/${name}`, 'public, max-age=86400');
}

/** An object of the R2 bucket, with range requests (media elements seek with them). */
async function fromR2(request: Request, env: Env, key: string, cache: string): Promise<Response> {
    if (!env.RADIO || (request.method !== 'GET' && request.method !== 'HEAD')) return new Response('Finns inte.', { status: 404 });
    const obj = await env.RADIO.get(key, { range: request.headers, onlyIf: request.headers });
    if (!obj) return new Response('Finns inte.', { status: 404 });
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('etag', obj.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('cache-control', cache);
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
/** Accounts can be made (sign-in is set up): talking, writing in a chat, the top lists and the
 *  wardrobe are for them (packages/protocol/src/members.ts), here and on the game server. */
const membersOn = (env: Env) => accountsOn(env) && signInOn(signInConfig(env));

/** A `/notes` request with who sends it in `NOTE_POSTER_HEADER`, found by the session cookie (null:
 *  nobody), for the Durable Object, which has no D1. A header the page sent is always taken away. With
 *  accounts off there is none, and anybody posts as before. Only a post, move or take-down asks D1. */
async function withPoster(request: Request, env: Env): Promise<Request> {
    const out = new Request(request);
    out.headers.delete(NOTE_POSTER_HEADER);
    if (request.method === 'GET' || request.method === 'HEAD' || !accountsOn(env)) return out;
    await ensureSchema(env.DB!);
    const poster = await findPoster(request.headers.get('cookie'), d1PlayerStore(env.DB!), Math.floor(Date.now() / 1000), env.CONTROLLER_CONTACT);
    out.headers.set(NOTE_POSTER_HEADER, JSON.stringify(poster));
    return out;
}
let warned = false;
function warnAccountsOff(env: Env) {
    if (warned) return;
    warned = true;
    console.warn(`accounts off: ${env.DB ? '' : 'no D1 binding DB; '}${env.JOIN_KEY ? '' : 'no JOIN_KEY secret; '}players join with the name they type (deploy/cloudflare/set-up-accounts.sh)`);
}

const apiError = (error: string, status: number) => jsonReply({ error }, status);

/** GET /api/turn: the relay is for whoever has joined (a session of ours), as it costs money; where
 *  voice is for members, for members only. */
function turn(request: Request, env: Env): Promise<Response> {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const isPlayer = async () => {
        const secret = cookieValue(request.headers.get('cookie'), SESSION_COOKIE);
        if (!secret) return false;
        await ensureSchema(env.DB!);
        const p = await d1PlayerStore(env.DB!).bySession(await sha256Hex(secret));
        return !!p && !((p.bannedUntil ?? 0) > Date.now() / 1000) && (p.kind === 'account' || !membersOn(env));
    };
    return handleTurn(request, {
        keyId: env.TURN_KEY_ID,
        token: env.TURN_KEY_API_TOKEN,
        allow: env.TURN_LIMIT ? async () => (await env.TURN_LIMIT!.limit({ key: ip })).success : undefined,
        isPlayer: accountsOn(env) ? isPlayer : undefined,
    });
}

/** /api/photos/*: needs the database and the bucket; admins get in with accounts on, the agents'
 *  key always. */
async function photos(request: Request, env: Env): Promise<Response> {
    if (!env.DB || !env.PHOTOS) return handlePhotos(request, null);
    try {
        await ensurePhotoSchema(env.DB);
        const on = accountsOn(env);
        if (on) await ensureSchema(env.DB);
        return await handlePhotos(request, d1PhotoStore(env.DB, env.PHOTOS), Date.now(), on ? photoAdmin(d1AdminStore(env.DB)) : undefined);
    } catch (e) {
        console.error(`photos failed: ${(e as Error).message}`);
        return apiError('Det gick inte just nu. Försök igen.', 503);
    }
}

/** /api/greeting/* (Hälsningstavlan): the database and the photo jobs' bucket; admins write with accounts on. */
async function greeting(request: Request, env: Env): Promise<Response> {
    if (!env.DB || !env.PHOTOS) return handleGreeting(request, null);
    try {
        await ensureGreetingSchema(env.DB);
        const on = accountsOn(env);
        if (on) await ensureSchema(env.DB);
        return await handleGreeting(request, d1GreetingStore(env.DB, env.PHOTOS), Date.now(), on ? greetingAdmin(d1AdminStore(env.DB)) : undefined);
    } catch (e) {
        console.error(`greeting failed: ${(e as Error).message}`);
        return apiError('Det gick inte just nu. Försök igen.', 503);
    }
}

const controller = (env: Env) => (env.CONTROLLER_NAME && env.CONTROLLER_CONTACT ? { name: env.CONTROLLER_NAME, contact: env.CONTROLLER_CONTACT } : null);
const google = (env: Env) => (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } : undefined);

/** Nobody hands over an address before the privacy page says who gets it. */
function signInConfig(env: Env): SignInConfig {
    const key = env.JOIN_KEY!, mail = env.EMAIL;
    if (!controller(env)) return { key };
    return { key, contact: env.CONTROLLER_CONTACT, google: google(env), sendCode: mail && (async (to, code) => { await mail.send({ to, from: MAIL_FROM, ...codeMail(code) }); }) };
}

function privacy(env: Env): Response {
    const by = controller(env);
    if (!by) return new Response('Finns inte.', { status: 404 });
    return new Response(privacyPage(by, !!google(env)), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

async function api(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === TURN_PATH) return turn(request, env);
    if (path.startsWith(`${PHOTOS_PATH}/`)) return photos(request, env);
    if (path === GREETING_PATH || path.startsWith(`${GREETING_PATH}/`)) return greeting(request, env);
    const account = path === ACCOUNT_PATH || path.startsWith(`${ACCOUNT_PATH}/`);
    const admin = path === ADMIN_PATH || path.startsWith(`${ADMIN_PATH}/`);
    const friends = path === FRIENDS_PATH || path === GROUPS_PATH, dots = path === DOTS_PATH, graffiti = path === GRAFFITI_PATH, found = path === FOUND_PATH;
    const scores = path === SCORES_PATH;
    const report = path === REPORT_PATH;
    const develop = path === DEVELOP_PATH || path.startsWith(`${DEVELOP_PATH}/`);
    if (develop) return developApi(request, env);
    if (!account && !admin && !friends && !dots && !graffiti && !found && !scores && !report && path !== JOIN_PATH && path !== PROFILE_PATH) return apiError('Finns inte.', 404);
    if (!accountsOn(env)) {
        warnAccountsOff(env);
        if (account || admin || friends || dots || graffiti || found || scores || report) return apiError('Finns inte.', 404);
        // not an error for the page: it joins with the name it has, as before accounts
        return jsonReply({ off: true });
    }
    try {
        await ensureSchema(env.DB!);
        // reports: made by accounts, listed for staff (packages/protocol/src/report.ts)
        if (report) return await handleReport(request, d1PlayerStore(env.DB!), d1ReportStore(env.DB!), { contact: env.CONTROLLER_CONTACT });
        if (path === REPORTS_ADMIN_PATH) return await handleReportList(request, d1AdminStore(env.DB!), d1ReportStore(env.DB!));
        if (admin) {
            await ensureGraffitiSchema(env.DB!);
            const game = town(env);
            const here: Town = { order: (o) => game.order(o), notes: () => game.allNotes(), removeNote: (id) => game.removeNote(id), plays: () => game.playCounts(), server: (since) => game.server(since), load: loads(env), tags: d1TagStore(env.DB!) };
            return await handleAdmin(request, d1AdminStore(env.DB!), here);
        }
        if (scores) {
            // the top lists: who from D1, the lists in the Durable Object
            return await handleScores(request, d1PlayerStore(env.DB!), scoreStore(env), { contact: env.CONTROLLER_CONTACT, members: membersOn(env) });
        }
        const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
        const limit = (rl: RateLimit | undefined) => rl ? async (key: string) => (await rl.limit({ key })).success : undefined;
        if (dots) {
            await ensureDotsSchema(env.DB!);
            const planned = async () => readBoard(await (await town(env).fetch(new Request(new URL(WISHES_PATH, request.url)))).json())?.planned.map((w) => w.n) ?? [];
            return await handleDots(request, d1PlayerStore(env.DB!), d1DotStore(env.DB!), { planned, contact: env.CONTROLLER_CONTACT, allow: limit(env.PROFILE_LIMIT) });
        }
        if (found) {
            await ensureFoundSchema(env.DB!);
            return await handleFound(request, d1PlayerStore(env.DB!), d1FoundStore(env.DB!), { contact: env.CONTROLLER_CONTACT, allow: limit(env.PROFILE_LIMIT) });
        }
        if (graffiti) {
            await ensureGraffitiSchema(env.DB!);
            return await handleGraffiti(request, d1PlayerStore(env.DB!), d1TagStore(env.DB!), { contact: env.CONTROLLER_CONTACT, allow: limit(env.PROFILE_LIMIT) });
        }
        if (friends) {
            await ensureFriendsSchema(env.DB!);
            const groups = d1GroupStore(env.DB!);
            if (path === GROUPS_PATH) {
                words ??= new WordFilter(env.NAME_BLOCKLIST ?? '');
                const filter = words;
                return await handleGroups(request, d1PlayerStore(env.DB!), groups, d1FriendStore(env.DB!), {
                    key: env.JOIN_KEY!, contact: env.CONTROLLER_CONTACT, blocklist: parseBlocklist(env.NAME_BLOCKLIST), blocked: (t) => filter.hit(t), allow: limit(env.PROFILE_LIMIT),
                });
            }
            return await handleFriends(request, d1PlayerStore(env.DB!), d1FriendStore(env.DB!), { key: env.JOIN_KEY!, contact: env.CONTROLLER_CONTACT, allow: limit(env.PROFILE_LIMIT), groups: (pid) => passGroups(groups, pid) });
        }
        if (account) await ensureGraffitiSchema(env.DB!);
        if (account) return await handleAccount(request, d1AccountStore(env.DB!), { ...signInConfig(env), allow: limit(env.SIGNIN_LIMIT), allowNew: limit(env.GUEST_LIMIT), blocklist: parseBlocklist(env.NAME_BLOCKLIST), members: membersOn(env), scores: scoreStore(env), tags: d1TagStore(env.DB!) }, ip);
        const cfg: JoinConfig = {
            key: env.JOIN_KEY!,
            contact: env.CONTROLLER_CONTACT,
            blocklist: parseBlocklist(env.NAME_BLOCKLIST),
            allowNewGuest: limit(env.GUEST_LIMIT),
            newGuestToday: (address, day) => newGuestToday(env.DB!, address, day),
            allowJoin: limit(env.JOIN_LIMIT),
            allowProfile: limit(env.PROFILE_LIMIT),
            members: membersOn(env),
        };
        const store = d1PlayerStore(env.DB!);
        return path === PROFILE_PATH ? await handleProfile(request, store, cfg) : await handleJoin(request, store, cfg, ip);
    } catch (e) {
        console.error(`${path} failed: ${(e as Error).message}`);
        return apiError('Kunde inte logga in just nu. Försök igen.', 503);
    }
}

let developGh: GitHub | null = null;
/** /api/develop/*: the board, for admins (packages/protocol/src/develop.ts says who gets what). */
async function developApi(request: Request, env: Env): Promise<Response> {
    if (!accountsOn(env)) return apiError('Finns inte.', 404);
    try {
        await ensureSchema(env.DB!);
        await ensureDevelopSchema(env.DB!);
        // with a token the board writes too; without one it reads the public repository, kept a few
        // minutes (GitHub answers 60 unauthenticated calls an hour per address)
        developGh ??= env.DEVELOP_GITHUB_TOKEN
            ? cachedGitHub(restGitHub(env.DEVELOP_GITHUB_REPO || 'andtii/elmhood', env.DEVELOP_GITHUB_TOKEN))
            : cachedGitHub(restGitHub(env.DEVELOP_GITHUB_REPO || 'andtii/elmhood', ''), Date.now, READ_ONLY_CACHE_MS);
        const mail = env.EMAIL;
        return await handleDevelop(request, { ...d1AdminStore(env.DB!), ...d1Assignments(env.DB!) }, {
            gh: developGh,
            claude: env.CLAUDE_ROUTINE_ID && env.CLAUDE_ROUTINE_TOKEN ? routineClaude(env.CLAUDE_ROUTINE_ID, env.CLAUDE_ROUTINE_TOKEN) : null,
            mail: mail ? async (to, m) => { await mail.send({ to, from: MAIL_FROM, ...m }); } : null,
            // notes from the notice boards wait here for an admin (noteRequests.ts)
            requests: { notes: () => town(env).allNotes(), ...d1Rejects(env.DB!) },
        });
    } catch (e) {
        console.error(`develop failed: ${(e as Error).message}`);
        return apiError('Det gick inte just nu. Försök igen.', 503);
    }
}

/** The top lists, in the town's Durable Object (one place, no races). */
function scoreStore(env: Env): ScoreStore {
    const game = town(env);
    return { all: (sec, members) => game.topScores(sec, members), add: (g, e, now, members) => game.addScore(g, e, now, members), forget: (pid) => game.forgetScores(pid) };
}

/** Load tests, for the admin API. */
function loads(env: Env): LoadApi {
    return {
        view: async (run) => (env.LOAD ? JSON.parse(await loadLeader(env).view(run)) as unknown : null),
        act: async (what, body) => (env.LOAD ? await loadLeader(env).act(what, body) : { error: 'Belastningstest är avstängda.' }),
    };
}

export class GameServer extends DurableObject<Env> {
    private starting: Promise<void> | null = null;
    private limiter = new AddressLimiter(NOTE);
    private feed: EventsFeed | null = null;
    private weather = new WeatherCache({ key: this.env.TRAFIKVERKET_API_KEY, radar: true });
    /** where the players' wishes are (wishes.ts): GitHub's file, read at most once a minute and only while somebody asks */
    /** Folkets Hus' programme for the posters on the house (folkan.ts): its start page, read at most once a week and only while somebody asks, and its posters' pictures, kept in storage */
    private folkan = new FolkanFeed({
        fetch: (url, init) => fetch(url, init),
        store: { get: (k) => this.ctx.storage.get(k), put: (k, v) => this.ctx.storage.put(k, v), delete: async (k) => { await this.ctx.storage.delete(k); } },
    });
    /** the space station's orbit (iss.ts): asked for twice a day at most and only while somebody asks, kept in storage */
    private orbits: ConstructorParameters<typeof IssFeed>[0] = { fetch: (url, init) => fetch(url, init), store: { get: (k) => this.ctx.storage.get(k), put: (k, v) => this.ctx.storage.put(k, v) } };
    private iss = new IssFeed(this.orbits);
    private starlink = new StarlinkFeed(this.orbits);
    private wishes = new WishesFeed({ fetch: (url, init) => fetch(url, init), get: () => this.ctx.storage.get('wishes'), put: (b) => this.ctx.storage.put('wishes', b) });
    /** when the rounds are next asked for (null: not while nobody plays; gameSave.ts) */
    private roundsAt: number | null = null;
    /** how the game server is doing (serverKeep.ts): the day's minutes, when they are next fetched
     *  (null: not while nobody uses the server), and whether anybody does */
    private history = new ServerHistory(this.keeper(), SIZE);
    private statsAt: number | null = null;
    private quiet = new Quiet(Date.now());
    /** the run of the container being watched: a notice of an earlier one's end is none of ours */
    private run: object | null = null;

    /** this object is the town's new home and has to bring the old one's data over first (move.ts) */
    private readonly isNew = TOWN.home !== null && (this.ctx.id.jurisdiction === TOWN.home || this.ctx.id.name === TOWN.name);
    private moving: Promise<void> | null = null;
    private moved = false;
    /** the old object, once the town has moved away (read once per instance) */
    private retired: boolean | null = null;

    /** Before anything is answered: the new home brings the old one's data over (once); the old one,
     *  once retired, takes nothing. Throws while neither can go on. */
    private async arrive(): Promise<void> {
        if (this.isNew) {
            if (this.moved) return;
            this.moving ??= (async () => {
                const old = this.env.GAME.getByName(TOWN.old);
                const n = await moveIn(this.ctx.storage as unknown as MoveStorage, old, TOWN.old, `${TOWN.home}/${TOWN.name}`, Date.now());
                if (n !== 'done') console.log(`town: moved in, ${n} key(s) from the old object`);
                this.moved = true;
            })().finally(() => { this.moving = null; });
            return this.moving;
        }
        if (TOWN.home === null) return;   // gone back: this is the town again
        this.retired ??= (await this.ctx.storage.get<Retired>(RETIRED_KEY)) !== undefined;
        if (this.retired) throw new Error('the town has moved');
    }

    /** The old object's side of the move (called by the new home only): from now on it takes no
     *  writes and no players; the rounds and the trains are kept in its storage for the new home,
     *  its container stops so we never pay for two. Its data stays. */
    async retire(to: string): Promise<void> {
        if (this.isNew) throw new Error('the new home does not retire');
        if ((await this.ctx.storage.get<Retired>(RETIRED_KEY)) === undefined) await this.ctx.storage.put(RETIRED_KEY, { to, at: Date.now() } satisfies Retired);
        this.retired = true;
        const c = this.ctx.container;
        if (c?.running) {
            if (accountsOn(this.env)) await this.keepAll();
            await c.destroy();
        }
        await this.ctx.storage.deleteAlarm();
    }

    /** A page of the old object's storage, for the new home. */
    async movePage(after: string | null): Promise<{ entries: [string, unknown][]; more: boolean }> {
        if (this.isNew) throw new Error('not the old object');
        return pageOf(this.ctx.storage as unknown as MoveStorage, after);
    }

    override async fetch(request: Request): Promise<Response> {
        const path = new URL(request.url).pathname;
        try {
            await this.arrive();
        } catch (e) {
            return new Response(`starting, try again shortly (${(e as Error).message})\n`, { status: 503, headers: { 'retry-after': '5', 'cache-control': 'no-store' } });
        }
        if (path === WEATHER_PATH) return this.weather.reply();
        if (path === WISHES_PATH) return this.wishes.reply();
        if (path === ISS_PATH) return this.iss.reply();
        if (path === STARLINK_PATH) return this.starlink.reply();
        if (path === FOLKAN_PATH) return this.folkan.reply(request.url);
        if (path === PLAYS_PATH) return handlePlays(request, this.playStore(), this.playLimiter, request.headers.get('cf-connecting-ip') ?? 'unknown');
        if (WORKER_PATHS.has(path)) return this.notes(request);
        if (path === EVENTS_PATH && eventsHere(this.env)) return this.events(request);
        if (path === '/health') return this.health(request);
        if (request.headers.has(LOAD_HEADER) && !this.ctx.container!.running) return new Response('asleep\n', { status: 503 });
        return this.forward(request);
    }

    /** To the game server in the container, started when it isn't running. */
    private async forward(request: Request): Promise<Response> {
        this.quiet.enter(Date.now());
        try { return await this.pass(request); } finally { this.quiet.leave(Date.now()); }
    }

    private async pass(request: Request): Promise<Response> {
        try {
            this.starting ??= this.start().finally(() => { this.starting = null; });
            await this.starting;
        } catch (e) {
            return new Response(`game server is starting, try again shortly (${(e as Error).message})`, { status: 503 });
        }
        // somebody is here: ask for the rounds being played from now on (the alarm stops asking
        // once none is, so a server nobody visits still goes to sleep)
        if (this.roundsAt === null && accountsOn(this.env)) {
            this.roundsAt = Date.now() + SAVE_EVERY_MS;
            await this.wake(this.roundsAt);
        }
        if (this.statsAt === null && accountsOn(this.env)) {
            this.statsAt = Date.now() + KEEP_EVERY_MS;
            await this.wake(this.statsAt);
        }
        const url = new URL(request.url);
        url.protocol = 'http:';
        url.host = 'container';
        const forwarded = new Request(url, request);
        forwarded.headers.delete('host');
        if (url.pathname === '/buses' || url.pathname === '/planes') {
            // the day's calls to the feeds, kept here so a restart or a sleep doesn't reset them (callQuotaKeep.ts)
            const r = await this.ctx.container!.getTcpPort(PORT).fetch(forwarded);
            await keepQuota(this.keeper(), r.headers.get(QUOTA_HEADER)).catch((e: Error) => console.error(`keeping the call quota failed: ${e.message}`));
            const out = new Response(r.body, r);
            out.headers.delete(QUOTA_HEADER);
            return out;
        }
        // returned as is, so WebSocket upgrades pass straight through
        return this.ctx.container!.getTcpPort(PORT).fetch(forwarded);
    }

    /** /health: the game server's answer, and where this object stands: its jurisdiction and the
     *  Cloudflare data centre's code (coarse: a city's airport code), as Cloudflare's trace says. */
    private async health(request: Request): Promise<Response> {
        const r = await this.forward(request);
        const body: Record<string, unknown> = await r.json<Record<string, unknown>>().catch(() => ({}));
        body.town = { jurisdiction: this.ctx.id.jurisdiction ?? 'none', colo: await dataCentre() ?? '?' };
        return jsonReply(body, r.status);
    }

    private noteStore(): NoteStore {
        const storage = this.ctx.storage;
        return {
            all: async () => [...(await storage.list<{ note: Note; token: string }>({ prefix: 'note:' })).values()],
            put: (note, token) => storage.put(`note:${note.id}`, { note, token }),
            remove: async (id) => { await storage.delete(`note:${id}`); },
        };
    }

    // How many times each song has been played (plays.ts): one value per song, nothing about who.
    private playLimiter = new AddressLimiter(PLAY);
    private playStore(): PlayStore {
        const storage = this.ctx.storage;
        return {
            get: async (song) => (await storage.get<PlayCount>(`play:${song}`)) ?? null,
            put: (c) => storage.put(`play:${c.song}`, c),
            all: async () => [...(await storage.list<PlayCount>({ prefix: 'play:' })).values()],
            size: async () => (await storage.list({ prefix: 'play:', limit: 5000 })).size,
        };
    }

    async playCounts(): Promise<PlayCount[]> {
        await this.arrive();
        return this.playStore().all();
    }

    private notes(request: Request): Promise<Response> {
        // who posts: the Worker's fetch below found them by their session (posterOf)
        words ??= new WordFilter(this.env.NAME_BLOCKLIST ?? '');
        const filter = words;
        return handleNotes(request, this.noteStore(), this.limiter, request.headers.get('cf-connecting-ip') ?? 'unknown', Date.now(), {
            poster: posterOf(request), members: membersOn(this.env), blocked: (t) => filter.hit(t), hidden: () => this.wishes.hidden(),
        });
    }

    // For the admin page: called by the Worker's own code (api above) once it knows who asks, never
    // from outside.

    // The top lists (scores.ts): two values per game (listKeys) in this object's storage.
    private scoreLimiter = new ScoreLimiter();

    async topScores(sec: number, members = false): Promise<TopLists> {
        await this.arrive();
        return fresh(await this.allScores(), sec, members);
    }

    private async allScores(): Promise<TopLists> {
        const top: TopLists = {};
        for (const [k, v] of await this.ctx.storage.list<TopEntry[]>({ prefix: 'score:' })) top[k.slice(6)] = v;
        return top;
    }

    /** players deleted lately: the game server may still tell what they scored (RESULT_TOLD_MS) */
    private gonePlayers = new Set<string>();

    async forgetScores(pid: string): Promise<void> {
        await this.arrive();
        this.gonePlayers.add(pid);
        const changed = withoutPlayer(await this.allScores(), pid);
        if (Object.keys(changed).length) await this.putScores(changed);
    }

    async addScore(game: string, e: TopEntry, now: number, members = false): Promise<TopEntry[] | null> {
        await this.arrive();
        if (!this.scoreLimiter.take(e.pid, now)) return null;
        const lists = withScore(await this.scoresOf([game]), game, e, Math.floor(now / 1000), members);
        await this.putScores(lists);
        return lists[game]!;
    }

    private async scoresOf(games: string[]): Promise<TopLists> {
        const keys = games.flatMap(listKeys);
        const kept = await this.ctx.storage.get<TopEntry[]>(keys.map((k) => `score:${k}`));
        return Object.fromEntries(keys.map((k) => [k, kept.get(`score:${k}`) ?? []]));
    }

    private async putScores(lists: TopLists): Promise<void> {
        await this.ctx.storage.put(Object.fromEntries(Object.entries(lists).map(([k, list]) => [`score:${k}`, list])));
    }

    /** The rounds kept (gameSave.ts), and the scores the game server told with them put on the top lists. */
    private keepGames(): Promise<boolean> {
        return keepRounds(this.keeper(), async (results) => {
            const rows = await this.scoresOf(Object.keys(SERVER_LISTS));
            const changed = takeResults(rows, results.filter((r) => !this.gonePlayers.has(r.pid)), Math.floor(Date.now() / 1000), membersOn(this.env));
            if (Object.keys(changed).length) await this.putScores(changed);
        });
    }

    async allNotes(): Promise<Note[]> {
        await this.arrive();
        return (await this.noteStore().all()).map((x) => x.note);
    }

    async removeNote(id: string): Promise<Note | null> {
        await this.arrive();
        const n = (await this.allNotes()).find((x) => x.id === id) ?? null;
        if (n) await this.noteStore().remove(id);
        return n;
    }

    /** What the game server answers, null if it doesn't. While it sleeps nobody is online: it isn't woken. */
    async order(o: Order): Promise<{ online?: string[] } | null> {
        await this.arrive();
        // nor kept awake by the page asking who is in
        if (!this.ctx.container!.running || (o.act === 'who' && this.quiet.empty)) return { online: [] };
        const r = await this.keeper().order(o);
        try { return r?.status === 200 ? JSON.parse(r.text) as { online?: string[] } : null; } catch { return null; }
    }

    /** How the game server is doing, for the admin page: its minutes after `since`. One that sleeps
     *  isn't woken, and one nobody uses isn't kept awake (serverKeep.ts `Quiet`). */
    async server(since: number): Promise<ServerView> {
        await this.arrive();
        const c = this.ctx.container!;
        const starting = this.starting !== null;
        let answered = true;
        if (c.running && !starting && !this.quiet.empty) answered = !!await this.hearServer();
        else if (c.running && !starting) await this.letSleep();
        const events = eventsHere(this.env) ? [await this.eventsFeed().feed()] : [];
        return serverView(this.history, {
            running: c.running, starting, answered, size: SIZE, colo: await dataCentre(),
            feeds: [...this.weather.feeds.values(), ...events], commit: (await this.history.starts()).at(-1)?.commit ?? '',
        }, since);
    }

    /** Asks the running server for its minutes, for a load test with where its time goes. Whether it answered. */
    private async hearServer(steps = false): Promise<ServerStats | null> {
        const asked = Date.now();
        const s = await this.history.hear(asked, steps);
        if (s) this.quiet.heard(asked, s.emptyMs);
        return s;
    }

    /** For a load test: how the running server is doing; null when it doesn't run or answer. */
    async stats(): Promise<ServerStats | null> {
        await this.arrive();
        const s = this.ctx.container!.running ? await this.hearServer(true) : null;
        return s && { ...s, rows: [] };
    }

    /** Stops a server nobody has used for SLEEP_MS: the rounds are kept first, as before a deploy. */
    private async letSleep(): Promise<void> {
        const c = this.ctx.container!;
        const slept = await this.quiet.sleep(Date.now, {
            save: () => this.keepAll(),
            ask: async () => {
                const s = await this.history.hear(Date.now());
                await this.history.keep();
                return s?.emptyMs ?? null;
            },
            stop: () => this.stop('sleep'),
        }).catch((e: Error) => { console.error(`letting the server sleep failed: ${e.message}`); return false; });
        if (slept) console.log(`server: nobody for ${SLEEP_MS / 60_000} min, stopped${c.running ? ' (still running)' : ''}`);
    }

    /** What outlives the server: the rounds being played (gameSave.ts), and the trains as they run
     *  (trainKeep.ts): last, so they are as fresh as can be. */
    private async keepAll(): Promise<void> {
        await this.keepGames().catch((e: Error) => { console.error(`keeping the rounds failed: ${e.message}`); return false; });
        await keepTrains(this.keeper()).catch((e: Error) => { console.error(`keeping the trains failed: ${e.message}`); return false; });
    }

    /** why this object is stopping the container itself */
    private stopped: 'version' | 'secret' | 'sleep' | undefined;

    private async stop(why: 'version' | 'secret' | 'sleep'): Promise<void> {
        const c = this.ctx.container!;
        // a load test's players leave first (a server nobody uses has none). Its leader asks this object
        // back whether they have gone (`stats`), so this is bounded: the stop never waits for the test
        if (why !== 'sleep' && this.env.LOAD) await Promise.race([loadLeader(this.env).halt().catch((e: Error) => console.error(`stopping the load test failed: ${e.message}`)), new Promise((ok) => setTimeout(ok, 5000))]);
        this.stopped = why;
        this.run = null;
        await c.destroy();
        for (let i = 0; i < 40 && c.running; i++) await new Promise((ok) => setTimeout(ok, 250));
    }

    /** Notes when the container stops by itself, and its exit code. */
    private watch(): void {
        if (this.run) return;
        const run = this.run = {};
        const over = async (code: number | null) => {
            if (this.run !== run) return;   // we stopped it (`stop`)
            this.run = null;
            console.log(`server: the container stopped by itself (exit code ${code ?? 'unknown'})`);
            await this.history.ended(Date.now(), code, this.quiet.drowsy(Date.now()));
        };
        this.ctx.waitUntil(this.ctx.container!.monitor().then(() => over(0), (e: { exitCode?: number }) => over(e.exitCode ?? null)).catch((e: Error) => console.error(`noting the stop failed: ${e.message}`)));
    }

    /** The I/O of keeping the rounds over a restart (gameSave.ts): orders to the running server, this object's storage. */
    private keeper(): KeeperIo {
        const storage = this.ctx.storage;
        const key = this.env.JOIN_KEY!;
        return {
            order: async (o, body) => {
                const c = this.ctx.container!;
                if (!c.running) return null;
                try {
                    const headers = { [ORDER_HEADER]: await signOrder(o, key, Math.floor(Date.now() / 1000)) };
                    const r = await c.getTcpPort(PORT).fetch(`http://container${ORDERS_PATH}`, { method: 'POST', headers, body });
                    return { status: r.status, text: await r.text() };
                } catch (e) {
                    console.error(`order ${o.act} failed: ${(e as Error).message}`);
                    return null;
                }
            },
            sign: (text) => signSave(text, key),
            get: (k) => storage.get<string>(k),
            put: (k, v) => storage.put(k, v),
            delete: async (k) => { await storage.delete(k); },
        };
    }

    /** An alarm at `at` unless one comes sooner (the rounds, the server's minutes and the events' pictures share it). */
    private async wake(at: number) {
        const now = await this.ctx.storage.getAlarm();
        if (now === null || at < now) await this.ctx.storage.setAlarm(at);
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
        await this.wake(Date.now() + IMAGE_GAP_MS);
        return new Response(JSON.stringify(board), { headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }

    /** The next picture of the events' list, and the rounds being played kept (gameSave.ts); then
     *  the next alarm while either wants one. */
    override async alarm() {
        if (this.retired || (!this.isNew && TOWN.home !== null && (await this.ctx.storage.get(RETIRED_KEY)) !== undefined)) return;
        const now = Date.now();
        // nextPicture keeps its own pace: early calls only say how long to wait
        const wait = eventsHere(this.env) ? await this.eventsFeed().nextPicture(now) : null;
        let next = wait === null ? null : now + wait;
        if (this.roundsAt !== null && now >= this.roundsAt) {
            const playing = accountsOn(this.env) && (await this.keepGames());
            this.roundsAt = playing ? now + SAVE_EVERY_MS : null;
        }
        if (this.statsAt !== null && now >= this.statsAt) {
            // once more after the last one has left, then not until somebody comes
            const on = this.ctx.container!.running && !this.quiet.empty && (await this.hearServer());
            if (on) await this.history.keep();
            this.statsAt = this.ctx.container!.running && !this.quiet.empty ? now + KEEP_EVERY_MS : null;
        }
        for (const at of [this.roundsAt, this.statsAt]) if (at !== null) next = next === null ? at : Math.min(next, at);
        if (next !== null) await this.ctx.storage.setAlarm(next);
    }

    private async start() {
        const c = this.ctx.container!;
        await this.quiet.ready();
        // A running container keeps the image and environment it started with: restart it when
        // the deployed server build or the secret changed since. Without this a deploy that
        // changes the server never reaches players while anyone stays connected. Only a SHA-256
        // fingerprint is stored, never the key.
        // a new JOIN_KEY restarts the server too: everyone reconnects with a token under the new key
        const keys = accountsOn(this.env) ? this.env.JOIN_KEY! : '';
        const fp = await fingerprint(`${this.env.SERVER_BUILD ?? ''}\n${this.env.TRAFIKVERKET_API_KEY ?? ''}\n${this.env.TRAFIKLAB_RT_KEY ?? ''}\n${this.env.EVENTS_ICS_URL ?? ''}\n${this.env.EVENTS_SOURCE ?? ''}\n${keys}\n${this.env.NAME_BLOCKLIST ?? ''}\n${membersOn(this.env) ? 'members' : ''}\n${this.env.BUSES_IN_TRAFFIC ?? ''}`);
        if (c.running && (await this.ctx.storage.get<string>('keyFingerprint')) !== fp) {
            // the rounds being played go to the new server (gameSave.ts)
            if (accountsOn(this.env)) {
                if (await this.hearServer()) await this.history.keep().catch((e: Error) => console.error(`keeping the minutes failed: ${e.message}`));
                await this.keepAll();
            }
            const build = await this.ctx.storage.get<string>('serverBuild');
            await this.stop(build === this.env.SERVER_BUILD ? 'secret' : 'version');
        }
        if (!c.running) {
            // written down before it starts: it may take longer to answer than this call waits (handOver.ts)
            if (accountsOn(this.env)) await oweHandOver(this.keeper(), Date.now());
            await this.ctx.storage.put({ keyFingerprint: fp, serverBuild: this.env.SERVER_BUILD ?? '' });
            await this.history.started(Date.now(), this.env.COMMIT ?? '', this.stopped).catch((e: Error) => console.error(`noting the start failed: ${e.message}`));
            this.stopped = undefined;
            const env: Record<string, string> = {};
            if (this.env.TRAFIKVERKET_API_KEY) env.TRAFIKVERKET_API_KEY = this.env.TRAFIKVERKET_API_KEY;
            if (this.env.TRAFIKLAB_RT_KEY) env.TRAFIKLAB_RT_KEY = this.env.TRAFIKLAB_RT_KEY;
            if (this.env.EVENTS_ICS_URL) env.EVENTS_ICS_URL = this.env.EVENTS_ICS_URL;
            if (this.env.EVENTS_SOURCE) env.EVENTS_SOURCE = this.env.EVENTS_SOURCE;
            if (this.env.BUSES_IN_TRAFFIC) env.BUSES_IN_TRAFFIC = this.env.BUSES_IN_TRAFFIC;
            if (this.env.NAME_BLOCKLIST) env.NAME_BLOCKLIST = this.env.NAME_BLOCKLIST;
            // join tokens: only with the database too, or nobody could get a token to join with
            if (accountsOn(this.env)) {
                env.JOIN_KEY = this.env.JOIN_KEY!;
                if (membersOn(this.env)) env[MEMBERS_ONLY_SETTING] = '1';
            } else {
                warnAccountsOff(this.env);
            }
            // internet: Trafikverket and Trafiklab APIs
            c.start({ image: c.images.base, instance: SIZE, enableInternet: true, env });
        }
        this.watch();
        // sleep when nobody is connected for a while (billing stops while asleep)
        await c.setInactivityTimeout(SLEEP_MS);
        // wait until the server answers
        for (let i = 0; i < 60; i++) {
            try {
                const r = await c.getTcpPort(PORT).fetch('http://container/health');
                if (r.ok) {
                    // a new server: the rounds the one before it played go on, the trains run as they ran and
                    // the day's calls to Trafiklab count on (handOver.ts), before anybody's connection reaches it
                    if (accountsOn(this.env)) {
                        const n = await handOver(this.keeper(), Date.now());
                        if (n) console.log(`games: ${n} round(s) handed to the new server`);
                    }
                    return;
                }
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

/** This isolate's data centre, from Cloudflare's trace. */
let colo: string | null = null;
async function dataCentre(): Promise<string | null> {
    // at most 2 s (releases wait on /health); a failure is asked again next time. The answer is kept,
    // not the promise: another request can't wait for it (schema.ts)
    colo ??= await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(2000) }).then((t) => t.text()).then((t) => /^colo=([A-Z]{3})$/m.exec(t)?.[1] ?? null).catch(() => null);
    return colo;
}

/** The group chat's word filter (the private list), made once per isolate. */
let words: WordFilter | null = null;

export default {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        const url = new URL(request.url);
        if (url.hostname === 'www.elmhood.com') {
            url.hostname = 'elmhood.com';
            return Response.redirect(url.toString(), 301);
        }
        if (url.pathname.startsWith(API_ROUTE.slice(0, -1))) return api(request, env);
        if (url.pathname === PRIVACY_ROUTE) return privacy(env);
        if (url.pathname.startsWith(SONGS_ROUTE.slice(0, -1))) return song(request, env, ctx);
        if (url.pathname.startsWith(FOLK_ROUTE.slice(0, -1))) return folk(request, env);
        if (url.pathname === NOTES_PATH) return town(env).fetch(await withPoster(request, env));
        if (url.pathname === '/health') {
            // which commit is live, by this Worker itself (the object may still be the one before): tools/scripts/release.ts
            const r = await town(env).fetch(request), headers = new Headers(r.headers);
            headers.set('x-elmhood-commit', env.COMMIT ?? '');
            return new Response(r.body, { status: r.status, headers });
        }
        if (GAME_PATHS.has(url.pathname) || WORKER_PATHS.has(url.pathname)) return town(env).fetch(request);
        return env.ASSETS.fetch(request);
    },
    /** once a day (wrangler.jsonc `triggers`) */
    async scheduled(_event: ScheduledController, env: Env): Promise<void> {
        if (!accountsOn(env)) return;
        await ensureSchema(env.DB!);
        await forgetOld(env.DB!, Math.floor(Date.now() / 1000));
        await ensureFriendsSchema(env.DB!);
        await forgetFriends(env.DB!, Math.floor(Date.now() / 1000));
        await forgetGroups(env.DB!, Math.floor(Date.now() / 1000));
        await ensureDotsSchema(env.DB!);
        await forgetDots(env.DB!, Math.floor(Date.now() / 1000));
        await ensureFoundSchema(env.DB!);
        await forgetFound(env.DB!);
        await ensureGraffitiSchema(env.DB!);
        await forgetTags(env.DB!, Math.floor(Date.now() / 1000));
        await ensureDevelopSchema(env.DB!);
        await forgetTasks(env.DB!);
    },
} satisfies ExportedHandler<Env>;
