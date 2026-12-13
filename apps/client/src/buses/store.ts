// The bus timetable (town/buses.json, loaded once) and the live feed from the game server (GET
// /buses, polled every POLL_MS while the page is visible: the server spends its Trafiklab quota
// only while somebody asks). The clock is the shared server clock (serverNow).
// Without a server, or without a Trafiklab key there, buses run on the timetable.
//
// Dev: ?buses=7.5 pretends it is always 07:30 Swedish time on the next weekday (to watch the
// morning buses at any hour); ?buses=off hides them.
import { signal } from 'sigx';
import { BUSES_PATH, type BusLive, type BusTimetable } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { gameUrl, poll } from '../net/poll.ts';
import { timed } from '../meter/timing.ts';
import { startTimetable } from '../trains/timetable.ts';
import { liveDelays, prepare, serviceBase, stockholmDate, type Live, type Prepared } from './plan.ts';

const POLL_MS = 20000;

export const buses = signal({
    ready: false,
    source: 'timetable' as string,      // 'live' | 'timetable'
    note: '',
    version: 0,
});

let prepared: Prepared | null = null;
let live: BusLive | null = null;
let delays: Live = { delay: new Map(), canceled: new Set() };

export const busPlan = () => prepared;
export const busDelays = () => delays;

const url = gameUrl(BUSES_PATH);
const q = new URLSearchParams(location.search).get('buses');
export const BUSES_OFF = q === 'off';
const fakeHour = q && q !== 'off' && Number.isFinite(Number(q)) ? Number(q) : null;
let fakeBase = 0;

/** The time buses are drawn at: the server clock, or the ?buses=H dev clock. */
export function busNow(): number {
    const t = serverNow();
    if (fakeHour == null || !prepared) return t;
    if (!fakeBase) {
        // the next Tuesday-Thursday in the timetable, at that hour, running on in real time
        const d = prepared.tt.dates.find((x) => x >= stockholmDate(t) && [2, 3, 4].includes(new Date(Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8))).getUTCDay()));
        fakeBase = (d ? serviceBase(d) : t) + fakeHour * 3600000 - t;
    }
    return t + fakeBase;
}

/** How far the buses' clock is ahead of the server clock (ms): 0 but under ?buses=H. */
export function busOffset(): number {
    return busNow() - serverNow();
}

async function askBuses() {
    try {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) throw new Error(`${r.status}`);
        const b = (await r.json()) as BusLive;
        live = b.source === 'live' && fakeHour == null ? b : null;
        buses.source = live ? 'live' : 'timetable';
        buses.note = b.note;
    } catch {
        live = null;
        buses.source = 'timetable';
        buses.note = 'game server not reachable: timetable only';
    }
    if (prepared) delays = liveDelays(prepared, live);
    buses.version++;
}

let started = false;

export function startBuses() {
    if (started || BUSES_OFF) return;
    started = true;
    startTimetable();
    void import('../../../../town/buses.json').then((m) => {
        prepared = timed('bussar', () => prepare(m.default as unknown as BusTimetable));
        buses.ready = true;
        // for scripted checks (like window.__traffic)
        (window as unknown as { __buses: unknown }).__buses = { plan: () => prepared, delays: () => delays, now: busNow, live: () => live, state: buses };
        poll(askBuses, POLL_MS);
    });
}
