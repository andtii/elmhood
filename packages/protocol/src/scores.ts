// The shared top lists (AGENTS.md "Arcade" and "Games at a board"), the same on every device: the best
// scores of each arcade machine's game, and of the games whose score the game server works out itself
// (SERVER_LISTS: bowling, basket), which come from it alone (`takeResults`), never from a page. Each
// game has two: the last 90 days, and this week (from Monday 00:00 in Älmhult). GET lists them; POST, by a player with a session, puts a score in: a guest's
// too, unless accounts can be made here (members.ts), when the lists are the members' alone. The name is the player's own, never what the page sends. One entry per player
// and game (their best), the ten best per game, none older than 90 days. Pure but for its store:
// the Worker's Durable Object storage on elmhood.com, a git-ignored file in dev.
import { jsonReply, notOurs } from './api.ts';
import { bannedText, cookieValue, isBanned, SESSION_COOKIE, type PlayerStore } from './accounts.ts';
import { sha256Hex, type PlayerKind } from './jointoken.ts';
import { GUEST_CODE, TOP_MEMBERS } from './members.ts';
import { swedishWeek } from './civil.ts';
import { LIST_BASKET, LIST_BOWLING, LIST_BOWLING_BUMPERS, type GameResult } from './games.ts';

export const SCORES_PATH = '/api/scores';

export const SCORE = {
    /** entries kept per game */
    keep: 10,
    /** no score above this (a game over a long evening stays well under it) */
    max: 9_999_999,
    /** an entry goes after this long (s) */
    keepS: 90 * 24 * 3600,
    /** one score per player this often (ms), and so many an hour */
    gapMs: 8_000,
    perHour: 60,
};

/** The games a score may be for: the arcade's (apps/client/src/arcade/games/index.ts, which a test checks). */
export const ARCADE_GAMES: readonly string[] = ['ralsrusch', 'tegelkross', 'vandskivan', 'algen', 'sparvaxel', 'luftpuck', 'rullboll', 'anga', 'mockeln', 'platta', 'dart'];
/** The games out in town whose page sends its own score, like the arcade's: fishing off a jetty (apps/client/src/fiske/), the outdoor gym (gym/). */
export const TOWN_GAMES: readonly string[] = ['fiske', 'utegym'];
/** Every game a page may send a score for. */
export const PAGE_GAMES: readonly string[] = [...ARCADE_GAMES, ...TOWN_GAMES];

/** The lists only the game server fills, and the most each can hold: 300 is ten-pin's perfect series,
 *  30 is ten threes. A page's POST for one of these is refused as an unknown game. */
export const SERVER_LISTS: Record<string, number> = { [LIST_BOWLING]: 300, [LIST_BOWLING_BUMPERS]: 300, [LIST_BASKET]: 30 };

/**
 * How fast each game can score, at most: `first` points at once, then `perS` for every second of
 * play, and never more than `cap` (a game that can't go on for ever). The page sends how long the
 * game lasted, and a score above this is refused: it can't stop somebody who fakes both, but a
 * pasted 9 999 999 no longer tops a list. Measured with each game's demo player and with random
 * presses, then made about five times as generous; games.test.ts checks those players stay under
 * half of it all through a game.
 */
export const SCORE_PACE: Record<string, { first: number; perS: number; cap?: number }> = {
    ralsrusch: { first: 2_000, perS: 400 },           // 1.2 of distance a second at most, and the bonuses
    tegelkross: { first: 1_000, perS: 100 },
    vandskivan: { first: 4_000, perS: 600 },
    algen: { first: 3_000, perS: 3_000, cap: 200_000 }, // 10 × length a berry, on 15 × 18 cells
    sparvaxel: { first: 1_000, perS: 100 },
    luftpuck: { first: 500, perS: 100 },
    rullboll: { first: 1_000, perS: 150 },
    anga: { first: 30_000, perS: 5_000 },
    mockeln: { first: 30_000, perS: 5_000 },
    platta: { first: 80_000, perS: 15_000 },
    dart: { first: 300, perS: 120 },                  // Poängjakt: 60 a dart at most, a dart takes over a second
    fiske: { first: 200, perS: 60, cap: 4_000 },       // a pike (80) every 3.5 s at most, in a minute
    utegym: { first: 100, perS: 22, cap: 2_600 },      // some 1 000 in a perfect pass of two minutes
};
/** No game is longer than this (ms). */
export const PLAY_MAX_MS = 3 * 3_600_000;

