// What the music player keeps on this device, and what it fetches ahead (pure, tested). A song's
// file name carries its content hash (`<id>-<sha256 10>.mp3`, `pnpm radio add`), so a kept copy is
// right for as long as the manifest names that file: nothing ever has to be checked again, and a
// song made anew is a new name (the old copy is dropped as stale).
import { upcoming, type Queue } from './queue.ts';

/** A kept song: its file, its size, and when it was last played or fetched (ms). */
export type Kept = { file: string; bytes: number; used: number };

/** How many songs after the one playing are fetched ahead (one on a lean connection). */
export const AHEAD = 2;
/** The space the kept songs may take, without a quota from the browser (bytes). */
export const DEFAULT_CAP = 200 * 1024 * 1024;
const MIN_CAP = 60 * 1024 * 1024, MAX_CAP = 500 * 1024 * 1024;

/** The space for kept songs: a fifth of what the browser offers this site, within 60..500 MB. */
export function capFor(quota: number | undefined): number {
    if (!quota || !Number.isFinite(quota) || quota <= 0) return DEFAULT_CAP;
    return Math.round(Math.min(MAX_CAP, Math.max(MIN_CAP, quota * 0.2)));
}

/** A connection where nothing more than the next song is fetched (data saver, a slow mobile network). */
export function lean(conn: { saveData?: boolean; effectiveType?: string } | undefined): boolean {
    return !!conn && (conn.saveData === true || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g');
}

/**
 * The songs to fetch now, in order: those after the song playing (the queued ones first, then the
 * list's), and the song playing itself last (it is streamed already; kept, it starts at once next
 * time) unless the connection is lean. Files kept or fetched already are left out.
 */
export function wanted(q: Queue, fileOf: (id: string) => string | null, has: (file: string) => boolean, opts: { lean: boolean; current: boolean }): string[] {
    const { queued, list } = upcoming(q, opts.lean ? 1 : AHEAD);
    const ids = [...queued, ...list];
    if (opts.current && !opts.lean && q.current) ids.push(q.current);
    const out: string[] = [];
    for (const id of ids) {
        const f = fileOf(id);
        if (f && !has(f) && !out.includes(f)) out.push(f);
    }
    return out;
}

/** Kept files the manifest no longer names (a song made again, or taken off): drop them. */
export const stale = (kept: readonly Kept[], files: ReadonlySet<string>): string[] => kept.filter((k) => !files.has(k.file)).map((k) => k.file);

/**
 * Which kept files to drop so that all of them fit in `cap` (with `incoming` bytes on the way):
 * the longest unplayed first, never one in `keep` (the song playing and those coming up).
 */
export function evict(kept: readonly Kept[], cap: number, keep: ReadonlySet<string>, incoming = 0): string[] {
    let total = incoming + kept.reduce((a, k) => a + k.bytes, 0);
    const out: string[] = [];
    for (const k of [...kept].sort((a, b) => a.used - b.used || (a.file < b.file ? -1 : 1))) {
        if (total <= cap) break;
        if (keep.has(k.file)) continue;
        out.push(k.file);
        total -= k.bytes;
    }
    return out;
}

/** The index of kept songs as read back from the device: whatever doesn't look like one is left out. */
export function readKept(v: unknown): Kept[] {
    if (!Array.isArray(v)) return [];
    const out: Kept[] = [];
    for (const k of v) {
        if (!k || typeof k !== 'object') continue;
        const { file, bytes, used } = k as Record<string, unknown>;
        if (typeof file === 'string' && file && typeof bytes === 'number' && bytes > 0 && typeof used === 'number' && !out.some((o) => o.file === file)) out.push({ file, bytes, used });
    }
    return out.slice(0, 2000);
}
