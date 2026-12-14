// Trains on the line through the region (town/line.gen.json, tools/pipeline/src/line.ts): a train's
// run beyond Älmhult's own tracks, before it comes into them and after it leaves them, with its stops
// at the line's other stations (Diö) where their boards say it stops (when follows
// from its time at Älmhult, so it never jumps when a board's times change). Älmhult's part of a plan
// (plan.ts) is never moved: these phases end where it starts and start where it ends, so a client
// with the line and one without see the same train wherever both draw it. Pure.
import { lineArrAt, lineDepAt, type TrainCall } from '@elmhood/protocol';
import { at, line, project, type Line, type P3, type RailData, type RailEdge } from '../world/rail/railData.ts';
import { headAt } from './stand.ts';
import { PROFILE, type Phase, type Plan, type Profile } from './plan.ts';

/** How far along the line beyond Älmhult's tracks a train is followed (m). */
const REACH = 26000;
/** A train is drawn while its middle is within this and its own length of the player (m, Trains.tsx): less than the line goes
 *  on past the kommun's border, so it is out of sight before its rails end (border.test.ts). */
export const FOLLOWED = 2000;
/** A stop on the line lasts this long (ms). */
const DWELL = 60000;

// ---- the way out along the line's graph from a point, on the same track ----

type Adj = Map<string, { e: RailEdge; fwd: boolean }[]>;
const adjs = new WeakMap<RailData, Adj>();
function adjOf(data: RailData): Adj {
    let a = adjs.get(data);
    if (a) return a;
    a = new Map();
    for (const e of data.edges) {
        for (const [n, fwd] of [[e.from, true], [e.to, false]] as const) {
            const l = a.get(n);
            if (l) l.push({ e, fwd }); else a.set(n, [{ e, fwd }]);
        }
    }
    adjs.set(data, a);
    return a;
}
const rankOf = (e: RailEdge) => (e.kind === 'main' ? 0 : e.kind === 'crossover' ? 3 : 1);

/**
 * The track from (x, z) onwards in the direction (dx, dz), as far as `reach` metres: from the nearest
 * main track there, at each node on along the edge that turns least (main tracks first). Null when
 * no track of `data` is within 12 m.
 */
export function wayOut(data: RailData, x: number, z: number, dx: number, dz: number, reach = REACH): Line | null {
    let best: { e: RailEdge; i: number; d: number; u: number } | null = null;
    for (const e of data.edges) {
        if (e.kind !== 'main') continue;
        for (let i = 0; i + 1 < e.pts.length; i++) {
            const a = e.pts[i], b = e.pts[i + 1];
            const ex = b[0] - a[0], ez = b[2] - a[2], L2 = ex * ex + ez * ez || 1;
            const u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[2]) * ez) / L2));
            const d = Math.hypot(x - a[0] - u * ex, z - a[2] - u * ez);
            if (d < 12 && (!best || d < best.d)) best = { e, i, d, u };
        }
    }
    if (!best) return null;
    const { e, i, u } = best;
    const a = e.pts[i], b = e.pts[i + 1];
    const fwd = (b[0] - a[0]) * dx + (b[2] - a[2]) * dz >= 0;
    const start: P3 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    const pts: P3[] = [start, ...(fwd ? e.pts.slice(i + 1) : e.pts.slice(0, i + 1).reverse())];
    const adj = adjOf(data);
    let cur = e, node = fwd ? e.to : e.from, len = 0;
    for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][2] - pts[k - 1][2]);
    const seen = new Set([e.id]);
    while (len < reach) {
        const p = pts[pts.length - 1], q = pts[pts.length - 2] ?? p;
        const hx = p[0] - q[0], hz = p[2] - q[2], hl = Math.hypot(hx, hz) || 1;
        let next: { e: RailEdge; fwd: boolean; score: number } | null = null;
        for (const o of adj.get(node) ?? []) {
            if (o.e === cur || seen.has(o.e.id)) continue;
            const op = o.fwd ? o.e.pts : o.e.pts.slice().reverse();
            const tx = op[1][0] - op[0][0], tz = op[1][2] - op[0][2], tl = Math.hypot(tx, tz) || 1;
            const cos = (hx * tx + hz * tz) / (hl * tl);
            if (cos < 0.5) continue; // no turning back at a switch
            const score = rankOf(o.e) - cos;
            if (!next || score < next.score) next = { ...o, score };
        }
        if (!next) break;
        const op = next.fwd ? next.e.pts : next.e.pts.slice().reverse();
        for (let k = 1; k < op.length; k++) { len += Math.hypot(op[k][0] - op[k - 1][0], op[k][2] - op[k - 1][2]); pts.push(op[k]); }
        seen.add(next.e.id);
        cur = next.e; node = next.fwd ? next.e.to : next.e.from;
    }
    return line(pts);
}

