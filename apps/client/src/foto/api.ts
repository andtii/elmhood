// The photo page's side of /api/photos (packages/protocol/src/photos.ts).
import { metaHeader, PHOTOS_PATH, type JobReply, type JobsReply, type JobState, type NewJob, type PhotoJob, type PhotoMeta } from '@elmhood/protocol';
import { load, save } from '../storage.ts';
import { PHOTO_KEY } from './key.ts';

/** A refusal, with its HTTP status; 0: no answer at all (no network). */
export class ApiError extends Error {
    constructor(message: string, public status: number) { super(message); }
    /** trying the same thing again can't help */
    get final() { return this.status >= 400 && this.status < 500 && ![401, 408, 429].includes(this.status); }
}

/** This device's builder key: from the invitation link (`/foto/#k=…`, which is then taken out of
 *  the address bar), kept on the device. Any will do in `pnpm dev`. */
export function builderKey(): string {
    const k = /[#&]k=([A-Za-z0-9_-]{16,64})/.exec(location.hash)?.[1];
    if (k) {
        save(PHOTO_KEY, k);
        history.replaceState(null, '', location.pathname + location.search);
    }
    return load(PHOTO_KEY) ?? (import.meta.env.DEV ? 'the-dev-servers-key' : '');
}

export function setBuilderKey(text: string): boolean {
    const k = /([A-Za-z0-9_-]{16,64})\s*$/.exec(text.trim())?.[1];
    if (k) save(PHOTO_KEY, k);
    return !!k;
}

async function call(method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}): Promise<Response> {
    let r: Response;
    try {
        r = await fetch(PHOTOS_PATH + path, { method, body, headers: { authorization: `Bearer ${builderKey()}`, ...headers }, cache: 'no-store', credentials: 'omit' });
    } catch { throw new ApiError('Ingen kontakt med nätet.', 0); }
    if (r.ok) return r;
    let why = `Servern svarade ${r.status}.`;
    try { why = ((await r.json()) as { error?: string }).error ?? why; } catch { /* not ours */ }
    throw new ApiError(why, r.status);
}

const JSON_TYPE = { 'content-type': 'application/json' };
export const api = {
    jobs: async () => (await (await call('GET', '/jobs')).json()) as JobsReply,
    job: async (id: number) => (await (await call('GET', `/jobs/${id}`)).json()) as JobReply,
    newJob: async (j: NewJob) => ((await (await call('POST', '/jobs', JSON.stringify(j), JSON_TYPE)).json()) as { job: PhotoJob }).job,
    setState: async (id: number, state: JobState) => { await call('PATCH', `/jobs/${id}`, JSON.stringify({ state }), JSON_TYPE); },
    removeJob: async (id: number) => { await call('DELETE', `/jobs/${id}`); },
    putPhoto: async (job: number, id: string, meta: PhotoMeta, jpeg: Blob) => { await call('PUT', `/jobs/${job}/${id}`, jpeg, { 'content-type': 'image/jpeg', 'x-photo': metaHeader(meta) }); },
    photo: async (job: number, id: string) => (await call('GET', `/jobs/${job}/${id}`)).blob(),
};
