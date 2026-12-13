// The radio's files in the browser's Cache Storage, keyed by their hashed addresses (cache.ts says
// which to keep). A file is fetched once per address: a clip or song that hasn't changed is never
// fetched again, not even across releases. Where Cache Storage isn't there (http, some private
// windows) the files come from the network each time, as before.
import { evict } from './cache.ts';

const NAME = 'elmhood-radio-1';
/** Prune at most this often (ms): listing the cache isn't free. */
const PRUNE_EVERY = 60_000;

let store: Promise<Cache | null> | null = null;
const open = () => (store ??= (async () => {
    try { return typeof caches === 'undefined' ? null : await caches.open(NAME); } catch { return null; }
})());

/** Files being fetched now: one request per address however many ask. */
const pending = new Map<string, Promise<Response | null>>();

/** A file's response, from the cache or fetched (and kept). null when it can't be had. */
export function radioFile(path: string): Promise<Response | null> {
    let p = pending.get(path);
    if (!p) {
        p = (async () => {
            const cache = await open();
            try {
                const hit = await cache?.match(path);
                if (hit) return hit;
            } catch { /* a broken cache: fetch */ }
            const r = await fetch(path).catch(() => null);
            if (!r?.ok) return null;
            if (!cache) return r;
            try {
                await cache.put(path, r.clone());
                prune();
            } catch { /* full or refused: it still plays */ }
            return r;
        })().finally(() => pending.delete(path));
        pending.set(path, p);
    }
    // each caller gets a body of its own
    return p.then((r) => r?.clone() ?? null);
}

/** Whether a file is in the cache already (so it plays without the network). */
export async function isCached(path: string): Promise<boolean> {
    const cache = await open();
    try { return !!(await cache?.match(path)); } catch { return false; }
}

let valid: Set<string> | null = null;
let busy = new Set<string>();
let lastPrune = 0;

/** What the manifest plays (anything else in the cache goes) and what is in use now (stays). */
export function setRadioFiles(files: Set<string> | null, inUse: Set<string>) {
    if (files) valid = files;
    busy = inUse;
}

/** Drop what the manifest no longer plays and the oldest beyond the limits (cache.ts KEEP). */
export async function prune(force = false) {
    const now = Date.now();
    if (!force && now - lastPrune < PRUNE_EVERY) return;
    lastPrune = now;
    const cache = await open();
    if (!cache) return;
    try {
        const paths = (await cache.keys()).map((r) => new URL(r.url).pathname);
        for (const p of evict(paths, valid, busy)) await cache.delete(p);
    } catch { /* try again next time */ }
}
