// IKEA commuters: who travels when, and where each one is at a given moment. Like the trains and
// the deer they are not network entities: every client derives the same people from the shared
// timetable, the tile's routes and the server clock, so all players see the same crowd.
//
//   arrive  people get off a stopping train, walk from their spot on the platform to the route,
//           over the footbridge to the IKEA side, and are gone at the route's end
//   depart  people come back from the IKEA side, wait on the platform, and board at departure
//   town    people who live in town walk from the square over the bridge (and home again),
//           not tied to a train
//
// Rush hours (Swedish time, weekdays): 06-09 arriving, 15:30-17 leaving. Weekends are quiet.
import type { TrainCall } from '@elmhood/protocol';
import { hashStr, rng } from '../world/nature/rand.ts';

export type P3 = [number, number, number];
/** One route as a tile's `commuters.ts` gives it (see town/tiles/+0_+0/commuters.ts). */
export type RouteSpec = { id: string; platform: string | null; wait: [number, number][]; pts: P3[]; weight: number };
export type Route = RouteSpec & { cum: number[]; len: number };

export type TripKind = 'arrive' | 'depart' | 'town';
export type Trip = {
    id: string; kind: TripKind; route: Route; seed: number;
    /** the spot on the platform (arrive: where they get off; depart: where they wait) */
    spot: P3 | null;
    /** +1: platform/town -> work, -1: work -> platform/town */
    dir: 1 | -1;
    start: number;       // ms: starts walking
    speed: number;       // m/s
    until: number;       // ms: gone (depart: boards the train; others: when the walk ends)
    lane: number;        // metres to the right of the route's centre line
};

export type Pose = { x: number; y: number; z: number; yaw: number; speed: number; visible: boolean };

const MIN = 60000;
const cache = new Map<string, Trip[]>();
const BASE: Record<string, number> = { oresund: 18, pagatag: 10, krosatag: 10, regional: 10, sj: 4 };
const WEEKEND = 0.2;

export function prepRoute(r: RouteSpec): Route {
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + seg(r.pts[i - 1], r.pts[i]));
    return { ...r, cum, len: cum[cum.length - 1] ?? 0 };
}
const seg = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[2] - a[2]);

// ---- Swedish clock ---------------------------------------------------------------------------
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/**
 * Dev: `?commuters=7.5` pretends it is always that hour of a weekday (7.5 = morning rush,
 * 16.25 = afternoon rush), so you can watch the crowds at any time.
 */
let forced: number | null = null;
export function forceHour(h: number | null) { forced = h; cache.clear(); }
if (typeof location !== 'undefined') {
    const q = Number(new URLSearchParams(location.search).get('commuters'));
    if (q > 0 && q < 24) forced = q;
}

/** Hours since midnight in Sweden, and whether it is a Saturday or Sunday. */
export function swedish(ms: number): { h: number; weekend: boolean } {
    if (forced != null) return { h: forced, weekend: false };
    let h = 0, m = 0, wd = '';
    for (const p of fmt.formatToParts(ms)) {
        if (p.type === 'hour') h = Number(p.value);
        else if (p.type === 'minute') m = Number(p.value);
        else if (p.type === 'weekday') wd = p.value;
    }
    return { h: h + m / 60, weekend: wd === 'Sat' || wd === 'Sun' };
}

/** How many of a full train's commuters get off (arrive) or on (depart) at this hour. */
export function rush(kind: 'arrive' | 'depart', h: number): number {
    if (h < 5 || h >= 23) return 0;
    if (kind === 'arrive') {
        if (h < 6) return 0.25;
        if (h < 6.5) return 0.6;
        if (h < 8.5) return 1;
        if (h < 9.25) return 0.5;
        return 0.1;
    }
    if (h >= 15.25 && h < 15.5) return 0.5;
    if (h >= 15.5 && h < 17) return 1;
    if (h >= 17 && h < 17.75) return 0.5;
    return 0.1;
}
/** People per minute walking over from (morning) or back to (afternoon) the square. */
export function townRate(h: number): { to: number; home: number } {
    const to = h >= 6.5 && h < 8.5 ? 0.7 : h >= 6 && h < 9 ? 0.3 : 0.03;
    const home = h >= 15.5 && h < 17 ? 0.7 : h >= 15 && h < 17.5 ? 0.3 : 0.03;
    return { to: h < 6 || h >= 22 ? 0 : to, home: h < 6 || h >= 22 ? 0 : home };
}

