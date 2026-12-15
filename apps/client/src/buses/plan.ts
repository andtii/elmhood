// Where each bus is, as a pure function of the timetable (town/buses.json), the live feed (GET
// /buses) and the shared server clock: every client computes the same bus at the same place, as
// with the trains. No three.js here; tested in plan.test.ts.
//
// - A trip's times are GTFS times: seconds after midnight of its service day in Swedish time
//   (precisely "noon minus 12 h", which is what `serviceBase` gives on DST days too).
// - Between two stops a bus speeds up and slows down (a trapezoid speed profile), and takes its
//   bends slowly; at a stop it stands at least MIN_DWELL s; at the first stop of a trip that starts in town it waits LAYOVER s,
//   and at a terminus in town it stands TERMINUS s before it goes out of service.
// - The shapes run along the roads' lanes and into the terminal's bays (tools/scripts/busroads.ts
//   lays them), gently enough for a bus to turn: the bus is drawn right on them (`placeBus`).
// - Two buses at one stop queue; a bus leaving past another pulls out round it (`stopsAt`).
// - Delay: a GPS fix on the trip's shape inside the town gives the delay there; else the
//   TripUpdates prediction for the trip (at its first stop in town, or for the whole trip); else 0.
// - A closed level crossing holds it at the line (waits.ts); it makes up the time after.
import { going, type BusWaits, type Going, type OnWay, type Wait } from './waits.ts';
import { lonLatToWorld, type BusLive, type BusTimetable, type BusTrip } from '@elmhood/protocol';

export const MIN_DWELL = 14;        // s at every stop
export const DWELL_OUT = 9;         // s at a stop between the towns (line.ts `between`): long enough to get on or off
export const LAYOVER = 150;         // s standing at the first stop before a trip that starts in town
export const TERMINUS = 40;         // s standing at the last stop when a trip ends in town
export const ACCEL_T = 9;           // s to speed up from a stop (and to slow down for one)
export const V_MAX = 21;            // m/s (75 km/h): the fastest a bus drives here
export const V_ROAD = 25;           // m/s (90 km/h): a hop between the towns may be driven this fast, as a bus may on a road out of town
export const MAX_FIX_OFF = 35;      // m: a GPS fix farther than this from the shape says nothing
export const SIDEWAYS = 1.1;        // m/s²: how hard a bus takes a bend
export const DOOR = 1.1;            // m: the front door is this far behind the bus's nose: that is where it stops
export const GAP = 2;               // m between buses queueing at one stop
export const LENGTH = { town: 12, regional: 13 };   // m, as the models (models.ts)
export const AXLE = 0.245;          // the axles are this share of a bus's length from its middle
export const DELAY_MIN = -300, DELAY_MAX = 3600;
/** s a twin runs behind the one it twins (`twins`): at a stop it stands behind it, on the road it follows a bus length and more back */
export const TWIN_LAG = 6;
/** s within which two trips' times at a stop count as the same */
const SAME_MINUTE = 60;

/**
 * A shape as a polyline with cumulative lengths. `slow`: along it every SLOW_STEP metres, how far a
 * bus gets on the straight in the time it takes to here through the bends.
 */
export type Line = { xs: Float64Array; zs: Float64Array; s: Float64Array; len: number; slow: Float64Array };

/** A trip's calls with the dwell rules applied. */
export type Sched = { stop: Int32Array; arr: Float64Array; dep: Float64Array; s: Float64Array; from: number; to: number; line: Line };

export type Prepared = {
    tt: BusTimetable;
    lines: Line[];
    dateIdx: Map<string, number>;
    tripById: Map<string, number>;
    tripByStart: Map<string, number>;        // `${route_id}|${HH:MM:SS}` -> trip index
    stopById: Map<string, number>;
    scheds: (Sched | undefined)[];
    byDate: Map<number, number[]>;
    /** per trip, the trips it twins and follows: the same line, at every stop both call at the same
     *  minute (at least two of them), with a smaller trip id (a fixed order, the same for everyone) */
    leads: number[][];
    /** stops a trip of another town's calls at, laid over this town's (buses/line.ts): not this town's */
    away: Set<number>;
    /** stops between the towns (no town's own: buses/line.ts): a hop to or from one is on a road out of town */
    between: Set<number>;
};

