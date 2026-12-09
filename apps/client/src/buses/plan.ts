// Where each bus is, as a pure function of the timetable (town/buses.json), the live feed (GET
// /buses) and the shared server clock: every client computes the same bus at the same place, as
// with the trains. No three.js here; tested in plan.test.ts.
//
// - A trip's times are GTFS times: seconds after midnight of its service day in Swedish time
//   (precisely "noon minus 12 h", which is what `serviceBase` gives on DST days too).
// - Between two stops a bus speeds up and slows down (a trapezoid speed profile); at a stop it
//   stands at least MIN_DWELL s; at the first stop of a trip that starts in town it waits LAYOVER s,
//   and at a terminus in town it stands TERMINUS s before it goes out of service.
// - Delay: a GPS fix on the trip's shape inside the town gives the delay there; else the
//   TripUpdates prediction for the trip (at its first stop in town, or for the whole trip); else 0.
import { lonLatToWorld, type BusLive, type BusTimetable, type BusTrip } from '@elmhood/protocol';

export const MIN_DWELL = 14;        // s at every stop
export const LAYOVER = 150;         // s standing at the first stop before a trip that starts in town
export const TERMINUS = 40;         // s standing at the last stop when a trip ends in town
export const ACCEL_T = 9;           // s to speed up from a stop (and to slow down for one)
export const V_MAX = 21;            // m/s (75 km/h): the fastest a bus drives here
export const MAX_FIX_OFF = 35;      // m: a GPS fix farther than this from the shape says nothing
export const DELAY_MIN = -300, DELAY_MAX = 3600;

/** A shape as a polyline with cumulative lengths. */
export type Line = { xs: Float64Array; zs: Float64Array; s: Float64Array; len: number };

/** A trip's calls with the dwell rules applied. */
export type Sched = { stop: Int32Array; arr: Float64Array; dep: Float64Array; s: Float64Array; from: number; to: number };

export type Prepared = {
    tt: BusTimetable;
    lines: Line[];
    dateIdx: Map<string, number>;
    tripById: Map<string, number>;
    tripByStart: Map<string, number>;        // `${route_id}|${HH:MM:SS}` -> trip index
    stopById: Map<string, number>;
    scheds: (Sched | undefined)[];
    byDate: Map<number, number[]>;
};

export function prepare(tt: BusTimetable): Prepared {
    const lines = tt.shapes.map((sh) => {
        const n = sh.pts.length / 2;
        const xs = new Float64Array(n), zs = new Float64Array(n), s = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            xs[i] = sh.pts[2 * i]; zs[i] = sh.pts[2 * i + 1];
            if (i) s[i] = s[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
        }
        return { xs, zs, s, len: n ? s[n - 1] : 0 };
    });
    const tripById = new Map<string, number>(), tripByStart = new Map<string, number>();
    tt.trips.forEach((t, i) => {
        tripById.set(t.id, i);
        tripByStart.set(`${tt.routes[t.r].id}|${hms(t.start)}`, i);
    });
    return {
        tt, lines,
        dateIdx: new Map(tt.dates.map((d, i) => [d, i])),
        tripById, tripByStart,
        stopById: new Map(tt.stops.map((s, i) => [s.id, i])),
        scheds: new Array(tt.trips.length),
        byDate: new Map(),
    };
}

/** Seconds -> "HH:MM:SS" (hours may pass 24, as in GTFS). */
export function hms(sec: number): string {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ---------- Swedish time ----------

const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Stockholm', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const offsets = new Map<number, number>();

/** Stockholm's offset from UTC at epoch ms `t` (ms), cached per 10 minutes. */
export function stockholmOffset(t: number): number {
    const k = Math.floor(t / 600000);
    let o = offsets.get(k);
    if (o == null) {
        const p = Object.fromEntries(fmt.formatToParts(new Date(k * 600000)).map((x) => [x.type, x.value]));
        o = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - k * 600000;
        if (offsets.size > 512) offsets.clear();
        offsets.set(k, o);
    }
    return o;
}

/** The Swedish calendar date "YYYYMMDD" at epoch ms `t`. */
export function stockholmDate(t: number): string {
    const d = new Date(t + stockholmOffset(t));
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Epoch ms of a service day's time 0: noon Swedish time minus 12 h. */
export function serviceBase(date: string): number {
    const noonUtc = Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6, 8), 12);
    return noonUtc - stockholmOffset(noonUtc - 2 * 3600000) - 12 * 3600000;
}

