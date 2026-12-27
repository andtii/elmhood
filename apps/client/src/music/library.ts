// The music player's library (pure, tested): every song the radio has (town/radio/manifest.json),
// once each, and the playlists made from them. Nothing here is written by hand: a new song in the
// manifest is on its station's playlist, its moods' playlists, its artist's and its album's at once.
import { hashString, type RadioManifest, type RadioSong } from '@elmhood/protocol';

export type Track = RadioSong & {
    /** the station it was made for, and every station that plays it */
    station: string; stations: string[];
    /** the station's colour: the generated cover's */
    color: string;
};

export type PlaylistKind = 'all' | 'liked' | 'station' | 'mood' | 'artist' | 'album' | 'search';
export type Playlist = { id: string; kind: PlaylistKind; name: string; sub: string; color: string; tracks: Track[] };

/** The moods a tag stands for, in the order the home page lists them (a tag not here isn't a playlist). */
export const MOODS: Record<string, string> = {
    summer: 'Sommar', winter: 'Vinter', party: 'Fest', evening: 'Kväll', night: 'Natt',
    morning: 'Morgon', slow: 'Lugnt', lofi: 'Lo-fi', instrumental: 'Instrumentalt',
};
/** A playlist is made only of this many songs or more (one song isn't a list). */
export const MIN_LIST = 2;

/** Every song once, in the manifest's order. A place's station (`places`) has its songs here only
 *  with `placed`: for an admin, until it is settled that everybody may have them. */
export function tracksOf(m: RadioManifest, placed: boolean): Track[] {
    const seen = new Map<string, Track>();
    for (const st of m.stations.filter((x) => placed || !x.places?.length)) {
        for (const s of st.songs) {
            const t = seen.get(s.id);
            if (t) { if (!t.stations.includes(st.id)) t.stations.push(st.id); continue; }
            seen.set(s.id, { ...s, station: st.id, stations: [st.id, ...(s.also ?? []).filter((x) => x !== st.id)], color: st.color });
        }
    }
    return [...seen.values()];
}

const total = (ts: Track[]) => ts.reduce((s, t) => s + t.dur, 0);

