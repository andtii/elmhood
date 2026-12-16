// The Worker's side of how the game server is doing (serverStats.ts), for the admin page. The
// Durable Object asks the running server for its minutes every KEEP_EVERY_MS while it is in use,
// keeps a day of them, notes every start and why, and answers the page: also while the server
// sleeps, without waking it or keeping it awake. Pure but for its I/O, which the Worker passes in
// (deploy/cloudflare/src/worker.ts), tested on made-up I/O.
import { sized } from './containerSize.ts';
import type { KeeperIo } from './gameSave.ts';
import { sampleOf, strains, type Feed, type ServerStats } from './serverStats.ts';

/** How often (ms) the minutes are fetched while the server is in use; it keeps an hour itself. */
export const KEEP_EVERY_MS = 5 * 60_000;
/** Nobody connected for this long (ms): the server may sleep. */
export const SLEEP_MS = 10 * 60_000;
const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Storage: the minutes by the hour (so one small value changes at a time), what was last heard
 *  (without its minutes), the hours there are, and the starts. */
const ROWS_KEY = (hour: number) => `stats:${hour}`, LAST_KEY = 'stats', STARTS_KEY = 'starts', ENDED_KEY = 'ended';
const STARTS_KEPT = 40;

/** Why the server started. version: a new one was deployed; secret: a key changed; sleep: it had
 *  slept; crash: it had stopped by itself, with `code`; unknown: nobody saw it stop. */
export type StartWhy = 'version' | 'secret' | 'sleep' | 'crash' | 'unknown';
export type Start = { at: number; why: StartWhy; code: number | null; commit: string };
type Last = { at: number; stats: ServerStats; hours: number[] };

/** What the page is told. `state` and `why` (Swedish) by the rule in `strains`. */
export type ServerView = {
    state: 'good' | 'strained' | 'down' | 'starting' | 'asleep';
    why: string[];
    /** when the server last said something of itself (epoch ms), null: never */
    heard: number | null;
    /** the rest is as it was then; `rows` are those after the page's `since` */
    stats: ServerStats | null;
    /** the Worker's own sources */
    feeds: Feed[];
    starts: Start[];
    /** the version that runs, and the container's size as the Worker asks for it */
    commit: string;
    size: string;
    /** where the Durable Object stands, a data centre's code */
    colo: string | null;
};

const read = <T>(text: string | undefined): T | null => {
    try { return text === undefined ? null : JSON.parse(text) as T; } catch { return null; }
};

/** The minutes after `since` (epoch ms), with `steps` where the time has gone too (loadSteps.ts), or null: no answer. */
async function ask(io: Pick<KeeperIo, 'order'>, since: number, steps: boolean): Promise<ServerStats | null> {
    const r = await io.order(steps ? { act: 'stats', since, steps } : { act: 'stats', since });
    const s = r?.status === 200 ? read<ServerStats>(r.text) : null;
    return s && Array.isArray(s.now) && Array.isArray(s.rows) ? s : null;
}

/** The day's history in the Durable Object's storage, and the last answer. */
export class ServerHistory {
    private last: Last | null | undefined;
    private rows: number[][] = [];
    private io: KeeperIo;
    private size: string;
    /** `size`: the container's, for the limits the server doesn't see. */
    constructor(io: KeeperIo, size = '') { this.io = io; this.size = size; }

    private async load(): Promise<Last | null> {
        if (this.last !== undefined) return this.last;
        const last = read<Last>(await this.io.get(LAST_KEY));
        const rows: number[][] = [];
        for (const h of last?.hours ?? []) rows.push(...(read<number[][]>(await this.io.get(ROWS_KEY(h))) ?? []));
        // (two callers may both get here: the same values)
        // (the oldest hour is kept whole)
        this.rows = rows.filter((r) => r[0]! > (last?.at ?? 0) - DAY);
        this.last = last;
        return last;
    }

    /** Asks the running server; its new minutes join the day's, in memory. Null: no answer. */
    async hear(now: number, steps = false): Promise<ServerStats | null> {
        await this.load();
        const said = await ask(this.io, this.rows.at(-1)?.[0] ?? 0, steps);
        if (!said) return null;
        const s = sized(said, this.size);
        const newest = this.rows.at(-1)?.[0] ?? 0;
        this.rows = [...this.rows, ...s.rows.filter((r) => r[0]! > newest)].filter((r) => r[0]! > now - DAY);
        this.last = { at: now, stats: { ...s, rows: [], steps: undefined }, hours: this.last?.hours ?? [] };
        return s;
    }

    /** Writes what has been heard: the hours that have got new minutes, and the last answer. */
    async keep(): Promise<void> {
        const last = await this.load();
        if (!last) return;
        const by = new Map<number, number[][]>();
        for (const r of this.rows) { const h = Math.floor(r[0]! / HOUR); by.set(h, [...(by.get(h) ?? []), r]); }
        // the newest kept hour may have grown; older ones are as they were
        const newest = last.hours.at(-1) ?? -1;
        for (const [h, rows] of by) if (h >= newest) await this.io.put(ROWS_KEY(h), JSON.stringify(rows));
        for (const h of last.hours) if (!by.has(h)) await this.io.delete(ROWS_KEY(h));
        last.hours = [...by.keys()];
        await this.io.put(LAST_KEY, JSON.stringify(last));
    }

    async told(since: number): Promise<{ at: number; stats: ServerStats } | null> {
        const last = await this.load();
        return last && { at: last.at, stats: { ...last.stats, rows: this.rows.filter((r) => r[0]! > since) } };
    }

