// Reading Älmhults kommun's calendar page for GET /events on elmhood.com, where the Worker's
// Durable Object answers /events itself (deploy/cloudflare/src/worker.ts): the game server's
// container can't reach www.almhult.se (its connections time out), the Worker's fetch can. The
// Velt server reads the page the same way for `pnpm dev` (server/src/events.velt); both use
// eventsRules.ts and almhult.ts, and follow these rules:
//
//   - only what robots.txt allows (read again once a day, obeyed);
//   - the list at most every SITE_REFRESH_MS, and only while someone asked in the last IDLE_MS;
//     failures wait SITE_REFRESH_MS, doubling to SITE_MAX_BACKOFF_MS;
//   - pictures one at a time, IMAGE_GAP_MS apart, at most IMAGES_PER_ROUND a refresh, only while
//     someone is looking; kept until their event leaves the list;
//   - only real events: when the calendar can't be read the board says so (`down`, no events),
//     after keeping the last good list for KEEP_MS.
//
// `EventsFeed` is the whole of it with its I/O passed in (fetch, a key-value store, the clock),
// tested in eventsFeed.test.ts without the network.
import { parseList, itemIdOf, robotsAllows, ALMHULT_SITE, ALMHULT_LIST, USER_AGENT, type AlmhultItem } from './almhult.ts';
import type { Feed } from './serverStats.ts';
import { upcoming, EVENTS_PATH, type EventBoard } from './events.ts';
import { afterFailure, imageType, loadingBoard, siteBackoff, siteBoard, IDLE_MS, IMAGE_GAP_MS, IMAGE_MAX_BYTES, IMAGES_MAX_BYTES, IMAGES_PER_ROUND, PAGE_MAX_BYTES, ROBOTS_MS, SITE_REFRESH_MS } from './eventsRules.ts';

export * from './eventsRules.ts';

export type Picture = { type: string; bytes: Uint8Array };

/** What the feed keeps between requests (a Durable Object may be evicted at any time). */
export type FeedState = {
    board: EventBoard;
    due: number;                       // when the list may be read next
    fails: number;
    robotsAt: number;                  // when robots.txt was read (-Infinity: never)
    asked: number;                     // when someone last asked for /events
    paths: [string, string][];         // listed events' pictures: [Cruncho id, path on the site], soonest first
    held: [string, number][];          // pictures in the store: [id, bytes]
    queue: string[];                   // pictures to fetch this round
    nextPicture: number;
};

export type FeedStore = {
    get<T>(key: string): Promise<T | undefined>;
    put(key: string, value: unknown): Promise<void>;
    delete(key: string): Promise<void>;
};

export type FeedIO = {
    fetch: (url: string, init: { headers: Record<string, string> }) => Promise<Response>;
    store: FeedStore;
};

const STATE = 'events:state', ROBOTS = 'events:robots', PIC = 'events:pic:';

export class EventsFeed {
    private state: FeedState | null = null;
    private robots = '';
    private refreshing: Promise<void> | null = null;

    private io: FeedIO;
    constructor(io: FeedIO) { this.io = io; }

    private async load(now: number): Promise<FeedState> {
        if (this.state) return this.state;
        const s = await this.io.store.get<FeedState>(STATE);
        this.robots = (await this.io.store.get<string>(ROBOTS)) ?? '';
        this.state = s ?? { board: loadingBoard(now), due: 0, fails: 0, robotsAt: -Infinity, asked: 0, paths: [], held: [], queue: [], nextPicture: 0 };
        return this.state;
    }

    /** How the calendar has answered, for the admin page; reads nothing. */
    async feed(now = Date.now()): Promise<Feed> {
        const s = await this.load(now);
        return { name: 'Evenemangen', ok: s.board.source === 'live' ? s.board.updated : 0, failed: s.fails, tried: s.due && s.due - siteBackoff(s.fails) };
    }

    private save() { return this.io.store.put(STATE, this.state); }

    private get(url: string, accept: string) {
        return this.io.fetch(url, { headers: { accept, 'user-agent': USER_AGENT } });
    }