const pick = (...v: (number | undefined)[]) => v.find((x) => x != null && x > 0);
const stochastic = (x: number, r: () => number) => Math.floor(x + r());

function choose(routes: Route[], r: () => number): Route {
    const total = routes.reduce((s, x) => s + x.weight, 0);
    let u = r() * total;
    for (const x of routes) { u -= x.weight; if (u <= 0) return x; }
    return routes[routes.length - 1];
}
function spotOn(route: Route, r: () => number, h: (x: number, z: number) => number): P3 | null {
    const w = route.wait;
    if (w.length < 2) return null;
    const t = r(), i = Math.min(w.length - 2, Math.floor(t * (w.length - 1))), f = t * (w.length - 1) - i;
    const x = w[i][0] + (w[i + 1][0] - w[i][0]) * f + (r() - 0.5) * 2.4;
    const z = w[i][1] + (w[i + 1][1] - w[i][1]) * f + (r() - 0.5) * 2.4;
    return [x, h(x, z), z];
}

/** Full walking length of a trip (platform spot to route start, then the route). */
export function tripLength(t: Trip) {
    return t.route.len + (t.spot ? seg(t.spot, t.route.pts[0]) : 0);
}

/**
 * The commuters of one train call. `platformOf` maps a track to its platform; `h` gives the
 * platform top (ground + platform height) for the waiting spots.
 */
export function callTrips(c: TrainCall, routes: Route[], platformOf: (track: string) => string | null, h: (x: number, z: number) => number): Trip[] {
    if (c.canceled || c.pass || c.kind === 'freight' || !c.track) return [];
    const p = platformOf(c.track);
    const rs = routes.filter((r) => r.platform != null && r.platform === p);
    if (!rs.length) return [];
    const out: Trip[] = [];
    const base = BASE[c.kind] ?? 6;
    const ta = pick(c.arrAct, c.arrEst, c.arr), td = pick(c.depAct, c.depEst, c.dep);
    if (ta != null) {
        const r = rng(hashStr(`arr:${c.id}:${c.ident}`));
        const { h: hr, weekend } = swedish(ta);
        const n = stochastic(base * rush('arrive', hr) * (weekend ? WEEKEND : 1), r);
        for (let i = 0; i < n; i++) {
            const route = choose(rs, r), speed = 1.25 + r() * 0.35;
            const trip: Trip = { id: `a:${c.id}:${i}`, kind: 'arrive', route, seed: hashStr(`a:${c.id}:${i}`), spot: spotOn(route, r, h), dir: 1, start: ta + 15000 + r() * 60000, speed, until: 0, lane: (r() - 0.5) * 0.8 };
            trip.until = trip.start + (tripLength(trip) / speed) * 1000;
            out.push(trip);
        }
    }
    if (td != null) {
        const r = rng(hashStr(`dep:${c.id}:${c.ident}`));
        const { h: hr, weekend } = swedish(td);
        const n = stochastic(base * rush('depart', hr) * (weekend ? WEEKEND : 1), r);
        for (let i = 0; i < n; i++) {
            const route = choose(rs, r), speed = 1.25 + r() * 0.35;
            const trip: Trip = { id: `d:${c.id}:${i}`, kind: 'depart', route, seed: hashStr(`d:${c.id}:${i}`), spot: spotOn(route, r, h), dir: -1, start: 0, speed, until: td + 4000 + r() * 6000, lane: (r() - 0.5) * 0.8 };
            const there = td - (1 + r() * 8) * MIN;          // on the platform 1-9 min before
            trip.start = there - (tripLength(trip) / speed) * 1000;
            out.push(trip);
        }
    }
    return out;
}

/** Town commuters starting in the minute `m` (epoch minutes). */
export function townTrips(m: number, routes: Route[]): Trip[] {
    const rs = routes.filter((r) => r.platform == null);
    if (!rs.length) return [];
    const { h, weekend } = swedish(m * MIN);
    const rate = townRate(h), k = weekend ? WEEKEND : 1;
    const r = rng(hashStr(`town:${m}`));
    const out: Trip[] = [];
    for (const [dir, n] of [[1, stochastic(rate.to * k, r)], [-1, stochastic(rate.home * k, r)]] as const) {
        for (let i = 0; i < n; i++) {
            const route = choose(rs, r), speed = 1.2 + r() * 0.4, start = m * MIN + r() * MIN;
            out.push({ id: `t:${m}:${dir}:${i}`, kind: 'town', route, seed: hashStr(`t:${m}:${dir}:${i}`), spot: null, dir, start, speed, until: start + (route.len / speed) * 1000, lane: (r() - 0.5) * 0.8 });
        }
    }
    return out;
}

