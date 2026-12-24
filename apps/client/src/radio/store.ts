// The radio's state (docs/design/radio.md): the station you listen to and its volume, kept in
// localStorage (`elmhood:radio`), the manifest (/radio/manifest.json, fetched the first time the
// radio is used). The weather the DJs talk about is the client's shared forecast (sky/environment.ts).
// What each station plays comes from the shared schedule (@elmhood/protocol radio.ts) and the server
// clock, so everyone tuned to a station hears the same thing.
import { signal } from 'sigx';
import {
    hourPlan, plays, stationHere, stationOpen, weatherAt, RADIO_MANIFEST,
    type RadioItem, type RadioManifest, type RadioPlay, type RadioStation, type Weather,
} from '@elmhood/protocol';
import { serverNow } from '../trains/timetable.ts';
import { forecast } from '../sky/environment.ts';
import { loadJson, saveJson } from '../storage.ts';

const KEY = 'elmhood:radio';
const HOUR = 3_600_000;
/** `?radio=off` hides the radio (tests, slow phones). */
export const RADIO_OFF = new URLSearchParams(location.search).get('radio') === 'off';

const kept = (loadJson(KEY) ?? {}) as { station?: unknown; before?: unknown; again?: unknown; volume?: unknown };
const saved = {
    station: typeof kept.station === 'string' ? kept.station : '',
    before: typeof kept.before === 'string' ? kept.before : '',
    again: typeof kept.again === 'string' ? kept.again : '',
    volume: typeof kept.volume === 'number' ? Math.min(1, Math.max(0, kept.volume)) : 0.8,
};

export const radio = signal({
    /** the tuned station's id, '' when the radio is off */
    station: saved.station,
    /** what was on before a place's station (`places`) was chosen: back to it when the player leaves */
    before: saved.before,
    /** a place's station that played when the player left the place: it comes on again when they are back */
    again: saved.again,
    /** the places the player is at now (`atPlace`): a place's station can be chosen only there */
    here: [] as string[],
    volume: saved.volume,
    manifest: null as RadioManifest | null,
    failed: false,
    /** sound is held back by the browser until a tap or a key (iOS, autoplay rules) */
    blocked: false,
    /** bumped when the banner should show (tuning in, a new song) */
    banner: 0,
    /** bumped every second while the radio or its panel is on, for the HUD */
    tick: 0,
});

const save = () => saveJson(KEY, { station: radio.station, before: radio.before, again: radio.again, volume: radio.volume });

let loading: Promise<RadioManifest | null> | null = null;
/** The manifest, fetched once. */
export function loadManifest(): Promise<RadioManifest | null> {
    loading ??= fetch(RADIO_MANIFEST).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m: RadioManifest | null) => {
        if (!m || m.v !== 1 || !Array.isArray(m.stations)) { radio.failed = true; loading = null; return null; }
        radio.manifest = m;
        settle();
        return m;
    });
    return loading;
}

export const stationById = (id: string): RadioStation | null => radio.manifest?.stations.find((s) => s.id === id) ?? null;

/** The stations that can be chosen here, in the wheel's order: a place's own first, so it is one press away. */
export const openStations = (): RadioStation[] => {
    const all = radio.manifest?.stations.filter((s) => stationOpen(s, radio.here)) ?? [];
    return [...all.filter((s) => s.places?.length), ...all.filter((s) => !s.places?.length)];
};

/** A station that can be heard here, by id; null for one of another place's (or none). */
export const openById = (id: string): RadioStation | null => { const st = stationById(id); return st && stationOpen(st, radio.here) ? st : null; };

export function tune(id: string) {
    if (id === radio.station) return;
    const st = id ? stationById(id) : null;
    if (st && !stationOpen(st, radio.here)) return;   // another place's station: not here
    const cur = stationById(radio.station);
    // chosen away from (or turned off) by the player at its place: it doesn't come on by itself next time
    if (cur?.places?.length || st?.places?.length) radio.again = '';
    // from an everywhere station (or off) to a place's: remember where we were, to go back there
    if (st?.places?.length) { if (!cur?.places?.length) radio.before = radio.station; } else radio.before = '';
    radio.station = id;
    save();
    if (id) { radio.banner++; void loadManifest(); }
}

