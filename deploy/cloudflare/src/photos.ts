// Photo jobs on elmhood.com: the PhotoStore behind /api/photos (packages/protocol/src/photos.ts).
// Jobs and photos' facts in D1 (the database `elmhood`, binding DB), the JPEGs in the private R2
// bucket `elmhood-photos` (binding PHOTOS, EU). Nothing serves that bucket but this API, and that
// only to an admin or the agents' key (set-up-photos.sh).
import type { Photo, PhotoJob, PhotoStore } from '../../../packages/protocol/src/photos.ts';

/** The tables, created when missing. set-up-photos.sh makes `photo_agent_keys` too (the same way):
 *  it holds a key's sha256, never the key. (`photo_builders`, the people's keys before admins'
 *  accounts were the way in, is no longer read.) */
const SCHEMA = [
    `CREATE TABLE IF NOT EXISTS photo_agent_keys (key_hash TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS photo_jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, data TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, job INTEGER NOT NULL, data TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS photos_job ON photos(job)`,
];
let ready: Promise<void> | null = null;

/** Creates the tables once per Worker isolate (a failure is retried on the next request). */
export function ensurePhotoSchema(db: D1Database): Promise<void> {
    ready ??= db.batch(SCHEMA.map((s) => db.prepare(s))).then(() => undefined).catch((e) => { ready = null; throw e; });
    return ready;
}

type JobRow = { id: number; data: string; n: number };
const toJob = (r: JobRow): PhotoJob => ({ ...JSON.parse(r.data), id: r.id, photos: r.n });
const toPhoto = (r: { data: string }): Photo => JSON.parse(r.data);
const JOBS = `SELECT j.id, j.data, (SELECT COUNT(*) FROM photos p WHERE p.job = j.id) AS n FROM photo_jobs j`;
const file = (p: Photo) => `jobs/${p.job}/${p.id}.jpg`;
/** What is kept of a job: its number and how many photos it has are the tables' own. */
const dataOf = (j: Omit<PhotoJob, 'id' | 'photos'> & { id?: number; photos?: number }) => {
    const { id: _id, photos: _photos, ...rest } = j;
    return JSON.stringify(rest);
};

export function d1PhotoStore(db: D1Database, bucket: R2Bucket): PhotoStore {
    const store: PhotoStore = {
        async agent(hash) {
            const r = await db.prepare(`SELECT name FROM photo_agent_keys WHERE key_hash = ?`).bind(hash).first<{ name: string }>();
            return r?.name ?? null;
        },
        async jobs() {
            return (await db.prepare(JOBS).all<JobRow>()).results.map(toJob);
        },
        async job(id) {
            const r = await db.prepare(`${JOBS} WHERE j.id = ?`).bind(id).first<JobRow>();
            return r ? toJob(r) : null;
        },
        async create(j) {
            await db.prepare(`INSERT INTO photo_jobs (key, data) VALUES (?, ?) ON CONFLICT (key) DO NOTHING`).bind(j.key, dataOf(j)).run();
            return toJob((await db.prepare(`${JOBS} WHERE j.key = ?`).bind(j.key).first<JobRow>())!);
        },
        async save(j) {
            await db.prepare(`UPDATE photo_jobs SET data = ? WHERE id = ?`).bind(dataOf(j), j.id).run();
        },
        async remove(id) {
            const photos = await store.photosOf(id);
            // the pictures first: a failure half way leaves rows that still name what is left
            if (photos.length) await bucket.delete(photos.map(file));
            await db.batch([
                db.prepare(`DELETE FROM photos WHERE job = ?`).bind(id),
                db.prepare(`DELETE FROM photo_jobs WHERE id = ?`).bind(id),
            ]);
        },
        async photosOf(job) {
            return (await db.prepare(`SELECT data FROM photos WHERE job = ?`).bind(job).all<{ data: string }>()).results.map(toPhoto);
        },
        async photo(id) {
            const r = await db.prepare(`SELECT data FROM photos WHERE id = ?`).bind(id).first<{ data: string }>();
            return r ? toPhoto(r) : null;
        },
        async put(p, jpeg) {
            await bucket.put(file(p), jpeg, { httpMetadata: { contentType: 'image/jpeg' } });
            await db.prepare(`INSERT INTO photos (id, job, data) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING`).bind(p.id, p.job, JSON.stringify(p)).run();
        },
        async jpeg(p) {
            return (await bucket.get(file(p)))?.body ?? null;
        },
        async removePhoto(p) {
            await bucket.delete(file(p));
            await db.prepare(`DELETE FROM photos WHERE id = ?`).bind(p.id).run();
        },
    };
    return store;
}
