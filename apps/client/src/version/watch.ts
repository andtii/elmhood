// Listens for lazy files of the build that fail to load (Vite's `vite:preloadError`, failed
// `import()`s nobody caught, and loaders that report with `chunkFailed`), and then asks the site,
// at most once a minute, whether it serves a newer build. Only then is `newVersion.on` set: the
// banner (NewVersion.tsx) tells the player. Never reloads by itself.
import { signal } from 'sigx';
import { shouldCheck, isNewBuild, isChunkError, entryOf } from './rule.ts';

export const newVersion = signal({ on: false, closed: false });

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

/** Wraps a lazy loader so its failure counts (the error still goes on to the caller). */
export function watched<T>(load: () => Promise<T>): () => Promise<T> {
    return () => load().catch((e) => { if (isChunkError(e)) chunkFailed(); throw e; });
}

export function installVersionWatch(): void {
    if (typeof document === 'undefined') return;
    ours = entryOf(document.documentElement.outerHTML);
    if (!ours) return; // dev: no built entry
    addEventListener('vite:preloadError', () => chunkFailed());
    addEventListener('unhandledrejection', (e) => { if (isChunkError(e.reason)) chunkFailed(); });
}