    /**
     * The reply to GET /events at `now`. Counts as someone asking; starts a refresh when one is
     * due (in the background, `later`, except the very first, which the reply waits for).
     */
    async board(now: number, later: (p: Promise<unknown>) => void): Promise<EventBoard> {
        const s = await this.load(now);
        s.asked = now;
        if (now >= s.due && !this.refreshing) {
            this.refreshing = this.refresh(now).finally(() => { this.refreshing = null; });
            if (s.board.source === 'loading') await this.refreshing;
            else later(this.refreshing);
        } else if (s.board.source === 'loading' && this.refreshing) await this.refreshing;
        else later(this.save());
        const b = s.board;
        const held = new Set(s.held.map(([id]) => id));
        const events = (b.source === 'live' ? upcoming(b.events, now) : b.events)
            .map((e) => ({ ...e, image: held.has(itemIdOf(e.id)) ? `${EVENTS_PATH}?img=${itemIdOf(e.id)}` : '' }));
        return { ...b, now, events };
    }

    /** Read robots.txt (daily) and the list now; whatever happens, the state says when to try again. */
    async refresh(now: number): Promise<void> {
        const s = await this.load(now);
        try {
            if (now - s.robotsAt >= ROBOTS_MS) {
                const r = await this.get(`${ALMHULT_SITE}/robots.txt`, 'text/plain');
                const text = await r.text();
                if (r.status === 404 || r.status === 410) this.robots = '';
                else if (!r.ok) throw new Error(`robots.txt: HTTP ${r.status}`);
                else this.robots = text;
                s.robotsAt = now;
                await this.io.store.put(ROBOTS, this.robots);
            }
            if (!robotsAllows(this.robots, ALMHULT_LIST)) throw new Error('robots.txt does not allow the calendar page');
            const res = await this.get(ALMHULT_SITE + ALMHULT_LIST, 'text/html');
            const html = await res.text();
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            if (html.length > PAGE_MAX_BYTES) throw new Error(`too large (${html.length} bytes)`);
            s.board = siteBoard(html, now);
            await this.listed(parseList(html));
            s.fails = 0;
            s.due = now + SITE_REFRESH_MS;
        } catch (e) {
            s.fails += 1;
            s.board = afterFailure(s.board, now, (e as Error).message);
            s.due = now + siteBackoff(s.fails);
        }
        await this.save();
    }

    /** A new list: where its pictures are, which to fetch, and the pictures of events gone dropped. */
    private async listed(items: AlmhultItem[]) {
        const s = this.state!;
        const paths = new Map<string, string>();
        for (const it of items) if (it.image && !paths.has(it.id)) paths.set(it.id, it.image);
        for (const [id] of s.held) if (!paths.has(id)) await this.io.store.delete(PIC + id);
        s.held = s.held.filter(([id]) => paths.has(id));
        s.paths = [...paths];
        const held = new Set(s.held.map(([id]) => id));
        s.queue = s.paths.filter(([id]) => !held.has(id)).slice(0, IMAGES_PER_ROUND).map(([id]) => id);
    }

    /**
     * Fetch the next picture in the queue if it is time and someone is looking. Returns when to
     * call again (ms from now), or null when nothing is left to do this round.
     */
    async nextPicture(now: number): Promise<number | null> {
        const s = await this.load(now);
        if (s.queue.length === 0 || now - s.asked >= IDLE_MS) return null;
        if (now < s.nextPicture) return s.nextPicture - now;
        const id = s.queue.shift()!;
        s.nextPicture = now + IMAGE_GAP_MS;
        const path = new Map(s.paths).get(id) ?? '';
        if (path && robotsAllows(this.robots, path) && !s.held.some(([h]) => h === id)) {
            try {
                const r = await this.get(ALMHULT_SITE + path, 'image/webp,image/jpeg,image/png');
                const bytes = new Uint8Array(await r.arrayBuffer());
                const type = imageType(bytes);
                const total = s.held.reduce((a, [, n]) => a + n, 0);
                if (r.ok && type && bytes.length <= IMAGE_MAX_BYTES && total + bytes.length <= IMAGES_MAX_BYTES) {
                    await this.io.store.put(PIC + id, { type, bytes });
                    s.held.push([id, bytes.length]);
                }
            } catch (e) {
                void e;                    // a picture that fails waits for the next round
            }
        }
        await this.save();
        return s.queue.length > 0 ? IMAGE_GAP_MS : null;
    }

    /** A picture we hold, for GET /events?img=<id>. */
    async picture(id: string): Promise<Picture | null> {
        const s = await this.load(Date.now());
        if (!s.held.some(([h]) => h === id)) return null;
        return (await this.io.store.get<Picture>(PIC + id)) ?? null;
    }
}