// ---- kinematics ----

/** Distance and speed after tau s, starting at v0 and accelerating at a up to V (V >= v0). */
function run(tau: number, v0: number, V: number, a: number): [number, number] {
    const T = Math.max(0, (V - v0) / a);
    if (tau <= T) return [v0 * tau + 0.5 * a * tau * tau, v0 + a * tau];
    return [v0 * T + 0.5 * a * T * T + V * (tau - T), V];
}
/** Seconds to cover d metres starting at v0, accelerating at a to V. */
function runTime(d: number, v0: number, V: number, a: number): number {
    const T = Math.max(0, (V - v0) / a), D = v0 * T + 0.5 * a * T * T;
    if (d <= D) return (-v0 + Math.sqrt(v0 * v0 + 2 * a * d)) / a;
    return T + (d - D) / V;
}

/** One stop on the way: where (m along the way) and the board's times. */
type Stop = { s: number; station: string; arr?: number; dep?: number };

/** A steady run from (s, t) over d metres at speed V (when there is no room to speed up and slow down). */
function steady(way: Line, s: number, t: number, d: number, V: number): Phase {
    const dt = (d / V) * 1000;
    return { line: way, from: t, to: t + dt, head: (x) => s + (V * (x - t)) / 1000, v: () => V };
}

/**
 * Phases along `way` (in travel order) that run forwards from `s0` at time `t0` and speed `v0`,
 * stopping at `stops` (sorted by s, after s0), to the end of the way.
 */
function forward(way: Line, s0: number, t0: number, v0: number, stops: Stop[], pr: Profile): Phase[] {
    const out: Phase[] = [];
    let s = s0, t = t0, v = Math.min(v0, pr.V);
    for (const st of stops) {
        const d = st.s - s;
        if (d <= 0) continue;
        const up = (pr.V * pr.V - v * v) / (2 * pr.acc), down = (pr.V * pr.V) / (2 * pr.dec);
        let arr: number;
        if (d < up + down) {
            const p = steady(way, s, t, d, Math.max(5, (v + pr.V) / 4));
            out.push(p); arr = p.to;
        } else {
            // speed up to V and cruise, then brake to a stand at st.s
            const sA = s, tA = t, vA = v, cruiseT = runTime(d - down, v, pr.V, pr.acc) * 1000, tB = t + cruiseT, sB = st.s;
            out.push({ line: way, from: tA, to: tB, head: (x) => sA + run((x - tA) / 1000, vA, pr.V, pr.acc)[0], v: (x) => run((x - tA) / 1000, vA, pr.V, pr.acc)[1] });
            arr = tB + (pr.V / pr.dec) * 1000;
            const end = arr;
            out.push({ line: way, from: tB, to: end, head: (x) => { const r = (end - x) / 1000; return sB - 0.5 * pr.dec * r * r; }, v: (x) => pr.dec * ((end - x) / 1000) });
        }
        const dep = Math.max(arr + DWELL, st.dep ?? 0), sS = st.s;
        out.push({ line: way, from: arr, to: dep, head: () => sS, v: () => 0, stand: true, at: st.station });
        s = st.s; t = dep; v = 0;
    }
    const d = way.len + 200 - s;
    if (d > 0) {
        const sA = s, tA = t, vA = v, dt = runTime(d, v, pr.V, pr.acc) * 1000;
        out.push({ line: way, from: tA, to: tA + dt, head: (x) => sA + run((x - tA) / 1000, vA, pr.V, pr.acc)[0], v: (x) => run((x - tA) / 1000, vA, pr.V, pr.acc)[1] });
    }
    return out;
}

