// The concert in the park: when it is, when its stage stands there, and what is played (docs/design/konsert.md).
// Pure, tested. Nothing is sent: every page reckons it from the clock and the radio's own songs.
import { hashString, songSrc, townStations, type RadioManifest, type RadioPlay, type RadioSong } from '@elmhood/protocol';
import { dayMin, momentOf, weekdayOf, type Limits } from '../world/badWeather.ts';

const MIN = 60_000, HOUR = 60 * MIN, FRIDAY = 4;
/** Fridays, when it begins (minutes into the Swedish day); the stage comes at noon and is gone on Saturday morning. */
export const BEGINS = 19 * 60, COMES = 12 * 60, GOES = 8 * 60;
/** About how long it is (min), and until when the townsfolk are asked to stay. */
export const LONG = 20;
/** The band is on stage before the first song and after the last (ms); between two songs they are clapped for. */
export const HELLO = 12_000, BYE = 25_000, CLAP = 9_000;
/** The weather it is called off in; settled so long before it begins (min). */
export const LIMITS: Limits = { before: 20, after: 40, wind: 9, wet: 1.5 };
export const SETTLED = 60;

/** `?konsert=<min>`: a concert every hour, every day, on every page the same, the timetable so many minutes on; null: as it is. */
export const pretend = { min: null as number | null };

/** The concert whose stage stands in the park at `ms`, or that comes next. `n` counts them. */
export type Concert = { n: number; at: number; from: number; to: number };
export function concertBy(ms: number): Concert {
    if (pretend.min !== null) {
        const n = Math.floor((ms + pretend.min * MIN) / HOUR), at = n * HOUR - pretend.min * MIN;
        return { n, at, from: at, to: at + HOUR };
    }
    const { day } = dayMin(ms), last = day - ((weekdayOf(day) - FRIDAY + 7) % 7);
    const of = (friday: number): Concert => ({ n: Math.floor(friday / 7), at: momentOf(friday, BEGINS), from: momentOf(friday, COMES), to: momentOf(friday + 1, GOES) });
    const c = of(last);
    return ms < c.to ? c : of(last + 7);
}

/** Bands' music, not background. */
const QUIET = new Set(['skogsradion']);
/** Made-up artists whose names could be a real person's: they don't play here. */
export const NAMES: readonly string[] = ['Linnea Vass', 'Elsa Strand', 'Tora Vassvik', 'Vera & Lyktbärarna'];

/** Every song a band here can play, the stations' in turn, always in the same order. */
export function songsFor(m: RadioManifest): RadioSong[] {
    const lists = townStations(m.stations).filter((s) => !QUIET.has(s.id)).map((s) => s.songs.filter((x) => !NAMES.includes(x.artist)).sort((a, b) => hashString(a.id) - hashString(b.id) || (a.id < b.id ? -1 : 1)));
    const out: RadioSong[] = [];
    for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) out.push(l[i]!);
    return out;
}
/** How many songs a concert goes on in the list from the one before it: about as many as it plays. */
const ON = 6;
/** What concert `c` plays, each song at its moment: as many as fit in LONG minutes, others than the week before. */
export function setList(m: RadioManifest, c: Concert): RadioPlay[] {
    const all = songsFor(m), out: RadioPlay[] = [];
    let at = c.at + HELLO;
    for (let i = 0; i < Math.min(ON, all.length); i++) {
        const song = all[(((c.n * ON + i) % all.length) + all.length) % all.length]!;
        if (out.length && at + song.dur * 1000 > c.at + LONG * MIN) break;
        out.push({ src: songSrc(song.file), at, dur: song.dur, kind: 'song', song });
        at += song.dur * 1000 + CLAP;
    }
    return out;
}

/** What happens on stage: nobody there, the band says hello, plays (song `i`, `t` s into it), is clapped for, or says goodbye. */
export type Now = { what: 'off' | 'hello' | 'play' | 'clap' | 'bye'; i: number; t: number };
export function onStage(set: readonly RadioPlay[], c: Concert, ms: number, out: Now = { what: 'off', i: 0, t: 0 }): Now {
    out.what = 'off'; out.i = 0; out.t = 0;
    const last = set.at(-1);
    if (!last || ms < c.at || ms >= last.at + last.dur * 1000 + BYE) return out;
    let i = set.length - 1;
    while (i >= 0 && set[i]!.at > ms) i--;
    if (i < 0) { out.what = 'hello'; out.t = (ms - c.at) / 1000; return out; }
    const s = (ms - set[i]!.at) / 1000;
    out.i = i; out.what = s < set[i]!.dur ? 'play' : i < set.length - 1 ? 'clap' : 'bye';
    out.t = out.what === 'play' ? s : s - set[i]!.dur;
    return out;
}
/** When the last note has been played (ms). */
export const endOf = (set: readonly RadioPlay[], c: Concert) => { const l = set.at(-1); return l ? l.at + l.dur * 1000 : c.at + LONG * MIN; };
