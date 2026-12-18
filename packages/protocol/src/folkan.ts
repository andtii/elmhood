// Folkets Hus' programme (folketshusalmhult.se): the films ("På duken") and the stage ("På scenen")
// for the posters on the house (tile +1_+2). The site has no feed, but its start page carries the
// whole programme as data for its own list (`var vueData_sessions={...}`), so that is read: one
// page, no HTML to scrape. The programme is planned months ahead, so it is read at most once a
// week, by our server for everyone (the Worker's Durable Object on elmhood.com, a Vite middleware in
// dev), and only after someone asked. robots.txt is read with it and obeyed. The posters' pictures
// (the ones the site shows) are fetched by the same server, each once, one at a time, and served from
// it (`/folkan?img=<id>`): no browser ever asks the site.

export const FOLKAN_PATH = '/folkan';
export const FOLKAN_PAGE = 'https://folketshusalmhult.se/';
export const FOLKAN_ROBOTS = 'https://folketshusalmhult.se/robots.txt';
/** Who asks: the game, with a link to it. Nobody's name or address. */
export const FOLKAN_AGENT = 'ElmhoodBot/1.0 (+https://elmhood.com)';

import { fromSwedish } from './events.ts';

const HOUR = 3600000;
const DAY = 24 * HOUR;
/** A good read holds this long before the next one (the programme is planned months ahead). */
export const FOLKAN_FRESH = 7 * DAY;
/** After a failed read: wait this long, doubling, up to FOLKAN_MAX_WAIT. */
export const FOLKAN_FIRST_WAIT = HOUR;
export const FOLKAN_MAX_WAIT = DAY;
/** The last good programme is shown this long after it was read, then nothing (the plain sign). */
export const FOLKAN_KEEP = 21 * DAY;
/** The reply holds the shows from now (less a show's first two hours) to this far ahead. */
export const FOLKAN_AHEAD = 7 * DAY;
const TITLE_MAX = 80;
const LABEL_MAX = 40;
const SHOWS_MAX = 200;

export type FolkanKind = 'film' | 'scen';
export type FolkanShow = {
    kind: FolkanKind;
    title: string;
    /** when it starts (ms) */
    at: number;
    /** the site's own tag on it ("Svenskt tal!", "Premiär!"), may be empty */
    label: string;
    /** its page on the site */
    url: string;
    /** the site's id of the film or the show (one picture each), 0 if none */
    id: number;
    /** the site's picture of it (https), kept by the server; never in a reply */
    src?: string;
    /** in a reply: its picture on our server (`/folkan?img=<id>`), once the server holds it */
    image?: string;
};
/** `live`: read; `loading`: not read yet; `down`: can't be read (or too old). `more`: pictures are on their way. */
export type FolkanReply = { shows: FolkanShow[]; source: 'live' | 'loading' | 'down'; read: number; link: string; more?: boolean };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const WEEKDAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];

/**
 * "torsdag 17 dec" + "19:00" -> the moment. The site gives no year: the one that puts the date
 * nearest to `now` (the list runs a few months ahead), and whose weekday agrees when the name is given.
 */
export function showTime(date: string, time: string, now: number): number | null {
    const parts = date.trim().toLowerCase().split(/\s+/);
    if (parts.length < 2) return null;
    const mon = MONTHS.indexOf(parts[parts.length - 1].slice(0, 3));
    const day = Number(parts[parts.length - 2]);
    const wd = parts.length >= 3 ? WEEKDAYS.indexOf(parts[0]) : -1;
    const hm = time.trim().split(/[:.]/);
    const h = Number(hm[0]), min = Number(hm[1] ?? 0);
    if (mon < 0 || !Number.isInteger(day) || day < 1 || day > 31 || !(h >= 0 && h < 24) || !(min >= 0 && min < 60)) return null;
    const year = new Date(now).getUTCFullYear();
    let best: number | null = null;
    for (const y of [year - 1, year, year + 1]) {
        const local = Date.UTC(y, mon, day, h, min);
        if (new Date(local).getUTCDate() !== day) continue;                // 31 feb
        if (wd >= 0 && new Date(local).getUTCDay() !== wd) continue;
        const at = fromSwedish(local);
        if (best === null || Math.abs(at - now) < Math.abs(best - now)) best = at;
    }
    return best;
}

