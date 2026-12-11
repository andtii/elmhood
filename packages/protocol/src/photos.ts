// Photo jobs: photos an admin takes of the real town (apps/client/src/foto/, elmhood.com/foto/) and
// an agent builds from (`pnpm photos`). The whole `/api/photos` API, shared by the Worker (D1 and
// R2, deploy/cloudflare/src/photos.ts) and the dev middleware (apps/client/vite.config.ts, files).
//
// The photos show people's homes and the repository is public: they are only ever answered to an
// admin (an account signed in with a passkey, the same rule as /api/admin: admin.ts) or to the
// agents' key, and never go in git.
//
//   GET    /api/photos/jobs               every job, newest first: { me, jobs }
//   POST   /api/photos/jobs               a new job (NewJob): { job }; the same `key` again gives the same job
//   GET    /api/photos/jobs/<id>          { job, photos }
//   PATCH  /api/photos/jobs/<id>          { note?, state?, pr? }: { job }
//   DELETE /api/photos/jobs/<id>          the job and its photos
//   PUT    /api/photos/jobs/<id>/<photo>  a JPEG, its PhotoMeta as JSON in x-photo; again: no change
//   GET    /api/photos/jobs/<id>/<photo>  the JPEG
//   DELETE /api/photos/jobs/<id>/<photo>
//
// The page (/foto/) asks with the admin's session cookie; `pnpm photos` (tools/scripts/photos.ts)
// with `Authorization: Bearer <key>`, a key only for that, from `set-up-photos.sh agent-key`.
import { sameOrigin } from './accounts.ts';
import { sha256Hex } from './jointoken.ts';

export const PHOTOS_PATH = '/api/photos';

export const PHOTO = {
    /** a JPEG this large at most */
    maxBytes: 6 * 1024 * 1024,
    /** photos are scaled down to this on their long side before they are sent */
    longSide: 3000,
    /** a round of eighteen holes fits */
    perJob: 200,
    maxStop: 40,
    maxNote: 2000,
    maxLabel: 80,
} as const;

/** `open`: for an agent to take; `done`: built. */
export type JobState = 'open' | 'done';
const STATES: readonly string[] = ['open', 'done'];

/** Where a photo was taken and which way it looks, as the phone knew it. */
export type PhotoPose = {
    /** world metres, and how sure (m) */
    x?: number; z?: number; acc?: number;
    /** compass bearing (degrees from north, clockwise) and degrees above the horizon */
    bearing?: number; pitch?: number;
};

export type PhotoMeta = PhotoPose & {
    /** when it was taken (ms since epoch) */
    at: number;
    w: number; h: number;
    /** the side of the building it shows (photoview.ts `sidesOf`), null when not known */
    side: number | null;
    /** `camera`: taken on the page; `file`: picked from the device's pictures (no pose) */
    src: 'camera' | 'file';
    /** on a round (a walk photographed stop by stop): which stop, "Hål 3", and what it shows, "Korg" */
    stop?: string; what?: string;
};
export type Photo = PhotoMeta & { id: string; job: number; by: string; bytes: number };

/** POST /api/photos/jobs */
export type NewJob = {
    /** the page's own id for it, so a retry doesn't make two */
    key: string;
    /** the building it is about (OSM id), or null: the place at (x, z) */
    building: string | null;
    x: number; z: number;
    /** what people call it: an address, or "nära …" */
    label: string;
    note: string;
};
export type PhotoJob = NewJob & {
    id: number;
    by: string;
    /** ms since epoch */
    at: number;
    state: JobState;
    /** the pull request that built it */
    pr?: number;
    /** how many photos it has */
    photos: number;
};

export type JobsReply = { me: string; jobs: PhotoJob[] };
export type JobReply = { job: PhotoJob; photos: Photo[] };

/** Where jobs and photos live: D1 and R2 in production, files in dev, memory in tests. A job's
 *  `photos` count is the store's to fill in. */
export interface PhotoStore {
    /** the name the agents' key with this sha256 was made for, or null */
    agent(keyHash: string): Promise<string | null>;
    jobs(): Promise<PhotoJob[]>;
    job(id: number): Promise<PhotoJob | null>;
    /** the job made with this key, made now if there is none */
    create(j: Omit<PhotoJob, 'id' | 'photos'>): Promise<PhotoJob>;
    save(j: PhotoJob): Promise<void>;
    remove(id: number): Promise<void>;
    photosOf(job: number): Promise<Photo[]>;
    photo(id: string): Promise<Photo | null>;
    put(p: Photo, jpeg: ArrayBuffer): Promise<void>;
    jpeg(p: Photo): Promise<ArrayBuffer | ReadableStream | null>;
    removePhoto(p: Photo): Promise<void>;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const refuse = (error: string, status: number, code?: 'sign-in') => json({ error, ...(code ? { code } : {}) }, status);

const num = (v: unknown, lo: number, hi: number): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined;

/** Text without control characters or characters that turn text round, at most `max` characters. */
const tidy = (s: unknown, max: number) => [...String(s ?? '').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f​‎‏‪-‮⁦-⁩]/g, '').trim()].slice(0, max).join('');

