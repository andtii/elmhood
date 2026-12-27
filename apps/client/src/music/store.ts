// The music player's state: the library (from the radio's manifest, so a song the radio has is a
// song the player has), the queue, what plays, and what this device remembers (`elmhood:music`:
// liked songs, volume, shuffle and repeat, the list and song you were on and how far in). Unlike
// the radio, the player is yours alone: you pick the song, it starts from the beginning, nobody
// else hears it, and nothing is sent.
import { effect, signal } from 'sigx';
import { lyricsSrc, type RadioManifest } from '@elmhood/protocol';
import { loadJson, saveJson } from '../storage.ts';
import { account } from '../account/store.ts';
import { isAdmin } from '../account/members.ts';
import { loadManifest, radio, RADIO_OFF } from '../radio/store.ts';
import { playlists, search, tracksOf, type Playlist, type Track } from './library.ts';
import { emptyQueue, prune, type Repeat } from './queue.ts';
import { songCache } from './songCache.ts';

const KEY = 'elmhood:music';
/** `?music=off` hides the player (and `?radio=off`: the songs are the radio's). */
export const MUSIC_OFF = RADIO_OFF || new URLSearchParams(location.search).get('music') === 'off';

export type View = 'home' | 'list' | 'now' | 'queue';

type Kept = { volume?: unknown; liked?: unknown; shuffle?: unknown; repeat?: unknown; list?: unknown; song?: unknown; pos?: unknown };
const kept = (loadJson(KEY) ?? {}) as Kept;
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 2000) : []);

export const music = signal({
    tracks: [] as Track[],
    queue: { ...emptyQueue(), shuffle: kept.shuffle === true, repeat: (['off', 'all', 'one'].includes(kept.repeat as string) ? kept.repeat : 'off') as Repeat },
    /** the sound is going (or about to: loading) */
    playing: false,
    /** waiting for the network */
    loading: false,
    /** seconds into the song, and its length */
    pos: typeof kept.pos === 'number' && kept.pos > 0 ? kept.pos : 0,
    dur: 0,
    volume: typeof kept.volume === 'number' ? Math.min(1, Math.max(0, kept.volume)) : 0.8,
    liked: strings(kept.liked),
    /** the panel: the page it shows, the list it shows, what is searched for */
    view: 'home' as View,
    listId: '',
    query: '',
    /** a short word under the controls ("I kön", "Låten går inte att spela") until this time (ms) */
    note: '', noteUntil: 0,
    /** bumped when the banner should show (a new song while the panel is closed) */
    banner: 0,
    /** bumped when lyrics arrive */
    words: 0,
    failed: false,
});

/** The song and list the player was on when the page was closed, until the library has loaded. */
const resume = { list: typeof kept.list === 'string' ? kept.list : '', song: typeof kept.song === 'string' ? kept.song : '' };

export function save() {
    const q = music.queue;
    saveJson(KEY, { volume: music.volume, liked: music.liked, shuffle: q.shuffle, repeat: q.repeat, list: q.list, song: q.current ?? '', pos: Math.floor(music.pos) });
}

let loading: Promise<RadioManifest | null> | null = null;
/** The library, from the radio's manifest (fetched once). */
export function loadLibrary(): Promise<RadioManifest | null> {
    loading ??= loadManifest().then((m) => {
        if (!m) { music.failed = true; loading = null; return null; }
        music.failed = false;
        void songCache.prune(new Set(tracksOf(m, true).map((t) => t.file)));
        gather(m);
        return m;
    });
    return loading;
}

/** The songs this player may have (tracksOf), and the queue with only those. */
function gather(m: RadioManifest) {
    music.tracks = tracksOf(m, isAdmin(account.info));
    const has = (id: string) => music.tracks.some((t) => t.id === id);
    if (music.queue.current) music.queue = prune(music.queue, has);
    // back on the song you left, paused where you were (nothing plays by itself)
    else if (resume.song && has(resume.song)) ready(resume.song, resume.list);
    else music.pos = 0;
}
// signed in or out with the library here: the songs are another's
let admin = isAdmin(account.info);
effect(() => {
    const now = isAdmin(account.info);
    if (now === admin) return;
    admin = now;
    queueMicrotask(() => { if (music.tracks.length && radio.manifest) gather(radio.manifest); });
});

/** Song `id` is the chosen one, in list `listId` (else all songs), not playing. */
function ready(id: string, listId: string) {
    const list = listById(listId) ?? listById('all')!;
    const ids = list.tracks.map((t) => t.id);
    const order = ids.includes(id) ? ids : [id];
    music.queue = { ...music.queue, order, source: order, at: order.indexOf(id), current: id, list: list.id };
}

/** A shared link (share.ts): song `id` from its start, ready for a tap on play. False: there is no such song. */
export async function chooseShared(id: string): Promise<boolean> {
    await loadLibrary();
    const t = trackById(id);
    if (!t) return false;
    ready(id, `station:${t.station}`);
    music.pos = 0;
    show('now');
    return true;
}

export const trackById = (id: string | null): Track | null => (id ? music.tracks.find((t) => t.id === id) ?? null : null);
export const current = (): Track | null => trackById(music.queue.current);

/** Every playlist now (the liked one changes as you like songs). */
export const allLists = (): Playlist[] => (radio.manifest ? playlists(radio.manifest, music.tracks, music.liked) : []);
export const listById = (id: string): Playlist | null => {
    if (id === 'search') {
        const ts = radio.manifest ? search(radio.manifest, music.tracks, music.query) : [];
        return { id: 'search', kind: 'search', name: `Sökning: ${music.query}`, sub: '', color: '#5B6B8C', tracks: ts };
    }
    return allLists().find((l) => l.id === id) ?? null;
};

export const isLiked = (id: string) => music.liked.includes(id);
export function toggleLike(id: string) {
    music.liked = isLiked(id) ? music.liked.filter((x) => x !== id) : [id, ...music.liked];
    note(isLiked(id) ? 'Sparad i Gillade låtar' : 'Borttagen ur Gillade låtar');
    save();
}

export function note(text: string, ms = 2200) { music.note = text; music.noteUntil = Date.now() + ms; }

export function show(view: View, listId?: string) {
    music.view = view;
    if (listId !== undefined) music.listId = listId;
}

// ---------- lyrics ----------

const words = new Map<string, string | null | Promise<void>>();
/**
 * A song's words: a string, null for none (an instrumental: the manifest says so, nothing is
 * fetched), undefined while they are fetched. Their file's name carries their hash, so the browser
 * keeps them for good.
 */
export function lyricsOf(t: Track): string | null | undefined {
    if (!t.words) return null;
    const w = words.get(t.id);
    if (w === undefined) {
        words.set(t.id, fetch(lyricsSrc(t.id, t.words)).then((r) => (r.ok ? r.text() : null)).catch(() => null).then((x) => {
            words.set(t.id, x && x.trim() && !x.trimStart().startsWith('<') ? x : null);
            music.words++;
        }));
        return undefined;
    }
    return w instanceof Promise ? undefined : w;
}