function prevDate(date: string): string {
    const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6, 8)) - 86400000);
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
}

// ---------- schedules ----------

/** The trip's calls with dwell times applied (cached). */
export function schedOf(p: Prepared, ti: number): Sched {
    let sc = p.scheds[ti];
    if (sc) return sc;
    const c = p.tt.trips[ti].c, n = c.length / 4;
    const stop = new Int32Array(n), arr = new Float64Array(n), dep = new Float64Array(n), s = new Float64Array(n);
    for (let k = 0; k < n; k++) {
        stop[k] = c[4 * k]; arr[k] = c[4 * k + 1]; dep[k] = c[4 * k + 2]; s[k] = c[4 * k + 3];
        if (stop[k] >= 0 && dep[k] - arr[k] < MIN_DWELL) {
            const mid = (arr[k] + dep[k]) / 2;
            arr[k] = Math.min(arr[k], mid - MIN_DWELL / 2);
            dep[k] = Math.max(dep[k], mid + MIN_DWELL / 2);
        }
        // GTFS times are whole minutes: give each hop at least the time to drive it at about
        // V_MAX (speeding up and slowing down included); the bus then catches up at a later stop
        // with slack
        if (k > 0) {
            const ends = (stop[k - 1] >= 0 ? 1 : 0) + (stop[k] >= 0 ? 1 : 0);
            const need = Math.max(5, (s[k] - s[k - 1]) / (V_MAX * (1 - 0.2 * ends)));
            if (arr[k] < dep[k - 1] + need) {
                const shift = dep[k - 1] + need - arr[k];
                arr[k] += shift; dep[k] = Math.max(dep[k], arr[k] + (stop[k] >= 0 ? MIN_DWELL : 0));
            }
        }
    }
    const from = stop[0] >= 0 ? arr[0] - LAYOVER : dep[0];
    const to = stop[n - 1] >= 0 ? arr[n - 1] + TERMINUS : arr[n - 1];
    sc = { stop, arr, dep, s, from, to };
    p.scheds[ti] = sc;
    return sc;
}

/** Trips running on a date (index into tt.dates), cached. */
export function tripsOn(p: Prepared, di: number): number[] {
    let l = p.byDate.get(di);
    if (!l) {
        l = [];
        p.tt.trips.forEach((t, i) => { if (p.tt.services[t.svc].includes(di)) l!.push(i); });
        p.byDate.set(di, l);
    }
    return l;
}

/** Position along the segment [0, 1] at time fraction f, with speed-up share a and slow-down share b. */
export function trapezoid(f: number, a: number, b: number): { u: number; v: number } {
    f = Math.max(0, Math.min(1, f));
    const vmax = 1 / (1 - a / 2 - b / 2);
    if (f < a) return { u: (vmax * f * f) / (2 * a), v: (vmax * f) / a };
    const ua = (vmax * a) / 2;
    if (f <= 1 - b) return { u: ua + vmax * (f - a), v: vmax };
    const g = 1 - f;
    return { u: 1 - (vmax * g * g) / (2 * b), v: (vmax * g) / b };
}

export type BusPose = {
    s: number;              // metres along the shape
    v: number;              // m/s
    stop: number;           // stop index when standing at one, else -1
    standing: boolean;
};

/** Where the trip's bus is at schedule time `tau` (s of its service day); false: not on the road. */
export function poseOf(sc: Sched, tau: number, out: BusPose): boolean {
    if (tau < sc.from || tau > sc.to) return false;
    const n = sc.arr.length;
    out.v = 0; out.stop = -1; out.standing = false;
    if (tau <= sc.dep[0]) {
        out.s = sc.s[0]; out.standing = true; out.stop = sc.stop[0];
        return true;
    }
    for (let k = 0; k < n - 1; k++) {
        if (tau > sc.arr[k + 1]) continue;
        if (tau < sc.dep[k]) { out.s = sc.s[k]; out.standing = true; out.stop = sc.stop[k]; return true; }
        const T = sc.arr[k + 1] - sc.dep[k], L = sc.s[k + 1] - sc.s[k];
        const a = sc.stop[k] >= 0 ? Math.min(0.4, ACCEL_T / T) : 0;
        const b = sc.stop[k + 1] >= 0 ? Math.min(0.4, ACCEL_T / T) : 0;
        const { u, v } = trapezoid((tau - sc.dep[k]) / T, a, b);
        out.s = sc.s[k] + L * u;
        out.v = (L / T) * v;
        return true;
    }
    out.s = sc.s[n - 1]; out.standing = sc.stop[n - 1] >= 0; out.stop = sc.stop[n - 1];
    return true;
}