// ---- reading the page ----

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/** Text from the site: tags out (<br> as a space), entities in, control characters out, one line, capped. */
export function plain(s: unknown, max: number): string {
    if (typeof s !== 'string') return '';
    let t = s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '');
    t = t.replace(/&(#?\w+);/g, (m, e: string) => ENTITIES[e.toLowerCase()] ?? (e[0] === '#' ? String.fromCodePoint(Number(e.slice(1)) || 32) : m));
    // eslint-disable-next-line no-control-regex
    t = t.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, ' ').replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** The object literal that starts at `from` (a `{`): to its matching `}`, strings skipped. */
function objectAt(text: string, from: number): string | null {
    let depth = 0, str = false;
    for (let i = from; i < text.length; i++) {
        const c = text[i];
        if (str) {
            if (c === '\\') i++;
            else if (c === '"') str = false;
        } else if (c === '"') str = true;
        else if (c === '{') depth++;
        else if (c === '}' && --depth === 0) return text.slice(from, i + 1);
    }
    return null;
}

/**
 * The programme on the site's start page, in time order. Throws when the page has no programme
 * (the site changed: fix this against a new fixture).
 */
export function parseFolkan(html: string, now: number): FolkanShow[] {
    const mark = html.indexOf('vueData_sessions');
    const start = mark < 0 ? -1 : html.indexOf('{', mark);
    const json = start < 0 ? null : objectAt(html, start);
    if (!json) throw new Error('folkan: no programme on the page');
    const data = JSON.parse(json) as { sessions?: unknown; filmPageRelUrl?: { nonFriendly?: unknown } };
    if (!Array.isArray(data.sessions)) throw new Error('folkan: no sessions');
    const rel = typeof data.filmPageRelUrl?.nonFriendly === 'string' && data.filmPageRelUrl.nonFriendly.startsWith('?') ? data.filmPageRelUrl.nonFriendly : '?pg=19';
    const shows: FolkanShow[] = [];
    for (const s of data.sessions as Record<string, unknown>[]) {
        if (!s || typeof s !== 'object') continue;
        const kind: FolkanKind | null = s.f_event_type_id === 1 ? 'film' : s.f_event_type_id === 2 ? 'scen' : null;
        const title = plain(s.f_title, TITLE_MAX);
        const at = typeof s.f_date === 'string' && typeof s.f_time === 'string' ? showTime(s.f_date, s.f_time, now) : null;
        if (!kind || !title || at === null) continue;
        const n = Number(s.f_id), id = Number.isInteger(n) && n > 0 ? n : 0;
        const src = typeof s.f_graphic_url === 'string' && s.f_graphic_url.startsWith('https://') && s.f_graphic_url.length < 400 ? s.f_graphic_url : '';
        shows.push({ kind, title, at, label: plain(s.f_label, LABEL_MAX), url: id ? `${FOLKAN_PAGE}${rel}&film=${id}` : FOLKAN_PAGE, id, ...(src && id ? { src } : {}) });
    }
    shows.sort((a, b) => a.at - b.at || a.title.localeCompare(b.title));
    return shows.slice(0, SHOWS_MAX);
}

/** Does robots.txt let everybody (`*`) or us read `path`? Only Disallow lines, longest match wins over Allow. */
export function robotsAllow(robots: string, path: string): boolean {
    let mine = false, any = false, groupStarted = false;
    let allow = -1, disallow = -1;
    for (const raw of robots.split('\n')) {
        const line = raw.replace(/#.*/, '').trim();
        const i = line.indexOf(':');
        if (i < 0) continue;
        const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
        if (key === 'user-agent') {
            if (groupStarted) { mine = false; groupStarted = false; }
            const ua = val.toLowerCase();
            if (ua === '*' || ua.startsWith('elmhoodbot')) { mine = true; any = true; }
        } else if (key === 'allow' || key === 'disallow') {
            groupStarted = true;
            if (!mine || !val || !path.startsWith(val.replace(/\*$/, ''))) continue;
            if (key === 'allow') allow = Math.max(allow, val.length);
            else disallow = Math.max(disallow, val.length);
        } else groupStarted = groupStarted || key !== 'sitemap';
    }
    return !any || disallow < 0 || allow >= disallow;
}

/** The shows of the coming week at `now`: a show stays on for two hours after it starts. */
export function comingWeek(shows: FolkanShow[], now: number): FolkanShow[] {
    return shows.filter((s) => s.at > now - 2 * HOUR && s.at < now + FOLKAN_AHEAD);
}

// ---- the cache everybody shares ----

/** A picture: at most this large (the site's are 80 kB..1.7 MB), and these kinds only. */
export const FOLKAN_IMG_MAX = 2_000_000;
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** Pictures are fetched for the shows this far ahead, one per request, at least this far apart. */
export const FOLKAN_IMG_AHEAD = 14 * DAY;
export const FOLKAN_IMG_GAP = 2000;
/** A picture that failed is tried again after this long. */
const IMG_RETRY = 12 * HOUR;
/** A stored value holds at most 128 KiB in a Durable Object: a picture is kept in parts. */
const PART = 120_000;

type Stored = { shows: FolkanShow[]; read: number };
type ImgMeta = { type: string; parts: number };
/** Where the feed keeps things: the Durable Object's storage on elmhood.com, memory in dev. */
export type FolkanStore = {
    get: <T>(key: string) => Promise<T | undefined>;
    put: (key: string, value: unknown) => Promise<void>;
    delete: (key: string) => Promise<void>;
};
export type FolkanIo = {
    fetch: (url: string, init?: RequestInit) => Promise<Response>;
    store?: FolkanStore;
    clock?: () => number;
};

export function memoryStore(): FolkanStore {
    const m = new Map<string, unknown>();
    return {
        get: async <T>(k: string) => m.get(k) as T | undefined,
        put: async (k, v) => { m.set(k, v); },
        delete: async (k) => { m.delete(k); },
    };
}

/** The programme for everyone: read on demand at most once a week, kept, backed off on failures;
 *  the pictures of the coming shows fetched one at a time and kept until their show is gone. */
export class FolkanFeed {
    private shows: FolkanShow[] = [];
    private read = 0;
    private next = 0;
    private wait = FOLKAN_FIRST_WAIT;
    private loaded = false;
    private tried = false;
    private pending: Promise<void> | null = null;
    /** ids of the pictures held, and when a failed one may be tried again */
    private held = new Set<number>();
    private failed = new Map<number, number>();
    private lastImg = -Infinity;
    private readonly io: FolkanIo;
    private readonly store: FolkanStore;
    private readonly clock: () => number;

    constructor(io: FolkanIo) {
        this.io = io;
        this.store = io.store ?? memoryStore();
        this.clock = io.clock ?? Date.now;
    }

    private async load() {
        this.loaded = true;
        try {
            const v = await this.store.get<Stored>('folkan');
            if (v && Array.isArray(v.shows) && typeof v.read === 'number') {
                this.shows = v.shows;
                this.read = v.read;
                this.next = v.read + FOLKAN_FRESH;
            }
            const ids = await this.store.get<number[]>('folkan-img');
            if (Array.isArray(ids)) this.held = new Set(ids);
        } catch { /* nothing kept: read the site */ }
    }

    private async refresh(now: number) {
        this.tried = true;
        const headers = { 'user-agent': FOLKAN_AGENT, accept: 'text/html,text/plain' };
        try {
            const robots = await this.io.fetch(FOLKAN_ROBOTS, { headers, signal: AbortSignal.timeout(15_000) });
            // no robots.txt (404) means no rules; a robots.txt that says no stops us
            if (robots.ok && !robotsAllow(await robots.text(), '/')) throw new Error('robots.txt disallows the start page');
            const res = await this.io.fetch(FOLKAN_PAGE, { headers, signal: AbortSignal.timeout(20_000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const shows = parseFolkan(await res.text(), now);
            this.shows = shows;
            this.read = now;
            this.next = now + FOLKAN_FRESH;
            this.wait = FOLKAN_FIRST_WAIT;
            await this.store.put('folkan', { shows, read: now } satisfies Stored);
            await this.forget();
        } catch (e) {
            this.next = now + this.wait;
            this.wait = Math.min(FOLKAN_MAX_WAIT, this.wait * 2);
            console.warn(`folkan: ${(e as Error).message}`);
        }
    }

    /** Pictures whose show has left the programme go. */
    private async forget() {
        const ids = new Set(this.shows.map((s) => s.id));
        for (const id of [...this.held]) {
            if (ids.has(id)) continue;
            const meta = await this.store.get<ImgMeta>(`folkan-img:${id}`);
            for (let i = 0; i < (meta?.parts ?? 0); i++) await this.store.delete(`folkan-img:${id}:${i}`);
            await this.store.delete(`folkan-img:${id}`);
            this.held.delete(id);
        }
        await this.store.put('folkan-img', [...this.held]);
    }

    /** The coming shows' pictures not held yet (one per film or show, the soonest first). */
    private wanted(now: number): FolkanShow[] {
        const out = new Map<number, FolkanShow>();
        for (const s of this.shows) {
            if (!s.src || !s.id || this.held.has(s.id) || out.has(s.id)) continue;
            if (s.at < now - 2 * HOUR || s.at > now + FOLKAN_IMG_AHEAD) continue;
            if ((this.failed.get(s.id) ?? 0) > now) continue;
            out.set(s.id, s);
        }
        return [...out.values()];
    }

    /** Fetch one missing picture, if the last was long enough ago. */
    private async onePicture(now: number) {
        const s = this.wanted(now)[0];
        if (!s || now - this.lastImg < FOLKAN_IMG_GAP) return;
        this.lastImg = now;
        try {
            const res = await this.io.fetch(s.src!, { headers: { 'user-agent': FOLKAN_AGENT, accept: IMG_TYPES.join(',') }, signal: AbortSignal.timeout(20_000) });
            const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
            if (!res.ok || !IMG_TYPES.includes(type)) throw new Error(`picture ${res.status} ${type}`);
            const bytes = new Uint8Array(await res.arrayBuffer());
            if (!bytes.length || bytes.length > FOLKAN_IMG_MAX) throw new Error(`picture of ${bytes.length} bytes`);
            const parts = Math.ceil(bytes.length / PART);
            for (let i = 0; i < parts; i++) await this.store.put(`folkan-img:${s.id}:${i}`, bytes.slice(i * PART, (i + 1) * PART));
            await this.store.put(`folkan-img:${s.id}`, { type, parts } satisfies ImgMeta);
            this.held.add(s.id);
            await this.store.put('folkan-img', [...this.held]);
        } catch (e) {
            this.failed.set(s.id, now + IMG_RETRY);
            console.warn(`folkan: ${(e as Error).message}`);
        }
    }

    /** What GET /folkan answers. */
    async body(): Promise<FolkanReply> {
        if (!this.loaded) await (this.pending ??= this.load().finally(() => { this.pending = null; }));
        const now = this.clock();
        if (now >= this.next) await (this.pending ??= this.refresh(now).finally(() => { this.pending = null; }));
        const fresh = this.read > 0 && now - this.read <= FOLKAN_KEEP;
        if (fresh) await (this.pending ??= this.onePicture(now).finally(() => { this.pending = null; }));
        const shows = fresh ? comingWeek(this.shows, now).map(({ src: _, ...s }) => (this.held.has(s.id) ? { ...s, image: `${FOLKAN_PATH}?img=${s.id}` } : s)) : [];
        return {
            shows,
            source: fresh ? 'live' : this.tried ? 'down' : 'loading',
            read: this.read,
            link: FOLKAN_PAGE,
            ...(fresh && this.wanted(now).length ? { more: true } : {}),
        };
    }

    /** A picture the feed holds, or null. */
    async picture(id: number): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> {
        if (!this.loaded) await (this.pending ??= this.load().finally(() => { this.pending = null; }));
        if (!this.held.has(id)) return null;
        const meta = await this.store.get<ImgMeta>(`folkan-img:${id}`);
        if (!meta) return null;
        const parts: Uint8Array[] = [];
        for (let i = 0; i < meta.parts; i++) {
            const p = await this.store.get<Uint8Array>(`folkan-img:${id}:${i}`);
            if (!p) return null;
            parts.push(new Uint8Array(p));
        }
        const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
        let at = 0;
        for (const p of parts) { bytes.set(p, at); at += p.length; }
        return { type: meta.type, bytes };
    }

    /** GET /folkan, or GET /folkan?img=<id>: a picture (a week's cache), 404 when not held. */
    async reply(url = FOLKAN_PATH): Promise<Response> {
        const img = new URL(url, 'http://x').searchParams.get('img');
        const cors = { 'access-control-allow-origin': '*' };
        if (img !== null) {
            const pic = /^\d{1,9}$/.test(img) ? await this.picture(Number(img)) : null;
            if (!pic) return new Response('no such picture', { status: 404, headers: cors });
            return new Response(pic.bytes, { headers: { ...cors, 'content-type': pic.type, 'cache-control': 'public, max-age=604800' } });
        }
        return new Response(JSON.stringify(await this.body()), {
            headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600' },
        });
    }
}
