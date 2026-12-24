// The radio's schedule: what each station plays at any moment, from the manifest and the clock
// alone (docs/design/radio.md, "Programming"). Pure and shared, like the trains' timetable: every
// client computes the same items at the same server time, so everyone tuned to a station hears the
// same thing, and nothing about the radio goes over the network.
//
// Hour blocks: Sweden's offset from UTC is whole hours, so its local hours start on UTC hours and an
// hour's plan depends only on its index (ms / 3 600 000) and the manifest, never on the hour before.
// Each hour is filled from the station's format clock (`ident`, `report`, `song`, `link`, `ads:N`),
// round after round, with whatever still fits before the top of the next hour. Items are never cut.
//
// Determinism: picks use 32-bit integer hashes of the station, the hour and the slot (Math.imul,
// exact everywhere), and sorting is by stable keys.
import { toSwedish } from './events.ts';
import { hashString } from './hash.ts';
import { report, type Weather } from './radioTalk.ts';

export const RADIO_MANIFEST = '/radio/manifest.json';

const HOUR = 3_600_000;

/** A song with its audio: `file` under /radio/songs/. */
export type RadioSong = {
    id: string; title: string; artist: string; dur: number; file: string; tags?: string[];
    /** other stations that play it too (the music player lists it on their playlists) */
    also?: string[];
    /** the music player's: the album it is on, and its cover, a 600 px JPEG under /radio/covers/ */
    album?: string; cover?: string;
    /** the hash of its words, when it has any (an instrumental has none) */
    words?: string;
};

/**
 * Where a song's audio, its cover and its words (a plain text file, made from its .md at build time)
 * are served. Every name carries a hash of what it holds, so each is cached for good: new audio, a
 * new picture or new words is a new name.
 */
export const songSrc = (file: string) => `/radio/songs/${encodeURIComponent(file)}`;
export const coverSrc = (file: string) => `/radio/covers/${encodeURIComponent(file)}`;
export const lyricsSrc = (id: string, words: string) => `/radio/lyrics/${encodeURIComponent(id)}-${words}.txt`;

export type RadioStation = {
    id: string; name: string; freq: string; color: string;
    /** the DJ's name; '' while the station has no DJ (then nothing is voiced for it) */
    dj: string;
    ads: boolean;
    clock: string[];
    /** every rendered voice clip, key → seconds: /radio/voice/<id>/<key>.mp3 */
    clips: Record<string, number>;
    /** each clip's content hash (`pnpm radio manifest`): served as /radio/clips/<id>/<key>.<hash>.mp3,
     *  cached for good, so a release fetches only the clips that changed. Left out: the plain name */
    hashes?: Record<string, string>;
    /** seconds for a report slot: the longest report this DJ can say */
    report: number;
    songs: RadioSong[];
    /** heard only at these places (a game's own, as `atPlace` names it in the client): the radio offers it
     *  there and nowhere else, and the music player never has its songs. Left out: everywhere */
    places?: string[];
};

/** Whether a station can be chosen where the player is now (`here`: the places they are at). */
export const stationOpen = (st: RadioStation, here: readonly string[]): boolean =>
    !st.places?.length || st.places.some((p) => here.includes(p));

/** The stations heard all over town: not those of some places only. */
export const townStations = (stations: readonly RadioStation[]): RadioStation[] => stations.filter((s) => !s.places?.length);

/** The station of a place, whose songs a game there plays as its own music; null when it has none. */
export const stationAt = (stations: readonly RadioStation[], place: string): RadioStation | null =>
    stations.find((s) => s.places?.includes(place)) ?? null;

/** The station to play, given the one chosen and the one before it (chosen before a place's station):
 *  the chosen while it can be heard here, else the one before, else off (''). */
export function stationHere(stations: readonly RadioStation[], here: readonly string[], chosen: string, before: string): string {
    const open = (id: string) => { const st = stations.find((s) => s.id === id); return !!st && stationOpen(st, here); };
    return open(chosen) ? chosen : open(before) ? before : '';
}

