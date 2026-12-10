// The townsfolk of this client: the network (its own chunk), the people near the player, the clock.
import { serverNow } from '../trains/timetable.ts';
import { overrides, shownTime } from '../sky/environment.ts';
import { folkTime } from './clock.ts';
import { prepNet } from './net.ts';
import { Town } from './town.ts';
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
    void import('virtual:walknet').then((m) => { state.town = new Town(prepNet(m.default.walk), prepNet(m.default.ride)); });
}

/** The moment the townsfolk are at, at real server time `now`. */
export function townMoment(now = serverNow()): number {
    if (state.fixed !== null) return folkTime(state.fixed, now, true);
    return folkTime(shownTime(now, overrides), now, overrides.hour !== null);
}

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Everyone near the player on their shared walk at server time `t`: the same on every client. */
export function folk(t = serverNow()): [string, number, number][] {
    const out: [string, number, number][] = [], o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    if (!state.town) return out;
    const m = townMoment(t);
    for (const [id, k] of state.town.walkers) {
        const s = ((m - k.w.start) / 1000) * k.w.speed;
        if (s < 0 || s > k.path.len) continue;
        pathAt(k.path, s, o);
        out.push([id, r2(o.x), r2(o.z)]);
    }
    return out;
}
export const folkDrawn = () => state.drawn?.() ?? [];