const JOB_KEY = /^[a-z0-9]{8,40}$/;
const PHOTO_ID = /^[a-z0-9]{8,40}$/;
/** OSM ids, with the pipeline's suffixes for a building it split (r123.0, n5b, w12:2:r1167) */
const BUILDING = /^[nwr]\d{1,15}(?:[.:]?[a-z0-9]{1,8}){0,3}$/;
const BEARER = /^Bearer ([A-Za-z0-9_-]{16,64})$/;

/** A new job from a request body, or null when it isn't one. */
export function cleanJob(body: unknown): NewJob | null {
    const b = (body ?? {}) as Partial<NewJob>;
    const x = num(b.x, -1e5, 1e5), z = num(b.z, -1e5, 1e5);
    if (x === undefined || z === undefined || typeof b.key !== 'string' || !JOB_KEY.test(b.key)) return null;
    if (b.building != null && !(typeof b.building === 'string' && BUILDING.test(b.building))) return null;
    return {
        key: b.key, building: b.building ?? null, x, z,
        label: tidy(b.label, PHOTO.maxLabel).replace(/\s+/g, ' ') || 'Plats utan namn',
        note: tidy(b.note, PHOTO.maxNote),
    };
}

/** A photo's facts from its x-photo header, or null when they aren't. */
export function cleanMeta(header: string | null): PhotoMeta | null {
    let m: Partial<PhotoMeta>;
    try { m = (JSON.parse(header ?? '') ?? {}) as Partial<PhotoMeta>; } catch { return null; }
    const at = num(m.at, 0, 4e12), w = num(m.w, 1, 20000), h = num(m.h, 1, 20000);
    if (at === undefined || w === undefined || h === undefined) return null;
    const out: PhotoMeta = { at, w, h, side: num(m.side, 0, 3) ?? null, src: m.src === 'file' ? 'file' : 'camera' };
    const x = num(m.x, -1e5, 1e5), z = num(m.z, -1e5, 1e5);
    if (x !== undefined && z !== undefined) { out.x = x; out.z = z; out.acc = num(m.acc, 0, 1e5) ?? 50; }
    const bearing = num(m.bearing, 0, 360), pitch = num(m.pitch, -90, 90);
    if (bearing !== undefined) out.bearing = bearing;
    if (pitch !== undefined) out.pitch = pitch;
    const line = (s: unknown) => (typeof s === 'string' ? tidy(s.replace(/\s+/g, ' '), PHOTO.maxStop) : '');
    const stop = line(m.stop), what = line(m.what);
    if (stop) out.stop = stop;
    if (what) out.what = what;
    return out;
}

/** A photo's facts as an x-photo header, which takes nothing but ASCII. */
export const metaHeader = (m: PhotoMeta) => JSON.stringify(m).replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

const isJpeg = (b: ArrayBuffer) => { const a = new Uint8Array(b, 0, Math.min(3, b.byteLength)); return a[0] === 0xff && a[1] === 0xd8 && a[2] === 0xff; };

/** Who a request without the agents' key comes from: an admin's name, or the refusal (admin.ts,
 *  `photoAdmin`). `now` in ms. */
export type PhotoAdmin = (req: Request, now: number) => Promise<string | Response>;

/** The whole of /api/photos. `store` null: not set up on this server; `admin` absent: no accounts
 *  here, so only the agents' key gets in. */