/** For each trip, the trips it twins that come first by id (see Prepared.leads). */
export function twinLeads(tt: BusTimetable): number[][] {
    const calls = tt.trips.map((t) => {
        const m = new Map<number, number>();
        for (let k = 0; k < t.c.length; k += 4) if (t.c[k] >= 0) m.set(t.c[k], t.c[k + 2]);
        return m;
    });
    return tt.trips.map((t, i) => {
        const out: number[] = [];
        tt.trips.forEach((u, j) => {
            if (j === i || u.r !== t.r || !(u.id < t.id)) return;
            let same = 0;
            for (const [stop, dep] of calls[i]) {
                const d = calls[j].get(stop);
                if (d === undefined) continue;
                if (Math.abs(d - dep) > SAME_MINUTE) return;
                same++;
            }
            if (same >= 2) out.push(j);
        });
        return out;
    });
}

/** The lines made so far, by their shapes: a timetable made again (line.ts) has most of them already. */
const lineOf = new WeakMap<object, Line>();

export function prepare(tt: BusTimetable): Prepared {
    const lines = tt.shapes.map((sh) => {
        const had = lineOf.get(sh);
        if (had) return had;
        const n = sh.pts.length / 2;
        const xs = new Float64Array(n), zs = new Float64Array(n), s = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            xs[i] = sh.pts[2 * i]; zs[i] = sh.pts[2 * i + 1];
            if (i) s[i] = s[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
        }
        const l = withBends({ xs, zs, s, len: n ? s[n - 1] : 0, slow: new Float64Array(0) });
        lineOf.set(sh, l);
        return l;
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
        leads: twinLeads(tt),
        away: new Set((tt as { away?: number[] }).away ?? []),
        between: new Set(tt.between ?? []),
    };
}

const SLOW_STEP = 2;         // m
const FREE = 12;             // m/s: slower bends than this cost time
const EASE = 5;              // steps: it slows down this long before a bend

/** Fills in how the bends slow a bus down. */
function withBends(l: Line): Line {
    const n = Math.max(2, Math.ceil(l.len / SLOW_STEP) + 1);
    const a = { x: 0, z: 0, dx: 0, dz: 0 }, b = { ...a };
    const cost = new Float64Array(n);
    for (let i = 0; i < n; i++) {
        pointAt(l, i * SLOW_STEP - 4, a); pointAt(l, i * SLOW_STEP + 4, b);
        const turn = Math.acos(Math.max(-1, Math.min(1, a.dx * b.dx + a.dz * b.dz))) / 8;     // per metre
        cost[i] = Math.max(1, FREE / Math.sqrt(SIDEWAYS / Math.max(turn, 1e-6)));
    }
    l.slow = new Float64Array(n);
    for (let i = 1; i < n; i++) {
        let w = 0;
        for (let k = -EASE; k <= EASE; k++) w += cost[Math.max(0, Math.min(n - 1, i + k))];
        l.slow[i] = l.slow[i - 1] + (SLOW_STEP * w) / (2 * EASE + 1);
    }
    return l;
}

/** The straight metres a bus's way to distance s on a line is worth. */
export function slowAt(l: Line, s: number): number {
    const i = Math.max(0, Math.min(l.slow.length - 2, Math.floor(s / SLOW_STEP)));
    return l.slow[i] + (s / SLOW_STEP - i) * (l.slow[i + 1] - l.slow[i]);
}

/** The distance on a line whose way is worth `w` straight metres (the inverse of slowAt). */
function distAt(l: Line, w: number): number {
    let lo = 0, hi = l.slow.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (l.slow[m] <= w) lo = m; else hi = m; }
    return (lo + (w - l.slow[lo]) / (l.slow[hi] - l.slow[lo])) * SLOW_STEP;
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
    const trip = p.tt.trips[ti], c = trip.c, n = c.length / 4, line = p.lines[trip.sh];
    const stop = new Int32Array(n), arr = new Float64Array(n), dep = new Float64Array(n), s = new Float64Array(n);
    const dwellAt = (k: number) => (p.between.has(stop[k]) ? DWELL_OUT : MIN_DWELL);
    for (let k = 0; k < n; k++) {
        stop[k] = c[4 * k]; arr[k] = c[4 * k + 1]; dep[k] = c[4 * k + 2]; s[k] = c[4 * k + 3];
        const dwell = dwellAt(k);
        if (stop[k] >= 0 && dep[k] - arr[k] < dwell) {
            const mid = (arr[k] + dep[k]) / 2;
            arr[k] = Math.min(arr[k], mid - dwell / 2);
            dep[k] = Math.max(dep[k], mid + dwell / 2);
        }
    }
    // GTFS times are whole minutes: give each hop at least the time to drive it at about
    // V_MAX (speeding up and slowing down included); the bus then catches up at a later stop
    // with slack. On a hop between the towns (to or from a stop out there) it may drive V_ROAD, and
    // speeding up and slowing down take a fixed time, half of ACCEL_T at each end it stops at, so it
    // isn't made slower than its timetable.
    const need = (k: number) => {
        const ends = (stop[k - 1] >= 0 ? 1 : 0) + (stop[k] >= 0 ? 1 : 0), L = slowAt(line, s[k]) - slowAt(line, s[k - 1]);
        return Math.max(5, p.between.has(stop[k - 1]) || p.between.has(stop[k]) ? L / V_ROAD + (ACCEL_T / 2) * ends : L / (V_MAX * (1 - 0.2 * ends)));
    };
    // a line between the towns (line.ts): only its timepoints' times are the feed's own, the others estimates; between
    // two timepoints each stop is reached by what the hops before it take to drive, the time to spare spread over them
    if (trip.tp) {
        const anchors = [...new Set([0, ...trip.tp, n - 1])].sort((x, y) => x - y);
        for (let a = 0; a + 1 < anchors.length; a++) {
            const i = anchors[a], j = anchors[a + 1];
            if (j - i < 2) continue;
            let drive = 0, stand = 0;
            for (let k = i + 1; k <= j; k++) drive += need(k);
            for (let k = i + 1; k < j; k++) if (stop[k] >= 0) stand += dwellAt(k);
            const f = Math.max(1, (arr[j] - dep[i] - stand) / (drive || 1));
            let t = dep[i];
            for (let k = i + 1; k < j; k++) {
                t += need(k) * f;
                arr[k] = t; dep[k] = t + (stop[k] >= 0 ? dwellAt(k) : 0);
                t = dep[k];
            }
        }
    }
    for (let k = 1; k < n; k++) {
        const d = need(k);
        if (arr[k] < dep[k - 1] + d) {
            const shift = dep[k - 1] + d - arr[k];
            arr[k] += shift; dep[k] = Math.max(dep[k], arr[k] + (stop[k] >= 0 ? dwellAt(k) : 0));
        }
    }
    const from = stop[0] >= 0 ? arr[0] - LAYOVER : dep[0];
    const to = stop[n - 1] >= 0 ? arr[n - 1] + TERMINUS : arr[n - 1];
    sc = { stop, arr, dep, s, from, to, line };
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
        const T = sc.arr[k + 1] - sc.dep[k], w0 = slowAt(sc.line, sc.s[k]), L = slowAt(sc.line, sc.s[k + 1]) - w0;
        const a = sc.stop[k] >= 0 ? Math.min(0.4, ACCEL_T / T) : 0;
        const b = sc.stop[k + 1] >= 0 ? Math.min(0.4, ACCEL_T / T) : 0;
        const { u, v } = trapezoid((tau - sc.dep[k]) / T, a, b);
        out.s = distAt(sc.line, w0 + L * u);
        out.v = ((L / T) * v * 2) / Math.max(1e-6, slowAt(sc.line, out.s + 1) - slowAt(sc.line, out.s - 1));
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

/** The middle of a bus and the points of the road under its axles. */
export type Place = { ax: number; az: number; bx: number; bz: number };
const A = { x: 0, z: 0, dx: 0, dz: 0 }, B = { ...A };

/**
 * Puts a bus `len` long on a line, its front door at distance s: the front axle at (ax, az), the
 * rear one at (bx, bz), both on the line, so it turns as a bus does; `side` metres left of it.
 */
export function placeBus(l: Line, s: number, len: number, side: number, out: Place): Place {
    const mid = s - (len / 2 - DOOR), half = len * AXLE;
    pointAt(l, mid + half, A); pointAt(l, mid - half, B);
    out.ax = A.x + A.dz * side; out.az = A.z - A.dx * side;
    out.bx = B.x + B.dz * side; out.bz = B.z - B.dx * side;
    return out;
}

/** Where a line passes (x, z), at most `max` metres off: every place on it nearer than those round it. */
export function passes(l: Line, x: number, z: number, max: number): { s: number; off: number }[] {
    const out: { s: number; off: number }[] = [];
    let last = Infinity, at = 0, falling = true;
    const keep = () => { if (falling && last <= max) out.push({ s: at, off: last }); };
    for (let i = 1; i < l.xs.length; i++) {
        const ax = l.xs[i - 1], az = l.zs[i - 1], dx = l.xs[i] - ax, dz = l.zs[i] - az, L2 = dx * dx + dz * dz;
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
        const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
        if (d > last) keep();
        falling = d < last || (d === last && falling);
        last = d; at = l.s[i - 1] + t * (l.s[i] - l.s[i - 1]);
    }
    keep();
    return out;
}

/** A line's boxes, one round every BOX of its pieces: minX, minZ, maxX, maxZ. */
const boxes = new WeakMap<Line, Float64Array>(), BOX = 16;
function boxesOf(l: Line): Float64Array {
    let b = boxes.get(l);
    if (b) return b;
    const n = l.xs.length - 1;
    b = new Float64Array(Math.ceil(n / BOX) * 4);
    for (let k = 0; k * 4 < b.length; k++) {
        const xs = l.xs.subarray(k * BOX, Math.min(n, (k + 1) * BOX) + 1), zs = l.zs.subarray(k * BOX, Math.min(n, (k + 1) * BOX) + 1);
        b.set([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], k * 4);
    }
    boxes.set(l, b);
    return b;
}

/** Nearest point of a line to (x, z): distance along it and distance off it; off Infinity when it is nowhere nearer
 *  than `within`. Asked for every stop and every line when a timetable comes: a stretch whose box is farther isn't looked at. */
export function project(l: Line, x: number, z: number, within = Infinity): { s: number; off: number } {
    const b = boxesOf(l), n = l.xs.length - 1;
    let s = 0, off = Infinity, best = within * within;
    for (let k = 0; k * 4 < b.length; k++) {
        const ox = Math.max(b[4 * k]! - x, 0, x - b[4 * k + 2]!), oz = Math.max(b[4 * k + 1]! - z, 0, z - b[4 * k + 3]!);
        if (ox * ox + oz * oz >= best) continue;
        for (let i = k * BOX + 1; i <= Math.min(n, (k + 1) * BOX); i++) {
            const ax = l.xs[i - 1]!, az = l.zs[i - 1]!, dx = l.xs[i]! - ax, dz = l.zs[i]! - az, L2 = dx * dx + dz * dz;
            const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
            const ex = x - ax - t * dx, ez = z - az - t * dz, d = ex * ex + ez * ez;
            if (d < best) { best = d; off = Math.sqrt(d); s = l.s[i - 1]! + t * (l.s[i]! - l.s[i - 1]!); }
        }
    }
    return { s, off };
}

/** The schedule time (s) at which the trip passes distance s; at a stop the dwell window [arr, dep]. */
function schedTimeAt(sc: Sched, s: number): [number, number] {
    const n = sc.s.length;
    for (let k = 0; k < n; k++) {
        if (Math.abs(s - sc.s[k]) < 8) return [k === 0 ? sc.from : sc.arr[k], sc.dep[k]];
        if (k < n - 1 && s > sc.s[k] && s < sc.s[k + 1]) {
            const w0 = slowAt(sc.line, sc.s[k]), f = (slowAt(sc.line, s) - w0) / (slowAt(sc.line, sc.s[k + 1]) - w0);
            const t = sc.dep[k] + f * (sc.arr[k + 1] - sc.dep[k]);
            return [t, t];
        }
    }
    const t = s <= sc.s[0] ? sc.dep[0] : sc.arr[n - 1];
    return [t, t];
}

// ---------- live data ----------

/** A delay going over from `from` to `to` from epoch ms `at` on, at EASE_RATE. */
export type Ease = { from: number; at: number; before?: { from: number; to: number; at: number } };

/** Delays (s) per run, cancelled runs, and where a delay changes over (`ease`): from what the page showed (or, on a
 *  page that has just come, what the fix or prediction before it said) to the new one, from when every page can have
 *  the reply on (EASE_WAIT after the server took it in); until then as the reply before had it (`before`). So the bus
 *  catches up or falls back instead of jumping. */
export type Live = { delay: Map<string, number>; canceled: Set<string>; ease?: Map<string, Ease>;
    /** what the runs do at closed level crossings (none: they drive over) */
    waits?: BusWaits };

/** How fast a run's delay goes over to a new one (s a second): the bus drives up to this share faster or slower. */
export const EASE_RATE = 0.25;
/** A reply the server took in at t is on every page by t + this (the pages' poll, store.ts). */
export const EASE_WAIT = 20000;

const eased = (from: number, to: number, at: number, t: number) => {
    const k = Math.max(0, (t - at) / 1000) * EASE_RATE, dd = to - from;
    return Math.abs(dd) <= k ? to : from + Math.sign(dd) * k;
};

/** A run's delay at epoch ms t: the live one, eased in (Live.ease). */
export function delayAt(live: Live, key: string, t: number): number {
    const d = live.delay.get(key) ?? 0, e = live.ease?.get(key);
    if (!e) return d;
    if (e.before && t < e.at) return eased(e.before.from, e.before.to, e.before.at, t);
    return eased(e.from, d, e.at, t);
}

const runKey = (ti: number, date: string) => `${ti}|${date}`;
const clampDelay = (d: number) => Math.max(DELAY_MIN, Math.min(DELAY_MAX, d));

/** Delays (s) and cancellations per run (`trip index|date`) from the live reply; `prev`: this page's from the reply
 *  before, of the same plan, to ease from (null on a page that has just come: then from the fix or prediction before). */
export function liveDelays(p: Prepared, live: BusLive | null, prev: Live | null = null): Live {
    const out: Live = { delay: new Map(), canceled: new Set(), ease: new Map() };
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
        const at = (time: number, delay: number) => {
            if (u.stop && time > 0) {
                const si = p.stopById.get(u.stop), c = p.tt.trips[ti].c;
                for (let k = 0; k < c.length; k += 4) if (c[k] === si) return (time - serviceBase(date)) / 1000 - c[k + 1];
            }
            return delay;
        };
        out.delay.set(key, clampDelay(at(u.time, u.delay)));
        if (u.pat) out.ease!.set(key, { from: clampDelay(at(u.ptime ?? 0, u.pdelay ?? 0)), at: 0 });
        else out.ease!.delete(key);
    }
    for (const v of live.vehicles) {
        const ti = p.tripById.get(v.trip) ?? p.tripByStart.get(`${v.route}|${v.start}`);
        if (ti == null) continue;
        const date = v.date || runDate(p, ti, v.t, today);
        if (!date || !p.dateIdx.has(date)) continue;
        const sc = schedOf(p, ti);
        const line = p.lines[p.tt.trips[ti].sh];
        // the delay a fix gives: a line may pass a place more than once (round the terminal, out and home again): of
        // the passes about as near, the one it would be least off its time at
        const fixDelay = (lat: number, lon: number, t: number): number | null => {
            const [x, z] = lonLatToWorld(p.tt.origin, lon, lat);
            const near = passes(line, x, z, MAX_FIX_OFF).filter((q) => q.s >= sc.s[0] - 5 && q.s <= sc.s[sc.s.length - 1] + 5);
            if (!near.length) return null;
            const most = Math.min(...near.map((q) => q.off)) + 10, fixTau = (t - serviceBase(date)) / 1000;
            let d = Infinity;
            for (const q of near) {
                if (q.off > most) continue;
                const [t0, t1] = schedTimeAt(sc, q.s);
                const e = fixTau < t0 ? fixTau - t0 : fixTau > t1 ? fixTau - t1 : 0;
                if (Math.abs(e) < Math.abs(d)) d = e;
            }
            return d;
        };
        const d = fixDelay(v.lat, v.lon, v.t);
        if (d == null) continue;
        const key = runKey(ti, date), was = out.delay.get(key);
        out.delay.set(key, clampDelay(d));
        // eased in from the fix before it, else from the prediction it overrides
        const before = v.pt ? fixDelay(v.plat!, v.plon!, v.pt) : null;
        if (before != null) out.ease!.set(key, { from: clampDelay(before), at: 0 });
        else if (was != null && was !== clampDelay(d)) out.ease!.set(key, { from: was, at: 0 });
        else out.ease!.delete(key);
    }
    // it goes over from when every page can have the reply on
    const start = (live.updated || live.now) + EASE_WAIT;
    if (!prev) {
        for (const e of out.ease!.values()) e.at = start;
        return out;
    }
    // a page with a reply before: from what it showed then, and until then as that reply had it
    const ease = new Map<string, Ease>();
    for (const key of new Set([...out.delay.keys(), ...prev.delay.keys(), ...(prev.ease?.keys() ?? [])])) {
        if (out.canceled.has(key)) continue;
        const from = delayAt(prev, key, start), to = out.delay.get(key) ?? 0, pe = prev.ease?.get(key), pd = prev.delay.get(key) ?? 0;
        const before = pe ? (pe.before && start <= pe.at ? pe.before : { from: pe.from, to: pd, at: pe.at }) : { from: pd, to: pd, at: 0 };
        if (Math.abs(from - to) > 1e-6 || Math.abs(before.from - before.to) > 1e-6 || before.to !== to) ease.set(key, { from, at: start, before });
    }
    out.ease = ease;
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

export type Run = { key: string; trip: number; date: string; base: number; delay: number;
    /** its waits at level crossings: `delay` doesn't count them */
    waits: readonly Wait[];
    /** where it is in its timetable (s), and how fast that runs */
    tau: number; rate: number };
const NO_WAITS: readonly Wait[] = [], G: Going = { tau: 0, rate: 1 };

/** The runs that may be on the road at epoch ms t (delays applied; check poseOf for the rest). */
export function runsAt(p: Prepared, t: number, live: Live, out: Run[] = []): Run[] {
    out.length = 0;
    const today = stockholmDate(t), all: (OnWay & { run: Run })[] = [];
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
            const behind = twinLag(p, ti, di, date, live), delay = delayAt(live, key, t) + behind;
            const free = (at: number) => (at - base) / 1000 - delayAt(live, key, at) - behind;
            all.push({ key, sc, free, run: { key, trip: ti, date, base, delay, waits: NO_WAITS, tau: tau - delay, rate: 1 } });
        }
    }
    const waits = live.waits?.of(p, all, t);
    all.forEach(({ sc, run }, i) => {
        if (waits) {
            run.waits = waits[i]!;
            going(run.waits, run.tau, t, G);
            run.tau = G.tau; run.rate = G.rate;
        }
        if (run.tau >= sc.from && run.tau <= sc.to) out.push(run);
    });
    return out;
}

