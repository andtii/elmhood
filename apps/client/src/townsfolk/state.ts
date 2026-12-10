// The townsfolk of this client: the network (its own chunk), the people near the player, the clock.
import { serverNow } from '../trains/timetable.ts';
import { eventsData } from '../events/store.ts';
import { forecast, overrides, shownTime } from '../sky/environment.ts';
import { fairWeather, weatherFrom, type Weather } from '../sky/weather.ts';
import { folkTime } from './clock.ts';
import { prepNet } from './net.ts';
import { drawing, venueAt } from './gather.ts';
import { Town, wayAt } from './town.ts';
import { pathAt, type Spot } from './walk.ts';

export const state = {
    /** `?townsfolk=off`: nobody but the players and the commuters */
    off: new URLSearchParams(location.search).get('townsfolk') === 'off',
    /** the browser check's fixed moment (probe.ts), null: the town's clock */
    fixed: null as number | null,
    town: null as Town | null,
    /** who is drawn now (the probe): set by the mounted component */
    drawn: null as (() => [string, number, number][]) | null,
};

let asked = false;
/** Loads the network, once. */
export function loadTown() {
    if (asked || state.off) return;
    asked = true;
    void import('virtual:walknet').then((m) => {
        state.town = new Town(prepNet(m.default.walk), prepNet(m.default.ride));
        state.town.weather = weatherAt;
    });
}

/** The moment the townsfolk are at, at real server time `now`. */
export function townMoment(now = serverNow()): number {
    if (state.fixed !== null) return folkTime(state.fixed, now, true);
    return folkTime(shownTime(now, overrides), now, overrides.hour !== null);
}

let airAt = NaN, air: Weather | null = null, airFrom: unknown = null;
/** What it is like outside at the townsfolk's moment `t`, to the quarter of an hour: the sky's weather, which is
 *  the real time's whatever hour the town shows. */
function weatherAt(t: number): Weather {
    const now = serverNow(), at = Math.floor((now + t - townMoment(now)) / 900_000) * 900_000, f = forecast();
    if (!air || at !== airAt || f !== airFrom) {
        airAt = at; airFrom = f;
        air = { ...((f && weatherFrom(f, at)) ?? fairWeather(new Date(t).getMonth() + 1)), ...overrides.weather };
    }
    return air;
}

/** Has people gather outside where one of the town's real events is on. Now and then. */
export function gatherForEvents(t: number) {
    const town = state.town;
    if (!town) return;
    const on: Parameters<Town['gather']>[0] = [];
    if (eventsData.source === 'live') for (const e of eventsData.events) {
        if (!drawing(e, t)) continue;
        const at = venueAt(town.net, e.place);
        if (at) on.push({ key: `${e.id}:${e.start}`, ...at, start: e.start, end: e.end });
    }
    town.gather(on);
}

const r2 = (v: number) => Math.round(v * 100) / 100;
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
