// Listens for lazy files of the build that fail to load (Vite's `vite:preloadError`, failed
// `import()`s nobody caught, and loaders that report with `chunkFailed`), and then asks the site,
// at most once a minute, whether it serves a newer build. Only then is `newVersion.on` set: the
// banner (NewVersion.tsx) tells the player. The game server says so too, when it no longer talks
// with a page as old as this one (`mustReload`). Never reloads by itself.
import { signal } from 'sigx';
import { shouldCheck, isNewBuild, isChunkError, entryOf } from './rule.ts';

/** `must`: this page can't play on: the banner stays until it is loaded again. */
export const newVersion = signal({ on: false, closed: false, must: false });

/** The game server is too new for this page (net/net.ts). */
export function mustReload(): void { newVersion.must = true; newVersion.on = true; }

let ours: string | null = null;
let last: number | null = null;

/** A lazily loaded file of the build didn't load: look whether a new version is out. */
export function chunkFailed(): void {
    const now = Date.now();
    if (!shouldCheck(ours, now, last, newVersion.on)) return;
    last = now;
    fetch('/', { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : ''))
        .then((html) => { if (isNewBuild(ours, html)) newVersion.on = true; })
        .catch(() => { /* the network: the next try may load it */ });
}

/** How long (ms) to wait before each new try of a file that didn't load: the site answers 500 for one now and then. */
export const TRY_AGAIN_MS: readonly number[] = [1000, 4000];

/** Wraps a lazy loader: a file that doesn't load is asked for again after `waits`, and then the error goes on to the
 *  caller. The first failure already asks for a newer build, and once there is one (the file is gone for good) there are
 *  no more tries. For a caller with tries of its own: `waits` []. The same import() is asked again, never another
 *  address, so a module is never there twice: Chrome and Safari fetch a failed file anew. (Not Safari when a file that
 *  *it* imports was the one that failed; Vite's preloads already ask for those twice.) */
export function watched<T>(load: () => Promise<T>, waits = TRY_AGAIN_MS): () => Promise<T> {
    return async () => {
        for (let n = 0; ; n++) {
            try { return await load(); } catch (e) {
                if (!isChunkError(e)) throw e;   // it came, and broke as it ran
                chunkFailed();
                if (n >= waits.length) throw e;
                await new Promise<void>((done) => setTimeout(done, waits[n]));
                if (newVersion.on) throw e;
            }
        }
    };
}

export function installVersionWatch(): void {
    if (typeof document === 'undefined') return;
    ours = entryOf(document.documentElement.outerHTML);
    if (!ours) return; // dev: no built entry
    addEventListener('vite:preloadError', () => chunkFailed());
    addEventListener('unhandledrejection', (e) => { if (isChunkError(e.reason)) chunkFailed(); });
}
