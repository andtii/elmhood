// The music player's songs kept on this device (the browser's Cache Storage, `elmhood-songs`), so a
// song played before, or one fetched ahead while the one before it played, starts and seeks at once,
// without the network. Keyed by the song's URL, whose file name carries its content hash: a kept
// copy is never checked again, and one the manifest no longer names is dropped. What to fetch and
// what to drop is cachePlan.ts (pure, tested); this is the I/O.
//
// One download at a time, only while the player plays, never during the first seconds of a song
// (it is buffering). The songs about to play are held as blob URLs, so the player can switch to the
// next one in the same tick (a tap's play, a song's end in a hidden tab). Without Cache Storage (an
// http page, a private window that refuses it) every song is streamed as before.
import { songSrc } from '@elmhood/protocol';
import { loadJson, saveJson } from '../storage.ts';
import { capFor, DEFAULT_CAP, evict, readKept, stale, type Kept } from './cachePlan.ts';

const CACHE = 'elmhood-songs';
const INDEX = 'elmhood:song-cache';

class SongCache {
    private kept: Kept[] = readKept(loadJson(INDEX));
    /** songs about to play, ready as blob URLs */
    private urls = new Map<string, string>();
    private reading = new Map<string, Promise<string | null>>();
    private keep = new Set<string>();
    private queue: string[] = [];
    private busy: { file: string; abort: AbortController } | null = null;
    private cap = DEFAULT_CAP;
    private opened: Promise<Cache | null> | null = null;
    /** fetched, kept and failed this page, for the probe */
    private stats = { fetched: 0, failed: 0, hits: 0 };

    private open(): Promise<Cache | null> {
        this.opened ??= (async () => {
            if (typeof caches === 'undefined' || !isSecureContext) return null;
            try {
                const c = await caches.open(CACHE);
                void navigator.storage?.estimate?.().then((e) => { this.cap = capFor(e.quota); }).catch(() => { /* keep the default */ });
                // the index and the cache agree: a copy without an entry is dropped, an entry without a copy forgotten
                const there = new Set((await c.keys()).map((r) => fileOf(r.url)));
                for (const f of there) if (f && !this.kept.some((k) => k.file === f)) void c.delete(songSrc(f));
                this.kept = this.kept.filter((k) => there.has(k.file));
                this.write();
                return c;
            } catch { return null; }
        })();
        return this.opened;
    }

    private write() { saveJson(INDEX, this.kept); }

    /** Kept on this device (as far as the index knows). */
    has(file: string): boolean { return this.kept.some((k) => k.file === file); }

    /** A blob URL for the song, at once: only for the songs about to play that have been read. */
    ready(file: string): string | null {
        const u = this.urls.get(file) ?? null;
        if (u) this.touch(file);
        return u;
    }

    /** A blob URL for a kept song, or null (not kept, or gone: then it is forgotten). */
    url(file: string): Promise<string | null> {
        const now = this.ready(file);
        if (now) return Promise.resolve(now);
        let p = this.reading.get(file);
        if (!p) {
            p = this.read(file).finally(() => this.reading.delete(file));
            this.reading.set(file, p);
        }
        return p;
    }

    private async read(file: string): Promise<string | null> {
        const c = await this.open();
        if (!c || !this.has(file)) return null;
        try {
            const r = await c.match(songSrc(file));
            if (!r) { this.forget([file]); return null; }
            const u = URL.createObjectURL(await r.blob());
            this.urls.set(file, u);
            this.touch(file);
            this.stats.hits++;
            return u;
        } catch { return null; }
    }

    /**
     * What to fetch, in order (cachePlan `wanted`), and the songs to hold ready (the one playing and
     * those after it). Replaces what was asked before: a download no longer wanted is stopped.
     */
    want(files: string[], keep: Set<string>) {
        this.keep = keep;
        for (const [f, u] of this.urls) if (!keep.has(f)) { URL.revokeObjectURL(u); this.urls.delete(f); }
        this.queue = files.filter((f) => !this.has(f));
        if (this.busy && !this.queue.includes(this.busy.file)) { this.busy.abort.abort(); this.busy = null; }
        // the songs coming up that are kept already: read them now, so they start at once
        for (const f of keep) if (!this.urls.has(f) && this.has(f)) void this.url(f);
        void this.pump();
    }

    /** Drop the kept songs the manifest no longer names. */
    async prune(files: Set<string>) {
        const c = await this.open();
        const gone = stale(this.kept, files);
        if (c && gone.length) this.drop(c, gone);
    }

    private touch(file: string) {
        const k = this.kept.find((x) => x.file === file);
        if (k && Date.now() - k.used > 60_000) { k.used = Date.now(); this.write(); }
    }

    private forget(files: string[]) {
        this.kept = this.kept.filter((k) => !files.includes(k.file));
        this.write();
    }

    private drop(c: Cache, files: string[]) {
        for (const f of files) void c.delete(songSrc(f)).catch(() => { /* gone already */ });
        this.forget(files);
    }

    private async pump() {
        if (this.busy) return;
        const file = this.queue.find((f) => !this.has(f));
        if (!file) return;
        const c = await this.open();
        if (!c || this.busy || !this.queue.includes(file)) return;
        const abort = new AbortController();
        this.busy = { file, abort };
        try {
            const r = await fetch(songSrc(file), { signal: abort.signal });
            const type = r.headers.get('content-type') ?? '';
            // a whole file (not a range), and a song (not the page an unknown path falls back to)
            if (r.status !== 200 || type.includes('text/html')) throw new Error(`${r.status} ${type}`);
            const blob = await r.blob();
            if (blob.size < 1024) throw new Error('too small');
            this.drop(c, evict(this.kept, this.cap, new Set([...this.keep, file]), blob.size));
            const headers = { 'content-type': type || 'audio/mpeg', 'content-length': String(blob.size) };
            try { await c.put(songSrc(file), new Response(blob, { headers })); }
            catch {
                // the disk is fuller than the browser said: keep half as much from now on, and this one in memory only
                this.cap = Math.max(blob.size, this.kept.reduce((a, k) => a + k.bytes, 0) / 2);
                this.drop(c, evict(this.kept, this.cap, this.keep));
                throw new Error('quota');
            } finally {
                if (this.keep.has(file) && !this.urls.has(file)) this.urls.set(file, URL.createObjectURL(blob));
            }
            this.kept = [...this.kept.filter((k) => k.file !== file), { file, bytes: blob.size, used: Date.now() }];
            this.write();
            this.stats.fetched++;
        } catch {
            if (!abort.signal.aborted) this.stats.failed++;
            // not again this page: the next song is tried, the player streams this one
            this.queue = this.queue.filter((f) => f !== file);
        } finally {
            if (this.busy?.file === file) this.busy = null;
        }
        void this.pump();
    }

    /** For the probe. */
    state() {
        return {
            kept: this.kept.map((k) => k.file), bytes: this.kept.reduce((a, k) => a + k.bytes, 0), cap: this.cap,
            ready: [...this.urls.keys()], fetching: this.busy?.file ?? null, queue: [...this.queue], ...this.stats,
        };
    }
}

/** The song file a cached request's URL names. */
function fileOf(url: string): string {
    try {
        const p = new URL(url).pathname;
        return p.startsWith('/radio/songs/') ? decodeURIComponent(p.slice(13)) : '';
    } catch { return ''; }
}

export const songCache = new SongCache();
