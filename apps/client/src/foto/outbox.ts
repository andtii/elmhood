// A visit: the photos of one place, from the first shot until they are all on the server. It is
// kept in the browser's database the whole time, so a flat battery, a closed tab or a forest
// without signal loses nothing; a picture leaves the device's database only when the server has it.
import type { NewJob, PhotoMeta } from '@elmhood/protocol';
import { ApiError } from './api.ts';
import type { Round } from './round.ts';

export type Shot = {
    id: string;
    meta: PhotoMeta;
    /** a small picture of it (data URL) */
    thumb: string;
    sent?: boolean;
    /** the server won't have it, and why */
    refused?: string;
};
export type Visit = NewJob & {
    state: 'draft' | 'sending';
    shots: Shot[];
    /** its job on the server, once it has one */
    job?: number;
    /** a walk photographed stop by stop, and where on it we are */
    round?: Round;
};

/** A fresh id for a job or a photo. */
export const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** What sending needs: the server, and what the device keeps. */
export type Outside = {
    newJob(j: NewJob): Promise<{ id: number }>;
    putPhoto(job: number, id: string, meta: PhotoMeta, jpeg: Blob): Promise<void>;
    picture(id: string): Promise<Blob | null>;
    /** keeps the visit as it is now */
    keep(v: Visit): Promise<void>;
    /** the server has the picture: forget it here */
    drop(id: string): Promise<void>;
};

/**
 * Sends what is left of a visit, one photo at a time. Returns when every photo is on the server
 * or refused for good; throws (ApiError) when it has to go on later, from where it got to.
 */
export async function sendVisit(v: Visit, o: Outside): Promise<void> {
    if (!v.job) {
        const { key, building, x, z, label, note } = v;
        v.job = (await o.newJob({ key, building, x, z, label, note })).id;
        await o.keep(v);
    }
    for (const s of v.shots) {
        if (s.sent || s.refused) continue;
        const jpeg = await o.picture(s.id);
        if (!jpeg) s.refused = 'Bilden finns inte kvar på telefonen.';
        else {
            try {
                await o.putPhoto(v.job, s.id, s.meta, jpeg);
                s.sent = true;
            } catch (e) {
                if (!(e instanceof ApiError) || !e.final) throw e;
                s.refused = e.message;
            }
        }
        await o.keep(v);
        if (s.sent) await o.drop(s.id);
    }
}

// ---------------------------------------------------------------- the browser's database

let dbP: Promise<IDBDatabase> | null = null;
const db = () => (dbP ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('elmhood-foto', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('visits', { keyPath: 'key' }); r.result.createObjectStore('pictures'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { dbP = null; no(r.error); };
}));

async function run<T>(store: 'visits' | 'pictures', mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const t = (await db()).transaction(store, mode);
    const r = f(t.objectStore(store));
    return new Promise((ok, no) => {
        // written for good only when the transaction is through, not when the request is
        t.oncomplete = () => ok(r.result);
        t.onabort = t.onerror = () => no(t.error ?? r.error);
    });
}

export const kept = {
    visits: () => run<Visit[]>('visits', 'readonly', (s) => s.getAll()),
    keep: async (v: Visit) => { await run('visits', 'readwrite', (s) => s.put(JSON.parse(JSON.stringify(v)))); },
    forget: async (v: Visit) => {
        for (const s of v.shots) await kept.drop(s.id);
        await run('visits', 'readwrite', (s) => s.delete(v.key));
    },
    // as bytes: an iPhone's private window refuses to keep a Blob
    picture: async (id: string) => {
        const bytes = await run<ArrayBuffer | undefined>('pictures', 'readonly', (s) => s.get(id));
        return bytes ? new Blob([bytes], { type: 'image/jpeg' }) : null;
    },
    addPicture: async (id: string, b: Blob) => {
        const bytes = await b.arrayBuffer();
        await run('pictures', 'readwrite', (s) => s.put(bytes, id));
    },
    drop: async (id: string) => { await run('pictures', 'readwrite', (s) => s.delete(id)); },
};