/**
 * Phases along `way` (in travel order) that end at `s1` at time `t1` running at `v1`, coming from
 * the start of the way, stopping at `stops` (sorted by s, before s1): worked out backwards from t1.
 */
function backward(way: Line, s1: number, t1: number, v1: number, stops: Stop[], pr: Profile): Phase[] {
    const out: Phase[] = [];
    const V = Math.max(5, v1);
    let s = s1, t = t1;
    for (const st of [...stops].reverse()) {
        const d = s - st.s;
        if (d <= 0) continue;
        const up = (V * V) / (2 * pr.acc);
        let dep: number;
        if (d < up) {
            const p = steady(way, st.s, 0, d, V / 2);
            dep = t - (p.to - p.from);
            out.push(steady(way, st.s, dep, d, V / 2));
        } else {
            // from a stand at st.s: speed up to V, then cruise to s
            const sB = s, tB = t, cruiseT = ((d - up) / V) * 1000, tTop = tB - cruiseT, sTop = sB - (d - up);
            out.push({ line: way, from: tTop, to: tB, head: (x) => sB - (V * (tB - x)) / 1000, v: () => V });
            dep = tTop - (V / pr.acc) * 1000;
            const sA = st.s, d0 = dep;
            out.push({ line: way, from: d0, to: tTop, head: (x) => { const r = (x - d0) / 1000; return Math.min(sTop, sA + 0.5 * pr.acc * r * r); }, v: (x) => Math.min(V, pr.acc * ((x - d0) / 1000)) });
        }
        const arr = Math.min(dep - DWELL, st.arr ?? dep - DWELL), sS = st.s;
        out.push({ line: way, from: arr, to: dep, head: () => sS, v: () => 0, stand: true, at: st.station });
        // and before that it came in braking to the stop, from V
        const down = (V * V) / (2 * pr.dec), brakeT = (V / pr.dec) * 1000, b0 = arr - brakeT;
        out.push({ line: way, from: b0, to: arr, head: (x) => { const r = (arr - x) / 1000; return sS - 0.5 * pr.dec * r * r; }, v: (x) => pr.dec * ((arr - x) / 1000) });
        s = sS - down; t = b0;
    }
    if (s > -200) out.push(steady(way, -200, t - ((s + 200) / V) * 1000, s + 200, V));
    return out.reverse();
}

// ---- the plan ----

/** A station's stop on the line's graph: its platforms' ends. */
export type LineStop = { station: string; platform: string; tracks: string[]; a: [number, number]; b: [number, number] };

/**
 * Where along `way` the head of a train stops at `station`, by the middle of the platform, or null.
 * The platform is the one beside the way, whatever track the board says: the way follows the main
 * track on its side, and two platforms across from each other needn't lie side by side (Diö's are 30 m apart).
 */
export function stopOnWay(way: Line, stops: LineStop[], station: string, len: number): number | null {
    let best: { p0: number; p1: number; d: number } | null = null;
    for (const s of stops) {
        if (s.station !== station) continue;
        const a = project(way, s.a[0], s.a[1]), b = project(way, s.b[0], s.b[1]), d = Math.max(a.d, b.d);
        if (d <= 30 && (!best || d < best.d)) best = { p0: Math.min(a.s, b.s), p1: Math.max(a.s, b.s), d };
    }
    return best && headAt(best.p0, best.p1, len, (best.p0 + best.p1) / 2);
}

/** When the head of a train following `phs` is at `s` (its phases in order, heads going forwards). */
function whenAt(phs: Phase[], s: number): number | null {
    for (const ph of phs) {
        const a = ph.head(ph.from), b = ph.head(ph.to);
        if (s < Math.min(a, b) - 1e-6 || s > Math.max(a, b) + 1e-6) continue;
        let lo = ph.from, hi = ph.to;
        for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((ph.head(m) - s) * (b - a) < 0) lo = m; else hi = m; }
        return (lo + hi) / 2;
    }
    return null;
}

