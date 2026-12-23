// Hälsningstavlan: a greeting on Stortorget for one day (a wedding anniversary, a birthday). An
// admin writes it on the admin page (#halsning: apps/client/src/halsning/HalsningAdmin.tsx), with a
// photo if they like; on its day every player sees it on a giant billboard in the east end of the
// square, with fireworks and planes towing a banner if chosen (apps/client/src/halsning/). The whole
// `/api/greeting` API, shared by the Worker (D1 and the private R2 bucket of the photo jobs,
// deploy/cloudflare/src/greeting.ts) and the dev middleware (apps/client/vite.config.ts, files).
//
// The photo never goes in git: it lives in the bucket, is answered to anybody only on its day, and
// is deleted with its greeting the day after (any request cleans up what is past), or at once with
// "Radera" on the admin page.
//
//   GET    /api/greeting               today's greeting (Swedish time): { greeting: Greeting | null }
//   GET    /api/greeting/photo         today's photo (a JPEG), 404 if none
//   GET    /api/greeting/all           admin: every greeting from today on, soonest first: { me, greetings }
//   GET    /api/greeting/<day>/photo   admin: that day's photo
//   PUT    /api/greeting/<day>         admin: its text (GreetingText as JSON): { greeting }
//   PUT    /api/greeting/<day>/photo   admin: its photo (a JPEG): { greeting }
//   DELETE /api/greeting/<day>/photo   admin: the photo only
//   DELETE /api/greeting/<day>         admin: the greeting and its photo
import { jsonReply, sameOrigin } from './api.ts';
import { staffOf } from './admin.ts';
import type { AccountStore } from './signin.ts';

export const GREETING_PATH = '/api/greeting';

export const GREETING = {
    /** a JPEG this large at most; the page scales a photo down to `longSide` first */
    maxBytes: 3 * 1024 * 1024,
    longSide: 1600,
    maxTitle: 40, maxBig: 12, maxNames: 40, maxBanner: 60,
    /** this many days ahead at most */
    aheadDays: 400,
} as const;

/** What an admin writes. */
export type GreetingText = {
    /** "Grattis på bröllopsdagen" */
    title: string;
    /** the big middle line, "37 år" */
    big: string;
    /** "Ronnie & Itte" */
    names: string;
    /** what the planes' banners say; empty: no planes */
    banner: string;
    fireworks: boolean;
};
export type Greeting = GreetingText & {
    /** its day, YYYY-MM-DD, Swedish time */
    day: string;
    /** whether it has a photo, and a number that changes with it (for the address, so a new photo isn't cached) */
    photo: boolean; v: number;
    by: string;
    /** ms since epoch, last changed */
    at: number;
};

export interface GreetingStore {
    all(): Promise<Greeting[]>;
    get(day: string): Promise<Greeting | null>;
    save(g: Greeting): Promise<void>;
    remove(day: string): Promise<void>;
    putPhoto(day: string, jpeg: ArrayBuffer): Promise<void>;
    photo(day: string): Promise<ArrayBuffer | ReadableStream | null>;
    removePhoto(day: string): Promise<void>;
}

/** Who may write greetings: an admin's name, or the refusal. */
export type GreetingAdmin = (req: Request, now: number) => Promise<string | Response>;
/** Admins, signed in with a passkey as for /api/admin (admin.ts `staffOf`). `now` in ms. */
export const greetingAdmin = (store: Pick<AccountStore, 'session'>): GreetingAdmin => async (req, now) => {
    const s = await staffOf(req, store, Math.floor(now / 1000));
    if (s instanceof Response) return s;
    return s.me.role === 'admin' ? s.me.name : refuse('Hälsningstavlan är bara för admins.', 403);
};

const sv = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The date (YYYY-MM-DD) in Sweden at `ms`. */
export const swedishDay = (ms: number) => sv.format(ms);

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Whether `s` is a real date, YYYY-MM-DD. */
export function isDay(s: string): boolean {
    const m = DAY.exec(s);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
    return d.toISOString().slice(0, 10) === s;
}
const dayMs = (s: string) => Date.parse(`${s}T12:00:00Z`);

/** Text on one line without control characters or characters that turn text round, at most `max` characters. */
const line = (s: unknown, max: number) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim()].slice(0, max).join('');

/** A greeting's text from a request body, or null when it isn't one (it needs a title or a big line). */
export function cleanText(body: unknown): GreetingText | null {
    const b = (body ?? {}) as Partial<GreetingText>;
    const t: GreetingText = {
        title: line(b.title, GREETING.maxTitle), big: line(b.big, GREETING.maxBig), names: line(b.names, GREETING.maxNames),
        banner: line(b.banner, GREETING.maxBanner), fireworks: b.fireworks === true,
    };
    return t.title || t.big ? t : null;
}

const isJpeg = (b: ArrayBuffer) => { const a = new Uint8Array(b, 0, Math.min(3, b.byteLength)); return a[0] === 0xff && a[1] === 0xd8 && a[2] === 0xff; };
const refuse = (error: string, status: number, code?: 'sign-in') => jsonReply({ error, ...(code ? { code } : {}) }, status);
const jpegReply = (b: ArrayBuffer | ReadableStream, cache: string) => new Response(b, { headers: { 'content-type': 'image/jpeg', 'cache-control': cache } });