/** Point and unit direction on a line at distance s; before its start or past its end it goes on straight. */
export function pointAt(l: Line, s: number, out: { x: number; z: number; dx: number; dz: number }) {
    const n = l.xs.length;
    let lo = 0, hi = n - 1;
    if (s <= 0) hi = Math.min(1, n - 1);
    else if (s >= l.len) lo = Math.max(0, n - 2);
    else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (l.s[m] <= s) lo = m; else hi = m; }
    const L = l.s[hi] - l.s[lo], f = L > 0 ? (s - l.s[lo]) / L : 0;
    out.x = l.xs[lo] + f * (l.xs[hi] - l.xs[lo]);
    out.z = l.zs[lo] + f * (l.zs[hi] - l.zs[lo]);
    out.dx = L > 0 ? (l.xs[hi] - l.xs[lo]) / L : 0;
    out.dz = L > 0 ? (l.zs[hi] - l.zs[lo]) / L : -1;
    return out;
}

/** Nearest point of a line to (x, z): distance along it and distance off it. */
export function project(l: Line, x: number, z: number): { s: number; off: number } {
    let best = Infinity, bs = 0;
    for (let i = 1; i < l.xs.length; i++) {
        const ax = l.xs[i - 1], az = l.zs[i - 1], dx = l.xs[i] - ax, dz = l.zs[i] - az, L2 = dx * dx + dz * dz;
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
        const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
        if (d < best) { best = d; bs = l.s[i - 1] + t * (l.s[i] - l.s[i - 1]); }
    }
    return { s: bs, off: best };
}

/** The schedule time (s) at which the trip passes distance s; at a stop the dwell window [arr, dep]. */
function schedTimeAt(sc: Sched, s: number): [number, number] {
    const n = sc.s.length;
    for (let k = 0; k < n; k++) {
        if (Math.abs(s - sc.s[k]) < 8) return [k === 0 ? sc.from : sc.arr[k], sc.dep[k]];
        if (k < n - 1 && s > sc.s[k] && s < sc.s[k + 1]) {
            const f = (s - sc.s[k]) / (sc.s[k + 1] - sc.s[k]);
            const t = sc.dep[k] + f * (sc.arr[k + 1] - sc.dep[k]);
            return [t, t];
        }
    }
    const t = s <= sc.s[0] ? sc.dep[0] : sc.arr[n - 1];
    return [t, t];
}

// ---------- live data ----------

export type Live = { delay: Map<string, number>; canceled: Set<string> };

const runKey = (ti: number, date: string) => `${ti}|${date}`;
const clampDelay = (d: number) => Math.max(DELAY_MIN, Math.min(DELAY_MAX, d));

/** Delays (s) and cancellations per run (`trip index|date`) from the live reply. */
export function liveDelays(p: Prepared, live: BusLive | null): Live {
    const out: Live = { delay: new Map(), canceled: new Set() };
    if (!live) return out;
    const today = live.now ? stockholmDate(live.now) : '';
    // predictions first; GPS fixes in town override them
    for (const u of live.updates) {
        const ti = p.tripById.get(u.trip);
        if (ti == null) continue;
        const date = runDate(p, ti, live.now, today);
        if (!date) continue;
        const key = runKey(ti, date);
        if (u.canceled) { out.canceled.add(key); continue; }
        let d = u.delay;
        if (u.stop && u.time > 0) {
            const si = p.stopById.get(u.stop);
            const c = p.tt.trips[ti].c;
            for (let k = 0; k < c.length; k += 4) {
                if (c[k] === si) { d = (u.time - serviceBase(date)) / 1000 - c[k + 1]; break; }
            }
        }
        out.delay.set(key, clampDelay(d));
    }
    for (const v of live.vehicles) {
        const ti = p.tripById.get(v.trip) ?? p.tripByStart.get(`${v.route}|${v.start}`);
        if (ti == null) continue;
        const date = v.date || runDate(p, ti, v.t, today);
        if (!date || !p.dateIdx.has(date)) continue;
        const sc = schedOf(p, ti);
        const line = p.lines[p.tt.trips[ti].sh];
        const [x, z] = lonLatToWorld(p.tt.origin, v.lon, v.lat);
        const pr = project(line, x, z);
        if (pr.off > MAX_FIX_OFF || pr.s < sc.s[0] - 5 || pr.s > sc.s[sc.s.length - 1] + 5) continue;
        const fixTau = (v.t - serviceBase(date)) / 1000;
        const [t0, t1] = schedTimeAt(sc, pr.s);
        const d = fixTau < t0 ? fixTau - t0 : fixTau > t1 ? fixTau - t1 : 0;
        out.delay.set(runKey(ti, date), clampDelay(d));
    }
    return out;
}