    /** The container stopped by itself, with this exit code (null: none was told). */
    async ended(now: number, code: number | null, quiet: boolean): Promise<void> {
        await this.io.put(ENDED_KEY, JSON.stringify({ at: now, code, quiet }));
    }

    /** The server starts. `why` is given when the Worker stopped it itself. */
    async started(now: number, commit: string, why?: 'version' | 'secret' | 'sleep'): Promise<void> {
        const end = read<{ code: number | null; quiet: boolean }>(await this.io.get(ENDED_KEY)), last = await this.load();
        // nobody saw it stop, and nobody was connected when last heard of: it fell asleep
        const empty = !!last && last.stats.emptyMs >= 0;
        const reason: StartWhy = why ?? (end ? (end.quiet ? 'sleep' : end.code ? 'crash' : 'unknown') : empty ? 'sleep' : 'unknown');
        const starts = [...await this.starts(), { at: now, why: reason, code: reason === 'crash' ? end!.code : null, commit }].slice(-STARTS_KEPT);
        await this.io.put(STARTS_KEY, JSON.stringify(starts));
        if (end) await this.io.delete(ENDED_KEY);
    }

    /** It stopped by itself with somebody in town, and hasn't started since: the exit code. */
    async crashed(): Promise<{ code: number | null } | null> {
        const end = read<{ code: number | null; quiet: boolean }>(await this.io.get(ENDED_KEY));
        return end && !end.quiet ? { code: end.code } : null;
    }

    async starts(): Promise<Start[]> {
        return read<Start[]>(await this.io.get(STARTS_KEY)) ?? [];
    }
}

/**
 * Whether anybody uses the server, so that looking at it never keeps it awake. Every way in passes
 * the Durable Object (`enter`, then `leave` once the server has answered), so when the server has
 * said that nobody is connected and nothing has come since, nobody is: it isn't asked again. When
 * that has lasted SLEEP_MS and somebody looks, it is stopped here, as Cloudflare's own timer would
 * have: what resets that timer isn't promised anywhere, and looking might.
 */
export class Quiet {
    private coming = 0;
    private used: number;
    /** since when nobody is connected, null: somebody may be */
    private from: number | null = null;
    private stopping: Promise<void> | null = null;
    constructor(now: number) { this.used = now; }

    enter(now: number) { this.coming++; this.used = now; this.from = null; }
    leave(now: number) { this.coming--; this.used = now; }
    /** nobody for so long that a server which stopped now most likely fell asleep */
    drowsy(now: number): boolean { return this.from !== null && now - this.used >= SLEEP_MS * 0.9; }
    get empty(): boolean { return this.from !== null; }

    /** The server's answer to a question put at `asked`: `emptyMs` as in ServerStats. */
    heard(asked: number, emptyMs: number) {
        if (this.coming === 0 && this.used <= asked) this.from = emptyMs < 0 ? null : asked - emptyMs;
    }

    private due(now: number): boolean {
        return this.coming === 0 && this.from !== null && now - this.from >= SLEEP_MS && now - this.used >= SLEEP_MS;
    }

    /** Lets the server sleep if its time has come. `save`: what outlives it, first. `ask`: how long nobody
     *  has been connected (ms, -1: somebody is, null: no answer), once more before `stop`, as what it said
     *  last may be ten minutes old; only an empty server that says so is stopped. Somebody who comes
     *  meanwhile is let in: before `stop` it isn't stopped after all, after it they wait (`ready`) and
     *  the server starts again for them. */
    async sleep(clock: () => number, io: { save: () => Promise<unknown>; ask: () => Promise<number | null>; stop: () => Promise<void> }): Promise<boolean> {
        if (this.stopping || !this.due(clock())) return false;
        await io.save();
        const asked = clock(), emptyMs = await io.ask();
        if (emptyMs === null || emptyMs < SLEEP_MS) {
            if (emptyMs !== null) this.heard(asked, emptyMs);
            return false;
        }
        if (this.stopping || !this.due(clock())) return false;
        this.stopping = io.stop().finally(() => { this.stopping = null; });
        await this.stopping;
        return true;
    }

    /** Resolves when no stop is under way: whoever comes in waits for it before the server is looked at. */
    async ready(): Promise<void> {
        await this.stopping?.catch(() => { /* it runs on, or is gone: the start sees which */ });
    }
}

/** What the Durable Object knows about its container when somebody looks. */
export type Standing = { running: boolean; starting: boolean; answered: boolean; feeds: Feed[]; commit: string; size: string; colo: string | null };

export async function serverView(h: ServerHistory, s: Standing, since: number): Promise<ServerView> {
    const last = await h.told(since);
    const rest = { heard: last?.at ?? null, stats: last?.stats ?? null, feeds: s.feeds, starts: await h.starts(), commit: s.commit, size: s.size, colo: s.colo };
    const crash = s.running ? null : await h.crashed();
    if (crash) return { state: 'down', why: [`Servern stannade av sig själv${crash.code === null ? '' : ` (kod ${crash.code})`}. Den startar igen när någon kommer.`], ...rest };
    if (!s.running) return { state: 'asleep', why: ['Ingen är inne, så servern sover. Den vaknar när någon kommer.'], ...rest };
    if (s.starting) return { state: 'starting', why: ['Servern startar.'], ...rest };
    if (!s.answered || !last) return { state: 'down', why: ['Servern är i gång men svarar inte.'], ...rest };
    const why = strains(sampleOf(last.stats.now), last.stats.memLimit, [...last.stats.feeds, ...s.feeds]);
    return { state: why.length ? 'strained' : 'good', why, ...rest };
}