/** Removes every greeting before today, with its photo. */
export async function cleanUp(store: GreetingStore, now: number): Promise<void> {
    const today = swedishDay(now);
    for (const g of await store.all()) if (g.day < today) { await store.removePhoto(g.day); await store.remove(g.day); }
}

/** The whole of /api/greeting. `store` null: not set up on this server; `admin` absent: nobody may write. */
export async function handleGreeting(req: Request, store: GreetingStore | null, now = Date.now(), admin?: GreetingAdmin): Promise<Response> {
    const url = new URL(req.url);
    const parts = url.pathname.slice(GREETING_PATH.length).split('/').filter(Boolean);
    const m = req.method, today = swedishDay(now);
    // what everybody sees: today's greeting and its photo
    if (m === 'GET' && parts.length === 0) {
        if (!store) return jsonReply({ greeting: null });
        await cleanUp(store, now);
        return jsonReply({ greeting: await store.get(today) }, 200, { 'cache-control': 'public, max-age=60' });
    }
    if (m === 'GET' && parts.length === 1 && parts[0] === 'photo') {
        const g = store ? await store.get(today) : null;
        const b = g?.photo ? await store!.photo(today) : null;
        return b ? jpegReply(b, 'public, max-age=600') : refuse('Inget foto idag.', 404);
    }
    // the rest is the admins'
    if (!store) return refuse('Hälsningstavlan är inte uppsatt på den här servern.', 503);
    const who = admin ? await admin(req, now) : refuse('Logga in med din passkey.', 401, 'sign-in');
    if (who instanceof Response) return who;
    if (m !== 'GET' && !sameOrigin(req)) return refuse('Fel ursprung.', 403);
    if (m === 'GET' && parts.length === 1 && parts[0] === 'all') {
        await cleanUp(store, now);
        return jsonReply({ me: who, greetings: (await store.all()).sort((a, b) => a.day.localeCompare(b.day)) });
    }
    const day = parts[0] ?? '';
    if (!isDay(day)) return refuse('Finns inte.', 404);
    if (day < today) return refuse('Den dagen har redan varit.', 400);
    if (dayMs(day) - dayMs(today) > GREETING.aheadDays * 86_400_000) return refuse('Så långt fram går inte.', 400);
    const had = await store.get(day);
    if (parts.length === 1) {
        if (m === 'PUT') {
            let body: unknown;
            try { body = await req.json(); } catch { return refuse('Fel format.', 400); }
            const text = cleanText(body);
            if (!text) return refuse('Skriv en rubrik eller en stor rad.', 400);
            const g: Greeting = { ...text, day, photo: had?.photo ?? false, v: had?.v ?? 0, by: who, at: now };
            await store.save(g);
            return jsonReply({ greeting: g });
        }
        if (m === 'DELETE') { await store.removePhoto(day); await store.remove(day); return jsonReply({ ok: true }); }
    }
    if (parts.length === 2 && parts[1] === 'photo') {
        if (m === 'GET') { const b = had?.photo ? await store.photo(day) : null; return b ? jpegReply(b, 'no-store') : refuse('Inget foto.', 404); }
        if (!had) return refuse('Spara texten först.', 404);
        if (m === 'PUT') {
            const b = await req.arrayBuffer();
            if (b.byteLength > GREETING.maxBytes) return refuse('Fotot är för stort.', 413);
            if (!isJpeg(b)) return refuse('Det är ingen JPEG.', 400);
            await store.putPhoto(day, b);
            const g: Greeting = { ...had, photo: true, v: had.v + 1, by: who, at: now };
            await store.save(g);
            return jsonReply({ greeting: g });
        }
        if (m === 'DELETE') {
            await store.removePhoto(day);
            const g: Greeting = { ...had, photo: false, by: who, at: now };
            await store.save(g);
            return jsonReply({ greeting: g });
        }
    }
    return refuse('Finns inte.', 404);
}

/** Greetings in memory (tests), or in files (dev) through `files`. */
export function memoryGreetingStore(rows: Greeting[] = [], files?: {
    put(day: string, b: ArrayBuffer): void; get(day: string): ArrayBuffer | null; remove(day: string): void; saved(rows: Greeting[]): void;
}): GreetingStore & { rows: Map<string, Greeting>; jpegs: Map<string, ArrayBuffer> } {
    const map = new Map(rows.map((g) => [g.day, g])), jpegs = new Map<string, ArrayBuffer>();
    const saved = () => files?.saved([...map.values()]);
    return {
        rows: map, jpegs,
        all: async () => [...map.values()],
        get: async (d) => map.get(d) ?? null,
        save: async (g) => { map.set(g.day, g); saved(); },
        remove: async (d) => { map.delete(d); saved(); },
        putPhoto: async (d, b) => { if (files) files.put(d, b); else jpegs.set(d, b); },
        photo: async (d) => (files ? files.get(d) : jpegs.get(d) ?? null),
        removePhoto: async (d) => { if (files) files.remove(d); else jpegs.delete(d); },
    };
}
