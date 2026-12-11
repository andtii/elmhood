// The photo page's side of /api/photos (packages/protocol/src/photos.ts).
import { metaHeader, PHOTOS_PATH, type JobReply, type JobsReply, type JobState, type NewJob, type PhotoJob, type PhotoMeta } from '@elmhood/protocol';

/** A refusal, with its HTTP status; 0: no answer at all (no network). `code` 'sign-in': an admin
 *  must sign in with their passkey first. */
export class ApiError extends Error {
    constructor(message: string, public status: number, public code = '') { super(message); }
    /** trying the same thing again can't help (signed out or not an admin: it can, later) */
    get final() { return this.status >= 400 && this.status < 500 && ![401, 403, 408, 429].includes(this.status); }
}

/** With the admin's session cookie (an account signed in with a passkey, as for /admin/). */
async function call(method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}): Promise<Response> {
    let r: Response;
    try {
        r = await fetch(PHOTOS_PATH + path, { method, body, headers, cache: 'no-store', credentials: 'same-origin' });
    } catch { throw new ApiError('Ingen kontakt med nätet.', 0); }
    if (r.ok) return r;
    let why = `Servern svarade ${r.status}.`, code = '';
    try { const b = (await r.json()) as { error?: string; code?: string }; why = b.error ?? why; code = b.code ?? ''; } catch { /* not ours */ }
    throw new ApiError(why, r.status, code);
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