/** "8 låtar · 28 min" */
export function listSub(ts: Track[]): string {
    const min = Math.round(total(ts) / 60);
    return `${ts.length} ${ts.length === 1 ? 'låt' : 'låtar'} · ${min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`}`;
}

/** Every playlist: all songs, the liked ones, a station's, a mood's, an artist's and an album's. */
export function playlists(m: RadioManifest, tracks: Track[], liked: readonly string[]): Playlist[] {
    const out: Playlist[] = [];
    const add = (id: string, kind: PlaylistKind, name: string, color: string, ts: Track[], sub?: string) =>
        out.push({ id, kind, name, color, tracks: ts, sub: sub ?? listSub(ts) });
    if (tracks.length) add('all', 'all', 'Alla låtar', '#F2C14E', tracks);
    const likedTracks = liked.map((id) => tracks.find((t) => t.id === id)).filter((t): t is Track => !!t);
    add('liked', 'liked', 'Gillade låtar', '#C9503A', likedTracks, likedTracks.length ? undefined : 'Tryck på hjärtat vid en låt');
    // a place's station (`places`) is chosen only there: its songs are the player's, the station no list
    for (const st of m.stations.filter((x) => !x.places?.length)) {
        const ts = tracks.filter((t) => t.stations.includes(st.id));
        if (ts.length) add(`station:${st.id}`, 'station', st.name, st.color, ts);
    }
    for (const [tag, name] of Object.entries(MOODS)) {
        const ts = tracks.filter((t) => t.tags?.includes(tag));
        if (ts.length >= MIN_LIST) add(`mood:${tag}`, 'mood', name, moodColour(tag), ts);
    }
    for (const a of [...new Set(tracks.map((t) => t.artist))].sort((x, y) => x.localeCompare(y, 'sv'))) {
        const ts = tracks.filter((t) => t.artist === a);
        add(`artist:${a}`, 'artist', a, ts[0].color, ts);
    }
    for (const a of [...new Set(tracks.map((t) => t.album).filter((x): x is string => !!x))].sort((x, y) => x.localeCompare(y, 'sv'))) {
        const ts = tracks.filter((t) => t.album === a);
        add(`album:${a}`, 'album', a, ts[0].color, ts, `${ts[0].artist} · ${listSub(ts)}`);
    }
    return out;
}

const MOOD_COLOURS: Record<string, string> = {
    summer: '#E8A33D', winter: '#6FA8C9', party: '#D9548B', evening: '#B0603F', night: '#3D4F8A',
    morning: '#D9B44A', slow: '#6E8F7A', lofi: '#7E5BC9', instrumental: '#4F8C8C',
};
export const moodColour = (tag: string) => MOOD_COLOURS[tag] ?? '#5B6B8C';

// ---------- search ----------

/** Text as search compares it: lower case, no accents (å, ä and ö too: "malmo" finds "Malmö"). */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** The songs every word of `q` is found in (title, artist, album, station name, moods), best first:
 *  a title that starts with the words, then an artist that does, then the rest in the library's order. */
export function search(m: RadioManifest, tracks: Track[], q: string): Track[] {
    const words = fold(q).split(' ').filter(Boolean);
    if (!words.length) return [];
    const names = new Map(m.stations.map((s) => [s.id, s.name]));
    const scored: [number, number, Track][] = [];
    tracks.forEach((t, i) => {
        const hay = fold([t.title, t.artist, t.album ?? '', ...t.stations.map((s) => names.get(s) ?? ''), ...(t.tags ?? []).map((x) => MOODS[x] ?? x)].join(' '));
        if (!words.every((w) => hay.includes(w))) return;
        const q1 = words.join(' ');
        const rank = fold(t.title).startsWith(q1) ? 0 : fold(t.artist).startsWith(q1) ? 1 : 2;
        scored.push([rank, i, t]);
    });
    return scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}

// ---------- covers ----------

const hex = (c: number) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0');
/** `colour` turned towards black (k < 0) or white (k > 0), k in -1..1. */
export function shade(colour: string, k: number): string {
    const n = parseInt(colour.replace('#', '').slice(0, 6), 16);
    if (!Number.isFinite(n)) return colour;
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => (k < 0 ? c * (1 + k) : c + (255 - c) * k));
    return `#${ch.map(hex).join('')}`;
}

/**
 * The cover of a song or a list that has no picture: its colour in one of six patterns picked by
 * its id, the same everywhere. Returns a CSS background.
 */
export function coverStyle(id: string, colour: string): string {
    const h = hashString(id), a = shade(colour, -0.45), b = colour, c = shade(colour, 0.35);
    const deg = (h >> 3) % 360, x = 20 + ((h >> 9) % 60), y = 20 + ((h >> 15) % 60);
    switch (h % 6) {
        case 0: return `radial-gradient(circle at ${x}% ${y}%, ${c} 0 18%, transparent 19%), linear-gradient(${deg}deg, ${a}, ${b})`;
        case 1: return `repeating-linear-gradient(${deg}deg, ${b} 0 14px, ${a} 14px 28px)`;
        case 2: return `radial-gradient(circle at ${x}% 100%, ${c} 0 22%, ${b} 23% 42%, ${a} 43%)`;
        case 3: return `linear-gradient(${deg}deg, ${a} 0 50%, transparent 50%), linear-gradient(${deg + 90}deg, ${b}, ${c})`;
        case 4: return `repeating-radial-gradient(circle at ${x}% ${y}%, ${b} 0 10px, ${a} 10px 20px)`;
        default: return `conic-gradient(from ${deg}deg at ${x}% ${y}%, ${a}, ${b}, ${c}, ${a})`;
    }
}

/** "3:47" */
export const clock = (s: number) => {
    const t = Math.max(0, Math.floor(s));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