export async function handlePhotos(req: Request, store: PhotoStore | null, now = Date.now(), admin?: PhotoAdmin): Promise<Response> {
    if (!store) return refuse('Fotojobb är inte påslagna här (deploy/cloudflare/set-up-photos.sh).', 503);
    const auth = req.headers.get('authorization');
    let me: string;
    if (auth) {
        const key = BEARER.exec(auth)?.[1];
        const agent = key ? await store.agent(await sha256Hex(key)) : null;
        if (!agent) return refuse('Nyckeln gäller inte.', 401);
        me = agent;
    } else {
        const who = admin ? await admin(req, now) : refuse('Logga in med din passkey.', 401, 'sign-in');
        if (who instanceof Response) return who;
        // a cookie goes along whoever's page asks: changes only from our own
        if (req.method !== 'GET' && req.method !== 'HEAD' && !sameOrigin(req)) return refuse('Fel ursprung.', 403);
        me = who;
    }

    const path = new URL(req.url).pathname.slice(PHOTOS_PATH.length);
    const m = /^\/jobs(?:\/(\d{1,9})(?:\/([a-z0-9]+))?)?$/.exec(path);
    if (!m) return refuse('Finns inte.', 404);
    const method = req.method;

    if (!m[1]) {
        if (method === 'GET') return json({ me, jobs: (await store.jobs()).sort((a, b) => b.id - a.id) } satisfies JobsReply);
        if (method !== 'POST') return refuse('Fel metod.', 405);
        const body = await readJson(req);
        const j = cleanJob(body);
        if (!j) return refuse('Trasig förfrågan.', 400);
        return json({ job: await store.create({ ...j, by: me, at: now, state: 'open' }) });
    }

    const job = await store.job(Number(m[1]));
    if (!job) return refuse('Jobbet finns inte.', 404);

    if (!m[2]) {
        if (method === 'GET') return json({ job, photos: await store.photosOf(job.id) } satisfies JobReply);
        if (method === 'DELETE') { await store.remove(job.id); return json({ ok: true }); }
        if (method !== 'PATCH') return refuse('Fel metod.', 405);
        const b = (await readJson(req)) as Partial<PhotoJob> | null;
        if (!b || typeof b !== 'object') return refuse('Trasig förfrågan.', 400);
        const next = { ...job };
        if (b.note !== undefined) next.note = tidy(b.note, PHOTO.maxNote);
        if (b.state !== undefined) { if (!STATES.includes(b.state)) return refuse('Okänt läge.', 400); next.state = b.state; }
        if (b.pr !== undefined) { const pr = num(b.pr, 1, 1e7); if (!pr) return refuse('Trasig förfrågan.', 400); next.pr = pr; }
        await store.save(next);
        return json({ job: next });
    }

    const id = m[2];
    const had = PHOTO_ID.test(id) ? await store.photo(id) : null;
    if (had && had.job !== job.id) return refuse('Bilden hör till ett annat jobb.', 409);
    if (method === 'PUT') {
        if (!PHOTO_ID.test(id)) return refuse('Trasig förfrågan.', 400);
        if (had) return json({ photo: had });      // a retry after a lost reply
        const meta = cleanMeta(req.headers.get('x-photo'));
        if (!meta) return refuse('Trasig förfrågan.', 400);
        if (Number(req.headers.get('content-length') ?? 0) > PHOTO.maxBytes) return refuse('Bilden är för stor.', 413);
        if (job.photos >= PHOTO.perJob) return refuse('Jobbet har så många bilder det kan ha.', 409);
        const jpeg = await req.arrayBuffer();
        if (jpeg.byteLength > PHOTO.maxBytes) return refuse('Bilden är för stor.', 413);
        if (!isJpeg(jpeg)) return refuse('Bara JPEG-bilder.', 415);
        const photo: Photo = { ...meta, id, job: job.id, by: me, bytes: jpeg.byteLength };
        await store.put(photo, jpeg);
        return json({ photo });
    }
    if (!had) return refuse('Bilden finns inte.', 404);
    if (method === 'DELETE') { await store.removePhoto(had); return json({ ok: true }); }
    if (method !== 'GET') return refuse('Fel metod.', 405);
    const body = await store.jpeg(had);
    if (!body) return refuse('Bilden finns inte.', 404);
    return new Response(body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}

async function readJson(req: Request): Promise<unknown> {
    const raw = await req.text();
    if (raw.length > 16384) return null;
    try { return JSON.parse(raw); } catch { return null; }
}

export type PhotoRows = { next: number; jobs: PhotoJob[]; photos: Photo[] };

/** Jobs and photos in memory, for tests and the dev server, which keeps the rows and the JPEGs in
 *  files (`files`). Any key is the agents' unless `agents` (sha256 → name) says which are. */
export function memoryPhotoStore(
    rows: PhotoRows = { next: 1, jobs: [], photos: [] },
    files: { put(id: string, b: ArrayBuffer): void; get(id: string): ArrayBuffer | null; remove(id: string): void; saved(rows: PhotoRows): void } = (() => {
        const held = new Map<string, ArrayBuffer>();
        return { put: (id: string, b: ArrayBuffer) => { held.set(id, b); }, get: (id: string) => held.get(id) ?? null, remove: (id: string) => { held.delete(id); }, saved: () => {} };
    })(),
    agents?: Record<string, string>,
): PhotoStore & { rows: PhotoRows } {
    const count = (j: PhotoJob): PhotoJob => ({ ...j, photos: rows.photos.filter((p) => p.job === j.id).length });
    const drop = (p: Photo) => { files.remove(p.id); rows.photos = rows.photos.filter((q) => q.id !== p.id); };
    return {
        rows,
        agent: async (hash) => (agents ? agents[hash] ?? null : 'dev'),
        jobs: async () => rows.jobs.map(count),
        job: async (id) => { const j = rows.jobs.find((x) => x.id === id); return j ? count(j) : null; },
        create: async (j) => {
            const had = rows.jobs.find((x) => x.key === j.key);
            if (had) return count(had);
            const made = { ...j, id: rows.next++, photos: 0 };
            rows.jobs.push(made);
            files.saved(rows);
            return made;
        },
        save: async (j) => { rows.jobs = rows.jobs.map((x) => (x.id === j.id ? j : x)); files.saved(rows); },
        remove: async (id) => {
            for (const p of rows.photos.filter((q) => q.job === id)) drop(p);
            rows.jobs = rows.jobs.filter((x) => x.id !== id);
            files.saved(rows);
        },
        photosOf: async (job) => rows.photos.filter((p) => p.job === job),
        photo: async (id) => rows.photos.find((p) => p.id === id) ?? null,
        put: async (p, b) => { files.put(p.id, b); rows.photos.push(p); files.saved(rows); },
        jpeg: async (p) => files.get(p.id),
        removePhoto: async (p) => { drop(p); files.saved(rows); },
    };
}