/** Everyone out and about at `t` (ms). */
export function tripsAt(t: number, calls: TrainCall[], routes: Route[], platformOf: (track: string) => string | null, h: (x: number, z: number) => number): Trip[] {
    const out: Trip[] = [];
    for (const c of calls) {
        const ta = pick(c.arrAct, c.arrEst, c.arr), td = pick(c.depAct, c.depEst, c.dep);
        // arrivals walk for a few minutes after; departures start up to ~12 min before
        const near = (ta != null && t >= ta - MIN && t <= ta + 8 * MIN) || (td != null && t >= td - 15 * MIN && t <= td + MIN);
        if (!near) continue;
        for (const trip of tripCache(c, routes, platformOf, h)) if (t >= trip.start && t < trip.until) out.push(trip);
    }
    const m = Math.floor(t / MIN);
    for (let k = m - 4; k <= m; k++) for (const trip of townTrips(k, routes)) if (t >= trip.start && t < trip.until) out.push(trip);
    return out;
}
function tripCache(c: TrainCall, routes: Route[], platformOf: (track: string) => string | null, h: (x: number, z: number) => number) {
    const key = `${c.id}|${c.track}|${pick(c.arrAct, c.arrEst, c.arr)}|${pick(c.depAct, c.depEst, c.dep)}|${routes.length}`;
    let v = cache.get(key);
    if (!v) {
        if (cache.size > 400) cache.clear();
        v = callTrips(c, routes, platformOf, h);
        cache.set(key, v);
    }
    return v;
}

/** Where a trip's walker is at `t`. */
export function tripPose(trip: Trip, t: number, out: Pose): Pose {
    out.visible = t >= trip.start && t < trip.until;
    if (!out.visible) return out;
    const L = tripLength(trip);
    let s = ((t - trip.start) / 1000) * trip.speed;
    out.speed = trip.speed;
    if (s >= L) { s = L; out.speed = 0; }     // arrived: standing (waiting for the train)
    // chainage along the walk in the platform -> work direction
    const f = trip.dir === 1 ? s : L - s;
    const lead = trip.spot ? seg(trip.spot, trip.route.pts[0]) : 0;
    // the walk as one polyline: [spot, ...route] (lead = the spot's segment)
    const { pts, cum } = trip.route;
    const P = (k: number): P3 => (trip.spot ? (k === 0 ? trip.spot : pts[k - 1]) : pts[k]);
    const C = (k: number) => (trip.spot ? (k === 0 ? 0 : lead + cum[k - 1]) : cum[k]);
    const n = pts.length + (trip.spot ? 1 : 0);
    let i = 0;
    while (i < n - 2 && C(i + 1) < f) i++;
    const a = P(i), b = P(i + 1) ?? a, l = C(i + 1) - C(i);
    const u = l > 0 ? Math.min(1, Math.max(0, (f - C(i)) / l)) : 0;
    const dirOf = (p: P3, q: P3): [number, number] => { const dx = q[0] - p[0], dz = q[2] - p[2], d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; };
    const [tx, tz] = dirOf(a, b);
    // the side offset turns with the corners over a metre or so on each side, so no one jumps
    let [nx, nz] = [tx, tz];
    const into = (f - C(i)), left = C(i + 1) - f, R = 1.2;
    if (into < R && i > 0) { const [px, pz] = dirOf(P(i - 1), a), w = 0.5 + 0.5 * (into / R); nx = px + (tx - px) * w; nz = pz + (tz - pz) * w; }
    else if (left < R && i + 2 < n) { const [qx, qz] = dirOf(b, P(i + 2)), w = 0.5 - 0.5 * (left / R); nx = tx + (qx - tx) * w; nz = tz + (qz - tz) * w; }
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    // the walker's own lane: to one side of the line, keeping to the right whichever way they go
    const lane = trip.lane * trip.dir;
    out.x = a[0] + (b[0] - a[0]) * u - nz * lane;
    out.z = a[2] + (b[2] - a[2]) * u + nx * lane;
    out.y = a[1] + (b[1] - a[1]) * u;
    if (out.speed > 0) out.yaw = Math.atan2(-tx * trip.dir, -tz * trip.dir);
    else out.yaw = trip.seed % 628 / 100;   // waiting: some face one way, some another
    return out;
}