/** Whether a trip leaves `stop` within SAME_MINUTE of `dep` (its last call, where it only arrives, is no departure). */
function departsAt(t: BusTrip, stop: number, dep: number): boolean {
    for (let k = 0; k < t.c.length - 4; k += 4) if (t.c[k] === stop && Math.abs(t.c[k + 2] - dep) <= SAME_MINUTE) return true;
    return false;
}

const onSets = new WeakMap<Prepared, Map<number, Set<number>>>();
/** The trips running on a date, as a set (cached). */
function onSet(p: Prepared, di: number): Set<number> {
    let m = onSets.get(p);
    if (!m) onSets.set(p, m = new Map());
    let s = m.get(di);
    if (!s) m.set(di, s = new Set(tripsOn(p, di)));
    return s;
}

/** The twins a run follows that run that day too (not cancelled). */
function leadsOn(p: Prepared, ti: number, di: number, date: string, live: Live): number[] {
    const leads = p.leads[ti];
    if (!leads.length) return leads;
    const on = onSet(p, di);
    return leads.filter((j) => on.has(j) && !live.canceled.has(runKey(j, date)));
}

/** How far (s) a run follows the twins it has running that day (none: 0). */
const twinLag = (p: Prepared, ti: number, di: number, date: string, live: Live): number => leadsOn(p, ti, di, date, live).length * TWIN_LAG;