/** The most `game` can have scored after `ms` of play. */
export function paceLimit(game: string, ms: number): number {
    const p = SCORE_PACE[game];
    if (!p) return 0;
    return Math.min(p.cap ?? SCORE.max, SCORE.max, Math.floor(p.first + (p.perS * Math.max(0, ms)) / 1000));
}

/** `kind`: whose it is (entries from before it was kept have none, and count as a guest's) */
export type TopEntry = { pid: string; name: string; score: number; at: number; kind?: PlayerKind };
/** GET: every game's list (`top`: 90 days, `week`: since Monday). POST: the same, and where the new score came (1.., 0: not on the list). */
export type ScoresReply = { top: TopLists; week: TopLists; place?: number };
export type TopLists = Record<string, TopEntry[]>;
/** A game's list of the week is kept beside its long one, under this and its id. */
const WEEK = 'week:';
/** POST: the score, and how long its game was played (ms). */
export type NewScore = { game: string; score: number; ms: number };

/** `list` with `e` in it: one entry per player (their best), best first, the earlier first on a tie. */
export function mergeTop(list: TopEntry[], e: TopEntry, keep = SCORE.keep): TopEntry[] {
    const mine = list.find((x) => x.pid === e.pid);
    if (mine && mine.score >= e.score) return list.map((x) => (x.pid === e.pid ? { ...x, name: e.name } : x));
    return [...list.filter((x) => x.pid !== e.pid), e].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, keep);
}

/** The lists without entries older than SCORE.keepS (the week's: than the week), and with `members` without the guests' too. */
export function fresh(top: TopLists, sec: number, members = false): TopLists {
    const out: TopLists = {};
    const monday = swedishWeek(sec * 1000) / 1000;
    for (const [g, list] of Object.entries(top)) {
        const l = list.filter((e) => (g.startsWith(WEEK) ? e.at >= monday : sec - e.at < SCORE.keepS) && (!members || e.kind === 'account'));
        if (l.length) out[g] = l;
    }
    return out;
}

/** The keys `game`'s two lists are kept under. */
export const listKeys = (game: string): string[] => [game, WEEK + game];

/** `game`'s two lists (of `rows`, by listKeys) with `e` in them. */
export function withScore(rows: TopLists, game: string, e: TopEntry, sec: number, members = false): TopLists {
    return fresh(Object.fromEntries(listKeys(game).map((k) => [k, mergeTop(fresh({ [k]: rows[k] ?? [] }, sec, members)[k] ?? [], e)])), sec, members);
}

/** What the game server told (gameSave.ts) into the lists of `rows`: only those that changed. Told
 *  again it changes nothing. With `members` a guest's stays out, as in every list. */
export function takeResults(rows: TopLists, results: GameResult[], sec: number, members = false): TopLists {
    const out: TopLists = {};
    for (const r of results) {
        const most = Object.hasOwn(SERVER_LISTS, r.game) ? SERVER_LISTS[r.game]! : 0;
        if (!r.pid || !Number.isInteger(r.score) || r.score < 1 || r.score > most || (members && r.guest)) continue;
        const e: TopEntry = { pid: r.pid, name: r.name, score: r.score, at: Math.floor(r.at), kind: r.guest ? 'guest' : 'account' };
        for (const [k, list] of Object.entries(withScore({ ...rows, ...out }, r.game, e, sec, members))) {
            if (JSON.stringify(list) !== JSON.stringify(out[k] ?? rows[k])) out[k] = list;
        }
    }
    return out;
}

/** The lists of `rows` that `pid` is on, without them: only those that changed (a player who is gone). */
export function withoutPlayer(rows: TopLists, pid: string): TopLists {
    return Object.fromEntries(Object.entries(rows).filter(([, list]) => list.some((e) => e.pid === pid)).map(([k, list]) => [k, list.filter((e) => e.pid !== pid)]));
}

/** Recent scores per player, for the rate limit (memory: a restart forgets it, which is fine). */
export class ScoreLimiter {
    private seen = new Map<string, number[]>();
    take(pid: string, now: number): boolean {
        const list = (this.seen.get(pid) ?? []).filter((t) => now - t < 3_600_000);
        const ok = list.length < SCORE.perHour && !(list.length && now - list[list.length - 1]! < SCORE.gapMs);
        if (ok) list.push(now);
        this.seen.set(pid, list);
        if (this.seen.size > 5000) for (const k of [...this.seen.keys()].slice(0, 1000)) this.seen.delete(k);
        return ok;
    }
}

/** Where the lists live (`all`: each under its listKeys). `add` merges (mergeTop) and returns the game's new list, or null when the
 *  player sends scores too often; it is one place (a Durable Object), so two at once don't race. */