export type RadioAd = {
    id: string; kind: 'parody' | 'promo' | 'real'; dur: number;
    /** real ads: who pays, their page, the days (Swedish dates, inclusive), stations, plays per hour, weight */
    advertiser?: string; link?: string; from?: string; to?: string; stations?: string[]; maxPerHour?: number; weight?: number;
    /** when it may play: morning 05–10, day 10–17, evening 17–23, night 23–05 (Swedish time); all day when left out */
    dayparts?: string[];
    /** the clip's content hash, as a station's `hashes` */
    hash?: string;
};

export type RadioManifest = {
    v: 1;
    stations: RadioStation[];
    /** /radio/voice/ads/ad.<id>.mp3 */
    ads: RadioAd[];
    /** at most this many seconds of ads an hour, and the same ad at most once in this many seconds */
    adSeconds: number; adGap: number;
};

export type RadioItem =
    | { kind: 'ident' | 'link' | 'intro' | 'outro'; at: number; dur: number; key: string }
    | { kind: 'report'; at: number; dur: number }
    | { kind: 'song'; at: number; dur: number; song: RadioSong }
    | { kind: 'ad'; at: number; dur: number; ad: RadioAd };

/** One file to play: what the player gets. `at` is server ms, `dur` seconds. */
export type RadioPlay = {
    src: string; at: number; dur: number;
    kind: RadioItem['kind'];
    song?: RadioSong; ad?: RadioAd;
};

/** Seconds between items: a breath between talk, songs a little closer. */
export const GAP = 0.6;
/** Seconds between the sentences of a report. */
export const REPORT_PAUSE = 0.35;
/** An ident at most this often (ms). */
export const IDENT_EVERY = 90_000;
/** A report at most this often (ms): the time isn't news every minute. */
export const REPORT_EVERY = 10 * 60_000;
/** The share of songs a DJ introduces, and of songs a DJ names afterwards (in thousandths). */
const INTRO_PER_MILLE = 400, OUTRO_PER_MILLE = 250;

// ---------- hashing ----------

/** A well-mixed 32-bit hash of a few integers. */
export function hashInts(...xs: number[]): number {
    let h = 0x9e3779b9;
    for (const x of xs) {
        h = Math.imul(h ^ (x | 0), 0x85ebca6b);
        h ^= h >>> 13;
        h = Math.imul(h, 0xc2b2ae35);
        h ^= h >>> 16;
    }
    return h >>> 0;
}

// ---------- clips ----------

/** The clips of a key and its variants (`key`, `key~2`, …) that exist. */
function variants(clips: Record<string, number>, key: string): string[] {
    const out: string[] = [];
    if (key in clips) out.push(key);
    for (let n = 2; `${key}~${n}` in clips; n++) out.push(`${key}~${n}`);
    return out;
}

/** The variant of `key` said in the hour of `at`: the same for everyone (and `pnpm radio report`). */
export function pickVariant(clips: Record<string, number>, key: string, at: number): string | null {
    const vs = variants(clips, key);
    return vs.length ? vs[Math.floor(at / HOUR) % vs.length] : null;
}

/** Numbered clips with this prefix ("ident.", "link."), sorted. */
function numbered(clips: Record<string, number>, prefix: string): string[] {
    return Object.keys(clips).filter((k) => k.startsWith(prefix) && !k.includes('~')).sort();
}

// ---------- songs ----------

