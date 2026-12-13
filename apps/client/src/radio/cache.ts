// What the radio keeps ready and what it lets go (pure, tested in cache.test.ts). The voice clips are
// in the browser's Cache Storage under their hashed addresses (store: files.ts): a clip's address
// carries its content hash (`pnpm radio manifest`), so an address never changes what it holds and a
// release fetches again only the clips that changed. Songs (megabytes, already hashed) are kept by
// the music player's cache (apps/client/src/music/songCache.ts), not this one.
import { clipSrc, type RadioManifest, type RadioPlay } from '@elmhood/protocol';

/** Have ready: everything starting within `window` ms, and at least the next `count` items. */
export type Ahead = { window: number; count: number };
export const AHEAD: Ahead = { window: 25_000, count: 2 };

/** The items to have ready at `now`, in the order they play: the one on air first. */
export function ahead(plays: readonly RadioPlay[], now: number, o: Ahead = AHEAD): RadioPlay[] {
    const out: RadioPlay[] = [];
    let upcoming = 0;
    for (const p of [...plays].sort((a, b) => a.at - b.at)) {
        if (p.at + p.dur * 1000 <= now) continue;                     // over
        if (p.at > now) {
            if (p.at > now + o.window && upcoming >= o.count) break;
            upcoming++;
        }
        out.push(p);
    }
    return out;
}

/** The songs the music player's song cache should have for the radio at `now`: the one on air and
 *  the next one once it starts within `within` ms (a passer-by who listens a minute downloads no song
 *  ahead). Their files, in the order they play. */
export function radioSongs(plays: readonly RadioPlay[], now: number, within = 240_000): string[] {
    const out: string[] = [];
    for (const p of [...plays].sort((a, b) => a.at - b.at)) {
        if (p.kind !== 'song' || !p.song || p.at + p.dur * 1000 <= now) continue;
        if (p.at > now + within) break;
        out.push(p.song.file);
        if (p.at > now) break;                                         // the next one is enough
    }
    return out;
}

/** Every clip address the manifest can play, under their hashes. */
export function manifestFiles(m: RadioManifest): Set<string> {
    const out = new Set<string>();
    for (const st of m.stations) for (const k of Object.keys(st.clips)) out.add(clipSrc(st.id, k, st.hashes?.[k]));
    for (const a of m.ads) out.add(clipSrc('ads', `ad.${a.id}`, a.hash));
    return out;
}

/** At most this many clips in Cache Storage (on disk): about 20 MB (45 KB each). */
export const KEEP = 400;

/** The cached addresses to delete: those the manifest no longer plays, then the oldest beyond the
 *  limit. `paths` in the order they were cached (Cache Storage's keys() order); the addresses in
 *  `busy` (playing or about to) are never dropped. */
export function evict(paths: readonly string[], valid: Set<string> | null, busy: Set<string>, keep = KEEP): string[] {
    const out: string[] = [], kept: string[] = [];
    for (const p of paths) {
        if (valid && !valid.has(p) && !busy.has(p)) out.push(p);
        else kept.push(p);
    }
    let over = kept.length - keep;
    for (const p of kept) {
        if (over <= 0) break;
        if (busy.has(p)) continue;
        out.push(p);
        over--;
    }
    return out;
}

/** How fast a song plays to catch up with the schedule: `drift` = where it is − where it should be
 *  (s). Within `ok` it plays at 1; up to `seek` it is nudged (at most ±4 %, unheard), and beyond that
 *  it is better to jump: null. */
export function catchUp(drift: number, ok = 0.04, seek = 1.5): number | null {
    const d = Math.abs(drift);
    if (d <= ok) return 1;
    if (d > seek) return null;
    // close the gap in about 10 s, never faster than 4 %
    const rate = Math.min(0.04, Math.max(0.01, d / 10));
    return drift > 0 ? 1 - rate : 1 + rate;
}