/** A run as it is drawn: a bus that others keep from its place at a stop. */
export type Seen = {
    run: Run;
    pose: BusPose;
    s: number;          // where its front door is: pose.s, or farther back in a queue
    side: number;       // m left of its path: pulling out round a bus that stands before it
    hidden: boolean;    // the same bus as another run's (one ends where the next begins)
};

type Visit = { seen: Seen; len: number; s: number; arr: number; dep: number; first: boolean; last: boolean; x: number; z: number; dx: number; dz: number };
type Spot = { stop: number; x: number; z: number; buses: Visit[] };

const PULL_UP = 3;           // m/s a bus moves up at in a queue
const NEAR_STOP = 80;        // m before a stop from where a bus heads for its place in the queue
const OUT = 3.2;             // m a bus pulls out
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

/**
 * The runs on the road at epoch ms t, each where it is drawn. Everything here follows from the
 * timetable, the delays and the time, so it is the same for everyone.
 *
 * At a stop buses stand behind one another in the order they come: one that comes while others
 * stand there stops behind them, moves up as they go, and pulls out round one that stays longer.
 * A bus whose trip ends where another trip by the same kind of bus is about to begin is that bus.
 */
export function seenAt(p: Prepared, t: number, live: Live): Seen[] {
    const seen: Seen[] = [], spots: Spot[] = [];
    for (const run of runsAt(p, t, live)) {
        const sc = schedOf(p, run.trip), pose: BusPose = { s: 0, v: 0, stop: -1, standing: false };
        const tau = run.tau;
        if (!poseOf(sc, tau, pose)) continue;
        pose.v *= run.rate;
        const me: Seen = { run, pose, s: pose.s, side: 0, hidden: false };
        seen.push(me);
        const len = p.tt.routes[p.tt.trips[run.trip].r].town ? LENGTH.town : LENGTH.regional, n = sc.stop.length;
        // the calls that matter now (in seconds from now)
        for (let k = 0; k < n; k++) {
            if (sc.stop[k] < 0 || Math.abs(sc.s[k] - pose.s) > 250) continue;
            const from = k === 0 ? sc.from : sc.arr[k], to = k === n - 1 ? sc.to : sc.dep[k];
            // two stops may share one place to stand (bays H, C and D): what counts is the place
            pointAt(sc.line, sc.s[k], A);
            let at = spots.find((q) => Math.hypot(q.x - A.x, q.z - A.z) < (q.stop === sc.stop[k] ? 20 : 6));
            if (!at) spots.push(at = { stop: sc.stop[k], x: A.x, z: A.z, buses: [] });
            at.buses.push({ seen: me, len, s: sc.s[k], arr: from - tau, dep: to - tau, first: k === 0, last: k === n - 1, ...A });
        }
    }
    for (const { buses: l } of spots) {
        if (l.length < 2) continue;
        l.sort((a, b) => a.arr - b.arr || (a.seen.run.key < b.seen.run.key ? -1 : 1));
        // a trip that ends here and one that begins: one bus
        for (const a of l) {
            if (!a.last || a.seen.hidden) continue;
            const b = l.find((x) => x.first && x.len === a.len && x.dep > a.arr + MIN_DWELL && x.arr < a.dep && !x.seen.hidden && x.seen !== a.seen);
            if (!b) continue;
            if (a.arr + MIN_DWELL > 0) b.seen.hidden = true; else a.seen.hidden = true;
        }
        const here = l.filter((v) => !v.seen.hidden);
        here.forEach((v, i) => {
            let behind = 0, round = 0;
            const me = v.seen, far = v.s - me.pose.s;                  // metres still to go to the stop (negative: past it)
            if (Math.abs(far) > 250) return;
            for (const u of here.slice(0, i)) {
                if (u.dep <= v.arr) continue;                         // gone before it comes
                // (its door may stop a little before or past the other's)
                const room = Math.max(0, u.len + GAP + (v.x - u.x) * v.dx + (v.z - u.z) * v.dz);
                behind += room * Math.max(0, 1 - Math.max(0, -u.dep - 1) / ((u.len + GAP) / PULL_UP));
                if (u.dep > v.dep) round = Math.max(round, 1);
            }
            const near = Math.max(NEAR_STOP, behind * 2);
            if (behind > 0) me.s = Math.min(me.s, me.pose.s - behind * (far > 0 ? smooth(1 - far / near) : Math.max(0, 1 + far / near)));
            if (round && v.dep < 0 && far > -near) {
                const gone = me.s - (v.s - behind);
                me.side = Math.max(me.side, OUT * smooth(gone / 11) * smooth((v.s + 24 - me.s) / 14));
            }
        });
    }
    return seen.filter((x) => !x.hidden);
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
            // a twin is on the board once, as the one it follows: its departures that one makes too are left out
            const leads = leadsOn(p, ti, di, date, live);
            for (let k = 0; k < ncall; k++) {
                if (!stops.has(c[4 * k])) continue;
                if (leads.some((j) => departsAt(p.tt.trips[j], c[4 * k], c[4 * k + 2]))) continue;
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