/** How far from its start along `way` nothing is drawn (`drawn`: tiles there), and from its end. */
function undrawn(way: Line, drawn: (x: number, z: number) => boolean): { head: number; tail: number } {
    let i = 0, j = way.pts.length - 1;
    while (i < way.pts.length && !drawn(way.pts[i]![0], way.pts[i]![2])) i++;
    while (j >= 0 && !drawn(way.pts[j]![0], way.pts[j]![2])) j--;
    return { head: i < way.pts.length ? way.cum[i]! : way.len, tail: j >= 0 ? way.len - way.cum[j]! : way.len };
}

/** A take-up run from (t0, s0) to (t1, s1), where nothing is drawn: straight, at whatever speed it takes. */
function takeUp(way: Line, t0: number, s0: number, t1: number, s1: number): Phase {
    const T = Math.max(1, t1 - t0), V = ((s1 - s0) * 1000) / T;
    return { line: way, from: t0, to: t0 + T, head: (x) => s0 + ((s1 - s0) * (x - t0)) / T, v: () => Math.max(0, V) };
}

/** How much of the line is joined to each end of Älmhult's own tracks (m): longer than any train. A train's plan there
 *  starts and ends with its head or its tail beyond them, so its cars need rails there: on the short track alone a car
 *  past its end stood still until the plan went over to the line, then jumped on by a train's length. */
const JOINED = 900;

/** The first or the last JOINED metres of `w`, for the end of a track they go on from. */
function piece(w: Line, from: 'start' | 'end'): P3[] {
    if (from === 'start') { let i = 1; while (i < w.pts.length - 1 && w.cum[i]! < JOINED) i++; return w.pts.slice(0, i + 1); }
    let i = w.pts.length - 2;
    while (i > 0 && w.len - w.cum[i]! < JOINED) i--;
    return w.pts.slice(i);
}

/** The plan's phases with the line's rails joined to the first phase's track before it (`before`, in travel order) and to
 *  the last one's after it (`after`): every head is where it was on the ground. */
function joined(phases: Phase[], before: Line | null, after: Line | null): Phase[] {
    const first = phases[0]!.line, last = phases[phases.length - 1]!.line, made = new Map<Line, { l: Line; by: number }>();
    for (const l of new Set([first, last])) {
        const head = l === first && before ? piece(before, 'end') : null, tail = l === last && after ? piece(after, 'start') : null;
        if (!head && !tail) continue;
        // (the line starts or ends on the track's own end: one point, not two)
        const whole = line([...(head ? head.slice(0, -1) : []), ...l.pts, ...(tail ? tail.slice(1) : [])]);
        made.set(l, { l: whole, by: head ? whole.cum[head.length - 1]! : 0 });
    }
    return phases.map((ph) => { const m = made.get(ph.line); return m ? { ...ph, line: m.l, head: (t: number) => ph.head(t) + m.by } : ph; });
}

/**
 * `p` with the train's run beyond Älmhult's tracks: before its first phase, from as far as REACH
 * along the line, and after its last, as far again, with its stops at the line's other stations
 * (`calls`: its call at each, by station). The plan's own phases go as they did, on tracks that go on (joined).
 *
 * The run on the line goes by the times the server settled for it (lineArr, lineDep: settleLine),
 * not by Älmhult's times as they are now, so a train in a town of the line never jumps when they
 * change; the difference is taken up where nothing is drawn (`drawn`: there are tiles), between
 * Älmhult's tracks and the first town.
 */
