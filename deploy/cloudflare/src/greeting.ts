// Hälsningstavlan on elmhood.com: the GreetingStore behind /api/greeting (packages/protocol/src/greeting.ts).
// The greetings in D1 (binding DB), their photos in the private R2 bucket of the photo jobs (binding
// PHOTOS, `greetings/<day>.jpg`): nothing serves that bucket but the API, and a greeting's photo only on
// its day. Both are deleted the day after.
import type { Greeting, GreetingStore } from '../../../packages/protocol/src/greeting.ts';
import { onceSchema } from './schema.ts';

export const ensureGreetingSchema = onceSchema([`CREATE TABLE IF NOT EXISTS greetings (day TEXT PRIMARY KEY, data TEXT NOT NULL)`]);

const file = (day: string) => `greetings/${day}.jpg`;

export function d1GreetingStore(db: D1Database, bucket: R2Bucket): GreetingStore {
    return {
        async all() { return (await db.prepare('SELECT data FROM greetings').all<{ data: string }>()).results.map((r) => JSON.parse(r.data) as Greeting); },
        async get(day) { const r = await db.prepare('SELECT data FROM greetings WHERE day = ?').bind(day).first<{ data: string }>(); return r ? (JSON.parse(r.data) as Greeting) : null; },
        async save(g) { await db.prepare('INSERT INTO greetings (day, data) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET data = excluded.data').bind(g.day, JSON.stringify(g)).run(); },
        async remove(day) { await db.prepare('DELETE FROM greetings WHERE day = ?').bind(day).run(); },
        async putPhoto(day, jpeg) { await bucket.put(file(day), jpeg, { httpMetadata: { contentType: 'image/jpeg' } }); },
        async photo(day) { const o = await bucket.get(file(day)); return o ? o.body : null; },
        async removePhoto(day) { await bucket.delete(file(day)); },
    };
}
