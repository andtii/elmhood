// The railway's main signals: where they stand and what they show. Where is a guess, by rule: one for each way past each end of a station's numbered
// tracks, and one for each way every so far along the main tracks. What they show follows from the trains as they are drawn, the same on every page:
// green for a train on its way to one, red behind it and when nobody comes. Nothing goes by them: no train stops for a signal here. Pure, tested.
import { at, line, nearestTrack, project, type Line, type RailData } from '../world/rail/railData.ts';
import { poseAt, type Plan, type Pose } from './plan.ts';

/** On the track at (tx, tz), for trains going (dx, dz) there; its post at (x, z), `y` the top of the rail. */
export type Signal = { x: number; z: number; y: number; tx: number; tz: number; dx: number; dz: number };

/** So far past a platform's end a signal stands, and so far apart along the line (m). */
const PAST = 14, BLOCK = 1100;
/** None along the line nearer a station's than this (m). */
const APART = 450;
/** How far beside its own track's middle a post may stand, and how far from any other's it must (m). */
const BESIDE = [2.6, 2.9, 3.2], CLEAR = 2.3;
/** A train is let past a signal so long before it gets there (s), looked at in steps. */
const AHEAD = [3, 9, 15, 21, 27, 33, 39, 45];

type Post = { x: number; z: number };
/** The signals of a track graph. `keep`: what stands by the tracks already (the masts). */
export function signalsOf(data: RailData, keep: readonly Post[] = []): Signal[] {
    const out: Signal[] = [], o = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
    /** One for trains going (dx, dz) at (x, y, z) on a track, to their left where there is room, as they run on the left; else to their right. */
    const put = (x: number, y: number, z: number, dx: number, dz: number) => {
        for (const side of [1, -1]) for (const off of BESIDE) {
            const px = x + dz * side * off, pz = z - dx * side * off;
            if (nearestTrack(px, pz, Math.min(CLEAR, off - 0.05), undefined, data) || keep.some((k) => Math.abs(k.x - px) < 1.2 && Math.hypot(k.x - px, k.z - pz) < 1.2) || out.some((s) => Math.hypot(s.x - px, s.z - pz) < 1)) continue;
            out.push({ x: px, z: pz, y, tx: x, tz: z, dx, dz });
            return;
        }
    };
    for (const stop of data.stops) for (const track of stop.tracks) for (const [end, other] of [[stop.a, stop.b], [stop.b, stop.a]] as const) {
        const L = Math.hypot(end[0] - other[0], end[1] - other[1]) || 1, ux = (end[0] - other[0]) / L, uz = (end[1] - other[1]) / L;
        // the track beside the platform's end, then a little on along it
        const own = data.edges.filter((e) => e.track === track).map((e) => { const l = line(e.pts); return { l, ...project(l, end[0], end[1]) }; }).sort((p, q) => p.d - q.d)[0];
        if (!own || own.d > 9) continue;
        at(own.l, own.s, o);
        const n = nearestTrack(o.x + ux * PAST, o.z + uz * PAST, 1.5, undefined, data);
        if (!n) continue;
        const l = line(n.e.pts);
        at(l, project(l, n.x, n.z).s, o);
        const sg = o.tx * ux + o.tz * uz < 0 ? -1 : 1;
        put(o.x, o.y, o.z, o.tx * sg, o.tz * sg);
    }
    const station = out.slice();
    for (const e of data.edges) {
        if (e.kind !== 'main' || e.len < BLOCK / 2) continue;
        const l = line(e.pts), n = Math.max(1, Math.round(l.len / BLOCK));
        for (let i = 0; i < n; i++) {
            at(l, ((i + 0.5) * l.len) / n, o);
            if (station.some((s) => Math.hypot(s.x - o.x, s.z - o.z) < APART)) continue;
            for (const sg of [1, -1]) put(o.x, o.y, o.z, o.tx * sg, o.tz * sg);
        }
    }
    return out;
}

/** The grey cabinet by a signal out along the line: its middle, and which way its doors look (towards the track). */
export type Cabinet = { x: number; z: number; nx: number; nz: number };
/** So far from the track's middle it stands, past the cable trough (world/rail/trough.ts), and so far along from the signal (m); no other track nearer than this. */
const OUT = 4.95, ON = [2.2, -2.2, 4, -4], OFF = 3.4;
/** One for the signals at a place along the line, none by a station: what stands there is known to others. */
export function cabinetsOf(all: readonly Signal[], data: RailData, keep: readonly Post[] = []): Cabinet[] {
    const out: Cabinet[] = [];
    for (const s of all) {
        if (data.stops.some((p) => [p.a, p.b].some((q) => Math.hypot(q[0] - s.x, q[1] - s.z) < APART)) || out.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 60)) continue;
        const L = Math.hypot(s.x - s.tx, s.z - s.tz) || 1, nx = (s.x - s.tx) / L, nz = (s.z - s.tz) / L;
        for (const on of ON) {
            const x = s.tx + nx * OUT + s.dx * on, z = s.tz + nz * OUT + s.dz * on;
            if (nearestTrack(x, z, OFF, undefined, data) || keep.some((k) => Math.hypot(k.x - x, k.z - z) < 1.6)) continue;
            out.push({ x, z, nx: -nx, nz: -nz });
            break;
        }
    }
    return out;
}

/** How far along `l` signal `s` is; null when it isn't on it, or is for the other way. */
const places = new WeakMap<Line, Map<Signal, number | null>>(), o = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
function placeOn(l: Line, s: Signal): number | null {
    let m = places.get(l);
    if (!m) places.set(l, (m = new Map()));
    let k = m.get(s);
    if (k === undefined) {
        const p = project(l, s.tx, s.tz);
        k = null;
        if (p.d < 0.8) { at(l, p.s, o); if (o.tx * s.dx + o.tz * s.dz > 0.7) k = p.s; }
        m.set(s, k);
    }
    return k;
}

const now: Pose = { line: null!, head: 0, v: 0, flipped: false }, then: Pose = { ...now };
/** Does it show green at `t` (ms)? A train that gets to it within AHEAD hasn't passed it yet, and will. */
export function isGreen(s: Signal, plans: readonly Plan[], t: number): boolean {
    for (const p of plans) {
        if (t > p.t1 || t + AHEAD[AHEAD.length - 1]! * 1000 < p.t0) continue;
        const here = poseAt(p, t, now), k = here && placeOn(here.line, s);
        // its first wheels are past it: red behind it
        if (k != null && here!.head >= k) continue;
        for (const a of AHEAD) {
            const q = poseAt(p, t + a * 1000, then), to = q && placeOn(q.line, s);
            if (to != null && q!.head >= to) return true;
        }
    }
    return false;
}