export function setVolume(v: number) {
    radio.volume = Math.min(1, Math.max(0, v));
    save();
}

/** The player is at a place (a game's own, as a station's `places` names it) until the returned function is
 *  called (once, however often). Its stations can be chosen meanwhile; leaving, a station of it goes back to
 *  what played before it, or off, and comes on again the next time. */
export function atPlace(id: string): () => void {
    radio.here = [...radio.here, id];
    if (radio.again) void loadManifest().then(() => { if (openById(radio.again)) tune(radio.again); });
    let gone = false;
    return () => {
        if (gone) return;
        gone = true;
        const i = radio.here.indexOf(id);
        radio.here = radio.here.filter((_, j) => j !== i);
        settle();
    };
}

/** Whatever is chosen but can't be heard here (gone from the manifest, or another place's) gives way:
 *  to what was on before it, else off. */
function settle() {
    const m = radio.manifest;
    if (!m || !radio.station) return;
    const to = stationHere(m.stations, radio.here, radio.station, radio.before);
    if (to === radio.station) return;
    if (stationById(radio.station)?.places?.length) radio.again = radio.station;
    radio.station = to;
    radio.before = '';
    save();
    if (to) radio.banner++;
}

/** The next station in the wheel's order, then off, then the first again (Y): only those heard here. */
export async function nextStation() {
    const m = await loadManifest();
    if (!m) return;
    const ids = ['', ...openStations().map((s) => s.id)];
    tune(ids[(ids.indexOf(radio.station) + 1) % ids.length]);
}

// ---------- the weather ----------

/** The weather at a moment, from SMHI via /weather: null without a forecast (the DJ says the time only). */
export const weatherNow = (at: number): Weather | null => { const f = forecast(); return f ? weatherAt(f, at) : null; };

// ---------- the schedule ----------

const items = new Map<string, RadioItem[]>();
/** A station's items in an hour (cached: a handful of hours at a time). */
export function hourItems(st: RadioStation, hour: number): RadioItem[] {
    const k = `${st.id}:${hour}`;
    let it = items.get(k);
    if (!it) {
        if (items.size > 24) items.clear();
        it = hourPlan(radio.manifest!, st, hour);
        items.set(k, it);
    }
    return it;
}

/** The files a station plays around `at`: this hour's and the next one's. */
export function playsAround(st: RadioStation, at: number): RadioPlay[] {
    const h = Math.floor(at / HOUR);
    return [h, h + 1].flatMap((x) => plays(st, hourItems(st, x), weatherNow));
}

/** The item on air on a station now, and the next ones. */
export function nowOn(st: RadioStation, at = serverNow()): { item: RadioItem | null; next: RadioItem[] } {
    const h = Math.floor(at / HOUR);
    const all = [...hourItems(st, h), ...hourItems(st, h + 1)];
    const i = all.findIndex((x) => x.at + x.dur * 1000 > at);
    if (i < 0) return { item: null, next: [] };
    const cur = all[i].at <= at ? all[i] : null;
    return { item: cur, next: all.slice(cur ? i + 1 : i, (cur ? i + 1 : i) + 3) };
}

/** What an item is, in Swedish, for the HUD. */
export function describe(st: RadioStation, it: RadioItem | null): { title: string; sub: string } {
    if (!it) return { title: st.name, sub: 'Paus' };
    switch (it.kind) {
        case 'song': return { title: it.song.title, sub: it.song.artist };
        case 'ad': return it.ad.kind === 'real' ? { title: 'Reklam', sub: it.ad.advertiser ?? '' }
            : { title: it.ad.kind === 'promo' ? 'Reklam för Elmhood' : 'Reklam (på skoj)', sub: it.ad.advertiser ?? '' };
        case 'report': return { title: `${st.dj}: tid och väder`, sub: 'Väder från SMHI' };
        case 'ident': return { title: st.name, sub: `${st.freq} MHz` };
        default: return { title: `${st.dj} pratar`, sub: st.name };
    }
}
