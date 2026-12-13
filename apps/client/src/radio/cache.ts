// What the radio keeps ready and what it lets go (pure, tested in cache.test.ts). The files are in the
// browser's Cache Storage under their hashed addresses (store: files.ts): a clip's address carries its
// content hash (`pnpm radio manifest`), a song's file name its own, so an address never changes what
// it holds and a release fetches again only what changed.
import { clipSrc, type RadioManifest, type RadioPlay } from '@elmhood/protocol';

/** Have ready: everything starting within `window` ms, and at least the next `count` items. Songs
 *  (megabytes) only when they start within `songWindow` ms: a listener who tunes away soon after
 *  shouldn't have downloaded the song after next. */
export type Ahead = { window: number; count: number; songWindow: number };
export const AHEAD: Ahead = { window: 25_000, count: 2, songWindow: 90_000 };

/** The items to have ready at `now`, in the order they play: the one on air first. */
export function ahead(plays: readonly RadioPlay[], now: number, o: Ahead = AHEAD): RadioPlay[] {
    const out: RadioPlay[] = [];
    let upcoming = 0;
    for (const p of [...plays].sort((a, b) => a.at - b.at)) {
        if (p.at + p.dur * 1000 <= now) continue;                     // over
        if (p.at > now) {
            if (p.at > now + o.window && upcoming >= o.count) break;
            upcoming++;
            if (p.kind === 'song' && p.at > now + o.songWindow) continue;
        }
        out.push(p);
    }
    return out;
}

/** Every address the manifest can play: the clips under their hashes, the songs. */
export function manifestFiles(m: RadioManifest): Set<string> {
    const out = new Set<string>();
    for (const st of m.stations) {
        for (const k of Object.keys(st.clips)) out.add(clipSrc(st.id, k, st.hashes?.[k]));
        for (const s of st.songs) out.add(`/radio/songs/${encodeURIComponent(s.file)}`);
    }
    for (const a of m.ads) out.add(clipSrc('ads', `ad.${a.id}`, a.hash));
    return out;
}

/** At most this many files of each kind in Cache Storage (on disk): about 20 MB of clips (45 KB
 *  each) and 25 MB of songs (5 MB each). */
export const KEEP = { clips: 400, songs: 5 };

/** The cached addresses to delete: those the manifest no longer plays, then the oldest of each kind
 *  beyond its limit. `paths` in the order they were cached (Cache Storage's keys() order); the
 *  addresses in `busy` (playing or about to) are never dropped. */
export function evict(paths: readonly string[], valid: Set<string> | null, busy: Set<string>, keep = KEEP): string[] {
    const out: string[] = [];
    const kept = { clips: [] as string[], songs: [] as string[] };
    for (const p of paths) {
        if (valid && !valid.has(p) && !busy.has(p)) { out.push(p); continue; }
        kept[p.startsWith('/radio/songs/') ? 'songs' : 'clips'].push(p);
    }
    for (const kind of ['clips', 'songs'] as const) {
        let over = kept[kind].length - keep[kind];
        for (const p of kept[kind]) {
            if (over <= 0) break;
            if (busy.has(p)) continue;
            out.push(p);
            over--;
        }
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