export function onLine(p: Plan, data: RailData & { stops: LineStop[] }, calls: Map<string, TrainCall>, drawn: (x: number, z: number) => boolean = () => true): Plan {
    const pr = PROFILE[p.call.kind] ?? PROFILE.regional;
    const first = p.phases[0], last = p.phases[p.phases.length - 1];
    const out: Phase[] = [];
    const o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
    const c = p.call;
    const stopsOn = (way: Line) => {
        const list: Stop[] = [];
        for (const [station, sc] of calls) {
            if (sc.canceled || sc.pass) continue;
            const s = stopOnWay(way, data.stops, station, p.length);
            // only whether it stops: when, follows from the settled time at Älmhult
            if (s != null) list.push({ s, station });
        }
        return list.sort((a, b) => a.s - b.s);
    };
    // before: the way from where the first phase's line starts, backwards, reversed into travel order
    const h0 = first.head(p.t0);
    at(first.line, Math.max(0, h0), o);
    const back = wayOut(data, o.x, o.z, -o.tx, -o.tz);
    let t0 = p.t0;
    // (one that starts in Älmhult wasn't on the line before)
    if (back && back.len > 50 && !first.stand) {
        const way = line(back.pts.slice().reverse()), end = way.len + Math.min(0, h0);
        const stops = stopsOn(way).filter((s) => s.s < way.len - 50), v = Math.max(first.v(p.t0), 1);
        // as planned from the settled time (and a passing train's settled speed): where it comes
        // into Älmhult's tracks then
        const V = c.pass && c.lineSpeed ? c.lineSpeed : v;
        const Ev = c.lineArr ? c.lineArr - ((lineArrAt(c) - p.t0) * v) / V : p.t0;
        let ph = backward(way, end, Ev, V, stops, pr);
        if (Ev !== p.t0) {
            // the difference is taken up where nothing is drawn, from g0 to Älmhult's tracks
            const g0 = Math.min(way.len - undrawn(way, drawn).tail, end);
            const Tg = whenAt(ph, g0);
            if (Tg != null && Tg <= p.t0 - 1000) {
                ph = ph.filter((x) => x.from < Tg).map((x) => (x.to > Tg ? { ...x, to: Tg } : x));
                ph.push(takeUp(way, Tg, g0, p.t0, end));
            } else {
                // no room (Älmhult's time came minutes earlier than settled): Älmhult wins; before it,
                // the train is nowhere rather than somewhere it would have to jump from
                ph = [];
            }
        }
        // the plan's own phases have their moments (poseAt takes the first phase that has t)
        ph = ph.filter((x) => x.from < p.t0).map((x) => (x.to >= p.t0 ? { ...x, to: p.t0 - 0.001 } : x));
        if (ph.length) { out.push(...ph); t0 = ph[0]!.from; }
    }
    const own = out.length;
    out.push(...p.phases);
    // after: the way from where the last phase's line ends, onwards
    const h1 = last.head(p.t1);
    at(last.line, Math.min(last.line.len, h1), o);
    const ahead = wayOut(data, o.x, o.z, o.tx, o.tz);
    let t1 = p.t1;
    if (ahead && ahead.len > 50 && !last.stand) {
        const s0 = Math.max(0, h1 - last.line.len), stops = stopsOn(ahead).filter((s) => s.s > 50), v = last.v(p.t1);
        const V = c.pass && c.lineSpeed ? c.lineSpeed : v;
        const Ev = c.lineDep ? c.lineDep + ((p.t1 - lineDepAt(c)) * Math.max(v, 1)) / Math.max(V, 1) : p.t1;
        let ph = forward(ahead, s0, Ev, V, stops, pr);
        if (Ev !== p.t1) {
            const free = undrawn(ahead, drawn).head, g1 = Math.max(free, s0);
            // (southwards no town comes, only the kommun's border: nothing to be on time for, so it goes as it left)
            const Tg = free < ahead.len ? whenAt(ph, g1) : null;
            if (Tg != null && Tg >= p.t1 + 1000) {
                ph = ph.filter((x) => x.to > Tg).map((x) => (x.from < Tg ? { ...x, from: Tg } : x));
                ph.unshift(takeUp(ahead, p.t1, s0, Tg, g1));
            } else {
                // no room (it left Älmhult later than settled): planned from when it really left;
                // until then it was in Älmhult, so it was nowhere on the line to jump from; or no town ahead
                ph = forward(ahead, s0, p.t1, v, stops, pr);
            }
        }
        if (ph.length) { out.push(...ph); t1 = ph[ph.length - 1]!.to; }
    }
    const on = joined(p.phases, first.stand ? null : back && line(back.pts.slice().reverse()), last.stand ? null : ahead);
    out.splice(own, on.length, ...on);
    return { ...p, phases: out, t0, t1 };
}