/** The service date of a trip's run around time t: today's, or yesterday's for one past midnight. */
function runDate(p: Prepared, ti: number, t: number, today: string): string | null {
    for (const date of [today, prevDate(today)]) {
        const di = p.dateIdx.get(date);
        if (di == null || !p.tt.services[p.tt.trips[ti].svc].includes(di)) continue;
        const sc = schedOf(p, ti);
        const tau = (t - serviceBase(date)) / 1000;
        if (tau > sc.from - 3 * 3600 && tau < sc.to + 3 * 3600) return date;
    }
    return null;
}

// ---------- runs at a moment ----------

export type Run = { key: string; trip: number; date: string; base: number; delay: number };

/** The runs that may be on the road at epoch ms t (delays applied; check poseOf for the rest). */
export function runsAt(p: Prepared, t: number, live: Live, out: Run[] = []): Run[] {
    out.length = 0;
    const today = stockholmDate(t);
    for (const date of [today, prevDate(today)]) {
        const di = p.dateIdx.get(date);
        if (di == null) continue;
        const base = serviceBase(date);
        const tau = (t - base) / 1000;
        for (const ti of tripsOn(p, di)) {
            const sc = schedOf(p, ti);
            if (tau < sc.from + DELAY_MIN || tau > sc.to + DELAY_MAX) continue;
            const key = runKey(ti, date);
            if (live.canceled.has(key)) continue;
            const delay = live.delay.get(key) ?? 0;
            if (tau - delay < sc.from || tau - delay > sc.to) continue;
            out.push({ key, trip: ti, date, base, delay });
        }
    }
    return out;
}

/**
 * Where the bus is going, as shown at call k: that call's headsign, but where it only names the town
 * the bus is in ("Älmhult" at "Älmhult station") and it goes on to more stops, the last of those.
 */
export function headAt(p: Prepared, trip: BusTrip, k: number): string {
    const h = trip.hs?.[k] || trip.head;
    const here = trip.c[4 * k] >= 0 ? p.tt.stops[trip.c[4 * k]].name : '';
    if (here && here.toLowerCase().startsWith(h.toLowerCase())) {
        for (let j = trip.c.length / 4 - 1; j > k; j--) {
            const si = trip.c[4 * j];
            if (si >= 0) return p.tt.stops[si].name;
            break;     // it leaves the town: the headsign names a place outside
        }
    }
    return h;
}

/** A departure from a stop, for boards. */
export type Departure = { trip: BusTrip; line: string; head: string; time: number; delay: number; stop: number };

/** The next departures (epoch ms, delays applied) from any of `stops` after time t. */
export function departures(p: Prepared, stops: Set<number>, t: number, live: Live, n: number, horizonMs = 3 * 3600000): Departure[] {
    const out: Departure[] = [];
    const today = stockholmDate(t);
    for (const date of [prevDate(today), today]) {
        const di = p.dateIdx.get(date);
        if (di == null) continue;
        const base = serviceBase(date);
        for (const ti of tripsOn(p, di)) {
            const trip = p.tt.trips[ti], c = trip.c, ncall = c.length / 4;
            const key = runKey(ti, date);
            for (let k = 0; k < ncall; k++) {
                if (!stops.has(c[4 * k])) continue;
                // a terminus in town is an arrival, not a departure
                if (k === ncall - 1) continue;
                const delay = live.delay.get(key) ?? 0;
                const time = base + c[4 * k + 2] * 1000;
                if (time + delay * 1000 < t - 30000 || time > t + horizonMs) continue;
                out.push({ trip, line: p.tt.routes[trip.r].short, head: headAt(p, trip, k), time, delay: live.canceled.has(key) ? NaN : delay, stop: c[4 * k] });
            }
        }
    }
    out.sort((a, b) => a.time + (a.delay || 0) * 1000 - (b.time + (b.delay || 0) * 1000));
    return out.slice(0, n);
}