export interface ScoreStore {
    all(sec: number, members?: boolean): Promise<TopLists>;
    add(game: string, e: TopEntry, now: number, members?: boolean): Promise<TopEntry[] | null>;
    /** takes a player who is gone off every list; nothing told of them later is taken either */
    forget(pid: string): Promise<void>;
}

/** The lists in memory (the tests; the dev middleware saves `rows`). */
export function memoryScoreStore(rows: TopLists = {}) {
    const limiter = new ScoreLimiter();
    const gone = new Set<string>();
    const store = {
        rows,
        /** what the game server told (takeResults) */
        hear(results: GameResult[], sec: number, members = false) {
            Object.assign(store.rows, takeResults(store.rows, results.filter((r) => !gone.has(r.pid)), sec, members));
        },
        async forget(pid: string) {
            gone.add(pid);
            Object.assign(store.rows, withoutPlayer(store.rows, pid));
        },
        async all(sec: number, members = false) { return fresh(store.rows, sec, members); },
        async add(game: string, e: TopEntry, now: number, members = false) {
            if (!limiter.take(e.pid, now)) return null;
            const sec = Math.floor(now / 1000);
            store.rows = { ...fresh(store.rows, sec, members), ...withScore(store.rows, game, e, sec, members) };
            return store.rows[game]!;
        },
    };
    return store;
}

/** `pid`'s own rows, for the download of everything we have on them (signin.ts). */
export async function scoresOf(store: Pick<ScoreStore, 'all'>, pid: string, sec: number) {
    const mine = (lists: TopLists) => Object.entries(lists).flatMap(([game, list]) => list.filter((e) => e.pid === pid).map(({ name, score, at }) => ({ game, name, score, at })));
    const { top, week } = reply(await store.all(sec));
    return { days90: mine(top), week: mine(week) };
}

/** The store's lists as the reply has them: the long ones and the week's. */
function reply(rows: TopLists): ScoresReply {
    const r: ScoresReply = { top: {}, week: {} };
    for (const [k, list] of Object.entries(rows)) {
        if (k.startsWith(WEEK)) r.week[k.slice(WEEK.length)] = list;
        else r.top[k] = list;
    }
    return r;
}

/** The whole `/api/scores` API. */
export async function handleScores(req: Request, players: PlayerStore, store: ScoreStore, cfg: { contact?: string; members?: boolean } = {}, now = Date.now()): Promise<Response> {
    const sec = Math.floor(now / 1000), members = !!cfg.members;
    if (req.method === 'GET') return jsonReply(reply(await store.all(sec, members)));
    if (req.method !== 'POST') return jsonReply({ error: 'Fel metod.' }, 405);
    const bad = notOurs(req);
    if (bad) return bad;
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const p = secret ? await players.bySession(await sha256Hex(secret)) : null;
    if (!p) return jsonReply({ error: 'Inte inloggad. Ladda om sidan.' }, 401);
    if (isBanned(p, sec)) return jsonReply({ error: bannedText(p, cfg.contact) }, 403);
    if (members && p.kind !== 'account') return jsonReply({ error: TOP_MEMBERS, code: GUEST_CODE }, 403);
    const raw = await req.text();
    if (raw.length > 512) return jsonReply({ error: 'För stor.' }, 413);
    let b: Partial<NewScore>;
    try { b = JSON.parse(raw) as Partial<NewScore>; } catch { return jsonReply({ error: 'Trasig förfrågan.' }, 400); }
    if (!b || typeof b.game !== 'string' || !PAGE_GAMES.includes(b.game)) return jsonReply({ error: 'Okänt spel.' }, 400);
    if (typeof b.score !== 'number' || !Number.isInteger(b.score) || b.score < 1 || b.score > SCORE.max) return jsonReply({ error: 'Trasig poäng.' }, 400);
    if (typeof b.ms !== 'number' || !Number.isInteger(b.ms) || b.ms < 0 || b.ms > PLAY_MAX_MS) return jsonReply({ error: 'Trasig speltid.' }, 400);
    if (b.score > paceLimit(b.game, b.ms)) return jsonReply({ error: 'Poängen går inte ihop med speltiden.' }, 422);
    const list = await store.add(b.game, { pid: p.pid, name: p.name, score: b.score, at: sec, kind: p.kind }, now, members);
    if (!list) return jsonReply({ error: 'Vänta en stund.' }, 429);
    const i = list.findIndex((e) => e.pid === p.pid && e.score === b.score);
    return jsonReply({ ...reply(await store.all(sec, members)), place: i + 1 } satisfies ScoresReply);
}
