// The radio's state (docs/design/radio.md): the station you listen to and its volume, kept in
// localStorage (`elmhood:radio`), the manifest (/radio/manifest.json, fetched the first time the
// radio is used) and the weather the DJs talk about (/weather, polled only while the radio plays).
// What each station plays comes from the shared schedule (@elmhood/protocol radio.ts) and the server
// clock, so everyone tuned to a station hears the same thing.
import { signal } from 'sigx';
import {
    hourPlan, plays, weatherAt, RADIO_MANIFEST, WEATHER_PATH,
    type RadioItem, type RadioManifest, type RadioPlay, type RadioStation, type Weather,
} from '@elmhood/protocol';
import { serverNow } from '../trains/timetable.ts';

const KEY = 'elmhood:radio';
const HOUR = 3_600_000;
/** `?radio=off` hides the radio (tests, slow phones). */
export const RADIO_OFF = new URLSearchParams(location.search).get('radio') === 'off';

type Saved = { station: string; volume: number };
function load(): Saved {
    try {
        const j = JSON.parse(localStorage.getItem(KEY) ?? '{}');
        return { station: typeof j.station === 'string' ? j.station : '', volume: typeof j.volume === 'number' ? Math.min(1, Math.max(0, j.volume)) : 0.8 };
    } catch { return { station: '', volume: 0.8 }; }
}
const saved = load();

export const radio = signal({
    /** the tuned station's id, '' when the radio is off */
    station: saved.station,
    volume: saved.volume,
    manifest: null as RadioManifest | null,
    failed: false,
    /** sound is held back by the browser until a tap or a key (iOS, autoplay rules) */
    blocked: false,
    /** bumped when the banner should show (tuning in, a new song) */
    banner: 0,
    /** bumped every second while the radio or its panel is on, for the HUD */
    tick: 0,
    weather: 0,
});

const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ station: radio.station, volume: radio.volume })); } catch { /* private mode */ } };

let loading: Promise<RadioManifest | null> | null = null;
/** The manifest, fetched once. */
export function loadManifest(): Promise<RadioManifest | null> {
    loading ??= fetch(RADIO_MANIFEST).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m: RadioManifest | null) => {
        if (!m || m.v !== 1 || !Array.isArray(m.stations)) { radio.failed = true; loading = null; return null; }
        radio.manifest = m;
        if (radio.station && !m.stations.some((s) => s.id === radio.station)) radio.station = '';
        return m;
    });
    return loading;
}

export const stationById = (id: string): RadioStation | null => radio.manifest?.stations.find((s) => s.id === id) ?? null;

export function tune(id: string) {
    if (id === radio.station) return;
    radio.station = id;
    save();
    if (id) { radio.banner++; void loadManifest(); pollWeather(); }
}

export function setVolume(v: number) {
    radio.volume = Math.min(1, Math.max(0, v));
    save();
}

/** The next station in the wheel's order, then off, then the first again (Y). */
export async function nextStation() {
    const m = await loadManifest();
    if (!m) return;
    const ids = ['', ...m.stations.map((s) => s.id)];
    tune(ids[(ids.indexOf(radio.station) + 1) % ids.length]);
}

// ---------- the weather ----------

let forecast: unknown = null;
let weatherTimer = 0;
function pollWeather() {
    if (weatherTimer) return;
    const get = () => {
        if (!radio.station || document.hidden) return;
        fetch(WEATHER_PATH).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { forecast = j; radio.weather++; } }).catch(() => {});
    };
    get();
    weatherTimer = window.setInterval(get, 15 * 60_000);
}
/** The weather at a moment, from SMHI via /weather: null without a forecast (the DJ says the time only). */
export const weatherNow = (at: number): Weather | null => (forecast ? weatherAt(forecast, at) : null);
if (radio.station) pollWeather();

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
