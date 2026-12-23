// The townsfolk of this client: the network (its own chunk), the people near the player, the clock.
import { r2 } from '@elmhood/protocol';
import { serverNow } from '../trains/timetable.ts';
import { timed } from '../meter/timing.ts';
import { eventsData } from '../events/store.ts';
import { forecast, overrides, shownTime } from '../sky/environment.ts';
import { fairWeather, weatherFrom, type Weather } from '../sky/weather.ts';
import { folkTime } from './clock.ts';
import { prepNet, type NetJson } from '@elmhood/walk';
import townNets from 'virtual:walknets';
import region from '../../../../town/region.json';
import { nearTown, type TownBox } from '../world/stream/towns.ts';
import { drawing, facing, gathersAt, venueAt, vertexBy } from './gather.ts';
import { CROWD, LAND, STAGE } from '../konsert/place.ts';
import { drawsCrowd } from '../konsert/state.ts';
import { postHere } from './postHere.ts';
import { Town, wayAt } from './town.ts';
import { pathAt, type Spot } from '@elmhood/walk';
import { watched } from '../version/watch.ts';
import type { Closing } from '@elmhood/protocol';
import { closings, CROSSINGS, CROSSINGS_OFF } from '../crossings/store.ts';

export const state = {
    /** `?townsfolk=off`: nobody but the players and the commuters */
    off: new URLSearchParams(location.search).get('townsfolk') === 'off',
    /** the browser check's fixed moment (probe.ts), null: the town's clock */
    fixed: null as number | null,
    town: null as Town | null,
    /** who is drawn now (the probe): set by the mounted component */
    drawn: null as (() => [string, number, number][]) | null,
};

type Nets = { default: Record<'walk' | 'ride', NetJson> & { people: number } };
/** Älmhult's people ('') and those of the region's towns near the player, by key */
const towns = new Map<string, Town | null>();
/** whose people are drawn: '' Älmhult, else a town's key (world/stream/towns.ts) */
let here = '';
const boxes = region.towns as TownBox[];

function make(key: string, load: () => Promise<Nets>) {
    towns.set(key, null);
    void load().then((m) => {
        if (!towns.has(key)) return; // let go while it came
        const t = timed('bybor', () => new Town(prepNet(m.default.walk), prepNet(m.default.ride), m.default.people));
        t.weather = weatherAt;
        t.crossings = CROSSINGS_OFF ? [] : CROSSINGS.filter((c) => c.area === key);
        t.closings = closingsAt;
        towns.set(key, t);
        if (here === key) state.town = t;
    });
}

const almhult = () => watched(() => import('virtual:walknet'))();
let asked = false;
/** Loads the network of the town the player at (x, z) is in (Älmhult's, or a town's of the region), once. */
export function loadTown(x: number, z: number) {
    if (asked || state.off) return;
    asked = true;
    here = nearTown(boxes, (k) => k in townNets, x, z, '');
    make(here, here === '' ? almhult : townNets[here]!);
}

/** The player is at (x, z): near a town of the region its people are fetched and drawn instead
 *  of Älmhult's, and let go again away from it. Now and then. */
export function followPlayer(x: number, z: number) {
    if (!asked) return;
    const key = nearTown(boxes, (k) => k in townNets, x, z, here);
    if (key === here) return;
    here = key;
    // Älmhult's stays once it is here (it is the one most come back to); a town's is let go
    for (const k of [...towns.keys()]) if (k !== '' && k !== key) towns.delete(k);
    if (!towns.has(key)) make(key, key === '' ? almhult : townNets[key]!);
    state.town = towns.get(key) ?? null;
}

/** The moment the townsfolk are at, at real server time `now`. */
export function townMoment(now = serverNow()): number {
    if (state.fixed !== null) return folkTime(state.fixed, now, true);
    return folkTime(shownTime(now, overrides), now, overrides.hour !== null);
}

const told: Closing[] = [];
/** The level crossings' closings (crossings/store.ts) on the townsfolk's clock: the trains run by the real one. */
function closingsAt(): readonly Closing[] {
    const now = serverNow(), off = townMoment(now) - now, list = closings(now);
    if (off === 0) return list;
    told.length = 0;
    for (const c of list) told.push({ ...c, warn: c.warn + off, up: c.up + off });
    return told;
}

let airAt = NaN, air: Weather | null = null, airFrom: unknown = null;
/** What it is like outside at the townsfolk's moment `t`, to the quarter of an hour: the sky's weather, which is
 *  the real time's whatever hour the town shows. */
export function weatherAt(t: number): Weather {
    const now = serverNow(), at = Math.floor((now + t - townMoment(now)) / 900_000) * 900_000, f = forecast();
    if (!air || at !== airAt || f !== airFrom) {
        airAt = at; airFrom = f;
        air = { ...((f && weatherFrom(f, at)) ?? fairWeather(new Date(t).getMonth() + 1)), ...overrides.weather };
    }
    return air;
}

/** The post on its rounds near (x, z) at the townsfolk's moment `t`. Now and then. */
export function postRounds(t: number, x: number, z: number, view: number) {
    if (state.town) postHere(state.town, here, t, x, z, view);
}

/** Where the concert's guests leave the way, and where each stands on the lawn, facing the stage. */
let crowdAt: number | null = null;
const SPOTS = CROWD.map((p) => ({ ...p, yaw: facing(p.x, p.z, STAGE.x, STAGE.z) }));

/** Has people gather outside where one of the town's real events is on. Now and then. */
export function gatherForEvents(t: number) {
    const town = state.town;
    if (!town) return;
    const on: Parameters<Town['gather']>[0] = [];
    // a town of the region has places with the same names (an ishall), but not Älmhult's events
    if (gathersAt(here, eventsData.source)) for (const e of eventsData.events) {
        if (!drawing(e, t)) continue;
        const at = venueAt(town.net, e.place);
        if (at) on.push({ key: `${e.id}:${e.start}`, ...at, start: e.start, end: e.end });
    }
    // the concert in the park (konsert/), by the shared clock whatever hour the people here live in (?time=)
    const now = serverNow(), k = here === '' ? drawsCrowd(now) : null;
    if (k) {
        crowdAt ??= vertexBy(town.net, LAND.x, LAND.z, 25);
        if (crowdAt >= 0) on.push({ key: k.key, v: crowdAt, door: -1, start: k.start + t - now, end: k.end + t - now, spots: SPOTS });
    }
    town.gather(on);
}

/** Everyone near the player on their shared walk at server time `t`: the same on every client. */
export function folk(t = serverNow()): [string, number, number][] {
    const out: [string, number, number][] = [], o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    if (!state.town) return out;
    const m = townMoment(t);
    for (const [id, k] of state.town.walkers) {
        const s = wayAt(k, m);
        if (s < 0 || s > k.path.len) continue;
        pathAt(k.path, s, o);
        out.push([id, r2(o.x), r2(o.z)]);
    }
    return out;
}
export const folkDrawn = () => state.drawn?.() ?? [];