/** The station's songs in the day's order (Swedish date): a seeded shuffle, the same for everyone. */
export function dayOrder(st: RadioStation, day: number): RadioSong[] {
    const out = [...st.songs].sort((a, b) => (a.id < b.id ? -1 : 1));
    const seed = hashString(st.id);
    for (let i = out.length - 1; i > 0; i--) {
        const j = hashInts(seed, day, i) % (i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** Where hour `h` (0..23, Swedish) starts in the day's order: roughly where the hour before ended. */
function songStart(st: RadioStation, localHour: number): number {
    const n = st.songs.length;
    if (!n) return 0;
    const avg = st.songs.reduce((s, x) => s + x.dur, 0) / n;
    const perHour = Math.max(1, Math.round((HOUR / 1000) * 0.75 / Math.max(60, avg)));
    return (localHour * perHour) % n;
}

// ---------- ads ----------

const dateOf = (local: number) => new Date(local).toISOString().slice(0, 10);

/** An ad's daypart for a Swedish hour (0..23). */
export const daypart = (h: number) => (h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 23 ? 'evening' : 'night');

/** Whether an ad may air on this station on this Swedish date and hour at all. */
export function adAllowed(ad: RadioAd, st: RadioStation, date: string, hour = 12): boolean {
    if (!st.ads) return false;
    if (ad.dayparts?.length && !ad.dayparts.includes(daypart(hour))) return false;
    if (ad.stations?.length && !ad.stations.includes(st.id)) return false;
    if (ad.from && date < ad.from) return false;
    if (ad.to && date > ad.to) return false;
    return ad.dur > 0;
}

// ---------- an hour ----------

/** Every item station `st` plays in hour `hour` (ms / 3 600 000), in order, all ending by the next hour. */
export function hourPlan(m: RadioManifest, st: RadioStation, hour: number): RadioItem[] {
    const start = hour * HOUR, end = start + HOUR;
    const local = toSwedish(start), localHour = new Date(local).getUTCHours();
    const day = Math.floor(local / 86_400_000), date = dateOf(local);
    const order = dayOrder(st, day);
    const idents = numbered(st.clips, 'ident.'), links = numbered(st.clips, 'link.');
    const ads = m.ads.filter((a) => adAllowed(a, st, date, localHour));
    const sid = hashString(st.id);

    const items: RadioItem[] = [];
    let t = start, slot = 0, songAt = songStart(st, localHour), lastReport = -Infinity, adSecs = 0;
    const adPlays = new Map<string, number[]>();
    const fits = (dur: number) => t + dur * 1000 <= end;
    const push = (it: RadioItem) => { items.push(it); t = it.at + (it.dur + GAP) * 1000; };
    // idents and links in a shuffled round each hour: none again until all have been played
    const rounds = new Map<string[], number>();
    const nextOf = (keys: string[], salt: number) => {
        if (!keys.length) return null;
        const i = rounds.get(keys) ?? 0, n = keys.length, lap = Math.floor(i / n);
        const order = [...keys];
        for (let k = n - 1; k > 0; k--) { const j = hashInts(sid, hour, salt, lap, k) % (k + 1); [order[k], order[j]] = [order[j], order[k]]; }
        return order[i % n];
    };
    const roundClip = (kind: 'ident' | 'link', keys: string[], salt: number) => {
        // an ident at most every 90 s (a station with no songs yet would play little else)
        if (kind === 'ident' && items.some((x) => x.kind === 'ident' && t - x.at < IDENT_EVERY)) return false;
        if (!clip(kind, nextOf(keys, salt))) return false;
        rounds.set(keys, (rounds.get(keys) ?? 0) + 1);
        return true;
    };

    const clip = (kind: 'ident' | 'link' | 'intro' | 'outro', key: string | null) => {
        if (!key) return false;
        const dur = st.clips[key];
        if (!dur || !fits(dur)) return false;
        push({ kind, at: t, dur, key });
        return true;
    };

    const song = () => {
        for (let k = 0; k < order.length; k++) {
            const s = order[(songAt + k) % order.length];
            const intro = hashInts(sid, hour, slot, 1) % 1000 < INTRO_PER_MILLE ? pickVariant(st.clips, `song.${s.id}.intro`, start) : null;
            const introDur = intro ? st.clips[intro] + GAP : 0;
            if (!fits(s.dur + introDur)) continue;
            songAt += k + 1;
            if (intro) clip('intro', intro);
            push({ kind: 'song', at: t, dur: s.dur, song: s });
            if (hashInts(sid, hour, slot, 2) % 1000 < OUTRO_PER_MILLE) clip('outro', pickVariant(st.clips, `song.${s.id}.outro`, start));
            return true;
        }
        return false;
    };

    const ad = () => {
        const ok = ads.filter((a) => {
            if (adSecs + a.dur > m.adSeconds || !fits(a.dur)) return false;
            const plays = adPlays.get(a.id) ?? [];
            if (a.maxPerHour !== undefined && plays.length >= a.maxPerHour) return false;
            return plays.every((p) => t - p >= m.adGap * 1000);
        });
        if (!ok.length) return false;
        const total = ok.reduce((s, a) => s + (a.weight ?? 1), 0);
        let r = (hashInts(sid, hour, slot, 3) % 10_000) / 10_000 * total;
        let a = ok[ok.length - 1];
        for (const x of ok) { r -= x.weight ?? 1; if (r < 0) { a = x; break; } }
        adPlays.set(a.id, [...(adPlays.get(a.id) ?? []), t]);
        adSecs += a.dur;
        push({ kind: 'ad', at: t, dur: a.dur, ad: a });
        return true;
    };

    if (!st.clock.length) return items;
    // round after round of the clock, until a whole round adds nothing
    for (let round = 0; round < 1000; round++) {
        let added = false;
        for (const tok of st.clock) {
            slot++;
            if (tok === 'ident') added = roundClip('ident', idents, 4) || added;
            else if (tok === 'link') added = roundClip('link', links, 5) || added;
            else if (tok === 'song') added = song() || added;
            else if (tok === 'report') {
                if (t - lastReport < REPORT_EVERY || !st.report || !fits(st.report)) continue;
                lastReport = t;
                push({ kind: 'report', at: t, dur: st.report });
                added = true;
            } else if (tok.startsWith('ads:')) {
                const n = Number(tok.slice(4)) || 0;
                for (let i = 0; i < n; i++) { slot++; added = ad() || added; }
            }
        }
        if (!added) break;
    }
    return items;
}

// ---------- files to play ----------

/** Where a voice clip is served: under its content hash when the manifest has one (cached for good:
 *  a clip that didn't change keeps its address across releases), else under its plain name. */
export const clipSrc = (st: string, key: string, hash?: string) =>
    hash ? `/radio/clips/${st}/${encodeURIComponent(key)}.${hash}.mp3` : `/radio/voice/${st}/${encodeURIComponent(key)}.mp3`;

/** The sentences of the report that starts at `at`, one after another: greeting, time, weather. */
export function reportPlays(st: RadioStation, at: number, w: Weather | null): RadioPlay[] {
    const out: RadioPlay[] = [];
    let t = at;
    for (const p of report(at, w)) {
        const key = pickVariant(st.clips, p.key, at);
        if (!key) continue;
        const dur = st.clips[key];
        out.push({ src: clipSrc(st.id, key, st.hashes?.[key]), at: t, dur, kind: 'report' });
        t += (dur + REPORT_PAUSE) * 1000;
    }
    // a report never runs into the next item: drop sentences past its slot (the weather goes first)
    return out.filter((p) => p.at + p.dur * 1000 <= at + st.report * 1000);
}

/** The files an hour's items play: a report becomes its sentences, with the weather at its time. */
export function plays(st: RadioStation, items: RadioItem[], weatherAt: (at: number) => Weather | null): RadioPlay[] {
    const out: RadioPlay[] = [];
    for (const it of items) {
        if (it.kind === 'report') out.push(...reportPlays(st, it.at, weatherAt(it.at)));
        else if (it.kind === 'song') out.push({ src: songSrc(it.song.file), at: it.at, dur: it.dur, kind: 'song', song: it.song });
        else if (it.kind === 'ad') out.push({ src: clipSrc('ads', `ad.${it.ad.id}`, it.ad.hash), at: it.at, dur: it.dur, kind: 'ad', ad: it.ad });
        else out.push({ src: clipSrc(st.id, it.key, st.hashes?.[it.key]), at: it.at, dur: it.dur, kind: it.kind });
    }
    return out;
}

/** The item on air at `at` (or null in a gap) and the one after it, looking into the next hour. */
export function onAir(m: RadioManifest, st: RadioStation, at: number, plan = (h: number) => hourPlan(m, st, h)):
    { item: RadioItem | null; next: RadioItem | null } {
    const h = Math.floor(at / HOUR);
    const all = [...plan(h), ...plan(h + 1)];
    let item: RadioItem | null = null, next: RadioItem | null = null;
    for (const it of all) {
        if (it.at <= at && at < it.at + it.dur * 1000) item = it;
        else if (it.at > at) { next = it; break; }
    }
    return { item, next };
}
