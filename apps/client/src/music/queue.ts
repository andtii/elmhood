// The music player's queue (pure, tested): what plays next, as Spotify does it. A list is played
// from a song (in order, or shuffled with that song first); "Lägg i kön" puts songs before the rest
// of the list, in the order they were added; repeat goes round the list, or plays one song again.
// Shuffling is seeded, so a test (or a reload) gets the same order back.

export type Repeat = 'off' | 'all' | 'one';

export type Queue = {
    /** the list being played (ids), in the order it plays: shuffled when `shuffle` */
    order: string[];
    /** the list in its own order, to unshuffle */
    source: string[];
    /** where in `order` we are; -1 before the first */
    at: number;
    /** songs put in the queue by hand, played before the list goes on */
    upNext: string[];
    /** the song playing now (a queued song isn't in `order`) */
    current: string | null;
    /** the list's id (playlists in library.ts), for "playing from" */
    list: string;
    shuffle: boolean;
    repeat: Repeat;
    seed: number;
};

export const emptyQueue = (): Queue => ({ order: [], source: [], at: -1, upNext: [], current: null, list: '', shuffle: false, repeat: 'off', seed: 1 });

/** A seeded Fisher-Yates shuffle (mulberry32). */
export function shuffled<T>(xs: readonly T[], seed: number): T[] {
    const out = [...xs];
    let s = seed >>> 0;
    const rnd = () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** `ids` shuffled with `first` (if given) put first. */
function shuffleFrom(ids: readonly string[], first: string | null, seed: number): string[] {
    const rest = shuffled(ids.filter((x) => x !== first), seed);
    return first && ids.includes(first) ? [first, ...rest] : rest;
}

/** Play `list` (its ids) from `start` (its first song, or a random one when shuffled and none given). */
export function playList(q: Queue, list: string, ids: readonly string[], start: string | null, seed = q.seed + 1): Queue {
    if (!ids.length) return q;
    const order = q.shuffle ? shuffleFrom(ids, start, seed) : [...ids];
    const at = q.shuffle ? 0 : Math.max(0, start ? ids.indexOf(start) : 0);
    return { ...q, order, source: [...ids], at, list, seed, current: order[at] };
}

/**
 * The next song: a queued one first, then the list's next. `auto` is a song that ended by itself:
 * then repeat-one plays it again (a press of "next" skips on, as Spotify does). Null when the list
 * is over and nothing repeats: then the player stops at the end of the last song.
 */
export function next(q: Queue, auto: boolean): Queue | null {
    if (auto && q.repeat === 'one' && q.current) return { ...q };
    if (q.upNext.length) return { ...q, upNext: q.upNext.slice(1), current: q.upNext[0] };
    if (!q.order.length) return null;
    if (q.at + 1 < q.order.length) return { ...q, at: q.at + 1, current: q.order[q.at + 1] };
    if (q.repeat === 'off' && auto) return null;
    // round again (a press of "next" on the last song goes round too, as a new shuffle)
    const seed = q.seed + 1, order = q.shuffle ? shuffled(q.source, seed) : q.order;
    return { ...q, order, at: 0, seed, current: order[0] };
}

/** How many seconds into a song "previous" starts it again instead of going back. */
export const RESTART_AFTER = 3;

/** The previous song, or null to start this one again (`pos` seconds in). */
export function prev(q: Queue, pos: number): Queue | null {
    if (pos > RESTART_AFTER || !q.order.length) return null;
    // a queued song playing now: back to the list's song it interrupted
    if (q.current !== q.order[q.at]) return { ...q, current: q.order[q.at] ?? null, at: Math.max(0, q.at) };
    if (q.at > 0) return { ...q, at: q.at - 1, current: q.order[q.at - 1] };
    if (q.repeat === 'all') return { ...q, at: q.order.length - 1, current: q.order[q.order.length - 1] };
    return null;
}

/** Shuffle on or off: the song playing now stays, the rest of the list is shuffled after it (or back in order). */
export function setShuffle(q: Queue, on: boolean, seed = q.seed + 1): Queue {
    if (on === q.shuffle) return q;
    if (!q.source.length) return { ...q, shuffle: on };
    const cur = q.order[q.at] ?? null;
    if (on) return { ...q, shuffle: true, seed, order: shuffleFrom(q.source, cur, seed), at: cur ? 0 : -1 };
    return { ...q, shuffle: false, order: [...q.source], at: cur ? q.source.indexOf(cur) : -1 };
}

/** off → all → one → off */
export const nextRepeat = (r: Repeat): Repeat => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off');

/** "Lägg i kön": after what is queued already. */
export const enqueue = (q: Queue, id: string): Queue => ({ ...q, upNext: [...q.upNext, id] });
/** "Spela härnäst": before what is queued already. */
export const playNext = (q: Queue, id: string): Queue => ({ ...q, upNext: [id, ...q.upNext] });
/** A song taken out of the queue (its place in the queue, not every copy). */
export const unqueue = (q: Queue, i: number): Queue => ({ ...q, upNext: q.upNext.filter((_, j) => j !== i) });

/** What comes after the song playing now, as the queue view lists it: the queued songs, then the list's next (`n` in all). */
export function upcoming(q: Queue, n: number): { queued: string[]; list: string[] } {
    const queued = q.upNext.slice(0, n);
    const list = q.order.slice(q.at + 1, q.at + 1 + Math.max(0, n - queued.length));
    if (q.repeat === 'all' && list.length + queued.length < n && !q.shuffle) list.push(...q.order.slice(0, n - queued.length - list.length));
    return { queued, list };
}

/** The queue with songs the library no longer has left out (a new manifest), or null when nothing is left. */
export function prune(q: Queue, has: (id: string) => boolean): Queue {
    const cur = q.order[q.at];
    const order = q.order.filter(has), source = q.source.filter(has);
    const at = cur && has(cur) ? order.indexOf(cur) : Math.min(q.at, order.length - 1);
    return { ...q, order, source, at, upNext: q.upNext.filter(has), current: q.current && has(q.current) ? q.current : order[at] ?? null };
}
