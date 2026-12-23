// The bus timetable (town/buses.json, loaded once; near a town of the region with buses its own,
// town/areas/<key>/buses.json instead: towns.ts) and the live feed from the game server (GET /buses,
// polled every POLL_MS while the page is visible: the server spends its Trafiklab quota only while
// somebody asks; one feed for every town). The clock is the shared server clock (serverNow).
// Without a server, or without a Trafiklab key there, buses run on the timetable.
//
// Dev: ?buses=7.5 pretends it is always 07:30 Swedish time on the next weekday (to watch the
// morning buses at any hour); ?buses=off hides them.
import { whenStanding } from '../start/standing.ts';
import { signal } from 'sigx';
import { BUSES_PATH, swedishDay, type BusLive, type Closing } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { gameUrl, poll } from '../net/poll.ts';
import { timed } from '../meter/timing.ts';
import { startTimetable } from '../trains/timetable.ts';
import { CROSSINGS, closings } from '../crossings/store.ts';
import { BusWaits, liveDelays, serviceBase, type Live, type Prepared } from '@elmhood/buses';
import region from '../../../../town/region.json';
import { behindCars } from './behindCars.ts';
import { areaKey, type TownBox } from '../world/stream/towns.ts';
import { BusTowns, RETRY_MS, Together } from './towns.ts';
import { LINE_TOWNS, withLine } from './line.ts';
import { ready } from './ready.ts';
import type { BusTimetable } from '@elmhood/protocol';
import { watched } from '../version/watch.ts';

const POLL_MS = 20000;

export const buses = signal({
    ready: false,
    source: 'timetable' as string,      // 'live' | 'timetable'
    note: '',
    version: 0,
});

let live: BusLive | null = null;
/** The closings as they are on the buses' clock (?buses=H moves that). */
let moved: readonly Closing[] = [], movedOf: readonly Closing[] | null = null, movedBy = 0;
function busClosings(t: number): readonly Closing[] {
    const by = busOffset(), list = closings(t - by);
    if (!by) return list;
    if (list !== movedOf || by !== movedBy) {
        movedOf = list; movedBy = by;
        moved = list.map((c) => ({ ...c, warn: c.warn + by, down: c.down + by, from: c.from + by, to: c.to + by, up: c.up + by }));
    }
    return moved;
}
/** What the buses do at closed level crossings. */
export const busWaits = new BusWaits(CROSSINGS, busClosings, () => behindCars.rooms);
let delays: Live = { delay: new Map(), canceled: new Set(), waits: busWaits };

const towns = region.towns as TownBox[];
/** the towns' timetables, each its own chunk, fetched only near the town */
const townFiles = import.meta.glob<{ default: unknown }>('../../../../town/areas/*/buses.json');
const places = new BusTowns<Prepared>(towns, (k) => townFiles[`../../../../town/areas/${k}/buses.json`],
    (tt) => timed('bussar', () => ready(tt)), () => recompute(), Date.now, Object.values(LINE_TOWNS));

/** The lines between the towns (town/bus-lines/<name>.json, line.ts), each its own chunk: fetched only after the first
 *  picture and only for a town it joins, laid over that town's timetable once it comes. Meanwhile, or when it
 *  failed (fetched again RETRY_MS later), the town's own trips run, cut at its edge. */
const lineFiles = import.meta.glob<{ default: unknown }>('../../../../town/bus-lines/*.json');
const lines = new Map<string, BusTimetable | null>(), lineRetry = new Map<string, number>();
/** Once for all that were asked for together: each time the timetable, the stops, their signs and the buses drawn are made again. */
const linesCome = new Together(() => places.relay((key, tt) => {
    for (const [n, l] of lines) if (l && LINE_TOWNS[n]!.includes(key)) tt = withLine(tt, l);
    return tt;
}));
let drawn = false;
function wantLines() {
    if (!drawn) return;
    for (const [name, keys] of Object.entries(LINE_TOWNS)) {
        const file = lineFiles[`../../../../town/bus-lines/${name}.json`];
        if (!file || lines.has(name) || !keys.includes(places.area) || Date.now() < (lineRetry.get(name) ?? 0)) continue;
        lines.set(name, null);
        linesCome.add(file().then((m) => { lines.set(name, m.default as BusTimetable); },
            (e) => { lines.delete(name); lineRetry.set(name, Date.now() + RETRY_MS); throw e; }));
    }
}
/** Buses.tsx has drawn a picture: the lines may come now. */
export function busesDrawn() {
    if (drawn) return;
    drawn = true;
    wantLines();
}

/** The timetable of the buses shown: Älmhult's, or the town's the player is at. */
export const busPlan = (): Prepared | null => places.plan();
export const busDelays = () => delays;
/** A town's timetable when the world has it ('' Älmhult's), for the town map (map/buses.ts). */
export const townPlan = (key: string): Prepared | undefined => places.plans.get(key) ?? undefined;
/** Älmhult's timetable, whatever town the player is at (the station's monitors). */
export const homePlan = (): Prepared | null => places.plans.get('') ?? null;
let homeDelays: Live = delays;
export const homeBusDelays = () => homeDelays;

let askedOp: string | undefined;
/** the plans `delays` and `homeDelays` were worked out for */
let delaysOf: Prepared | null = null, homeOf: Prepared | null = null;

/** The delays of the timetables shown, from the last live feed (again when the town changes; a town
 *  of another operator asks for its live data at once). */
function recompute() {
    const op = busPlan()?.tt.op;
    if (started && busPlan() && op !== askedOp) { askedOp = op; void askBuses(); return; }
    const p = busPlan(), home = homePlan();
    // each eases from what it showed (plan.ts Live.ease), while it is the same plan
    if (p) { delays = { ...liveDelays(p, live, delaysOf === p ? delays : null), waits: busWaits }; delaysOf = p; }
    if (home) { homeDelays = home === p ? delays : { ...liveDelays(home, live, homeOf === home ? homeDelays : null), waits: busWaits }; homeOf = home; }
    buses.version++;
}
/** The name of the town whose buses are shown. */
export const busTown = (): string => towns.find((t) => t.name !== 'Älmhult' && areaKey(t.name) === places.area)?.name ?? 'Älmhult';

/** The player is at (x, z) (`riding`: on a bus, whose town stays): near a town with buses of its own, its timetable is fetched and its buses shown. */
export function followBuses(x: number, z: number, riding: boolean) {
    if (!started) return;
    places.follow(x, z, riding);
    wantLines();
}

const url = gameUrl(BUSES_PATH);
const q = new URLSearchParams(location.search).get('buses');
export const BUSES_OFF = q === 'off';
const fakeHour = q && q !== 'off' && Number.isFinite(Number(q)) ? Number(q) : null;
let fakeBase = 0, fakeDay = 0;

/** The time buses are drawn at: the server clock, or the ?buses=H dev clock. */
export function busNow(): number {
    const t = serverNow();
    const prepared = homePlan();
    if (fakeHour == null || !prepared) return t;
    if (!fakeBase) {
        // the next Tuesday-Thursday in the timetable, at that hour, running on in real time
        const d = prepared.tt.dates.find((x) => x >= swedishDay(t) && [2, 3, 4].includes(new Date(Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8))).getUTCDay()));
        fakeDay = d ? serviceBase(d) : t - fakeHour * 3600000;
        fakeBase = fakeDay + fakeHour * 3600000 - t;
    }
    return t + fakeBase;
}

/** Under ?buses=H: move the dev clock on to `s` seconds into its service day (never back), so a
 *  check needn't wait while a bus stands. Returns how far it moved (s); 0 without ?buses=H. */
export function busSkipTo(s: number): number {
    const now = busNow();
    if (fakeHour == null || !fakeBase) return 0;
    const by = Math.max(0, fakeDay + s * 1000 - now);
    fakeBase += by;
    return by / 1000;
}

/** How far the buses' clock is ahead of the server clock (ms): 0 but under ?buses=H. */
export function busOffset(): number {
    return busNow() - serverNow();
}

/** The live feed the world follows now, and whose it is ('krono' or 'skane'), for the town map. */
export const worldFeed = (): { op: string; live: BusLive | null } => ({ op: askedOp ?? 'krono', live });

/** Another operator's live feed, for the town map while it shows that operator's towns (map/buses.ts). */
export async function fetchBusFeed(op: string): Promise<BusLive | null> {
    const r = await fetch(`${url}?op=${op}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${r.status}`);
    const b = (await r.json()) as BusLive;
    return b.source === 'live' && fakeHour == null ? b : null;
}

async function askBuses() {
    try {
        // the live data of the operator whose buses are shown (none said: Länstrafiken Kronoberg's)
        const op = busPlan()?.tt.op;
        askedOp = op;
        const r = await fetch(op ? `${url}?op=${op}` : url, { cache: 'no-store' });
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
    recompute();
}

let started = false;

export function startBuses() {
    if (started || BUSES_OFF) return;
    started = true;
    startTimetable();
    // (not needed to stand in town: the ground comes first)
    whenStanding(() => {
        void places.load('', () => watched(() => import('../../../../town/buses.json'))()).then(() => {
            buses.ready = true;
            // for scripted checks (like window.__traffic)
            (window as unknown as { __buses: unknown }).__buses = { plan: busPlan, delays: () => delays, now: busNow, live: () => live, state: buses, town: busTown };
            poll(askBuses, POLL_MS);
        });
    });
}
