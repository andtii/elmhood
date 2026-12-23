// Trains on the line through the region (town/line.gen.json, tools/pipeline/src/line.ts): a train's
// run beyond Älmhult's own tracks, before it comes into them and after it leaves them, with its stops
// at the line's other stations (Diö) where their boards say it stops (when follows
// from its time at Älmhult, so it never jumps when a board's times change). Älmhult's part of a plan
// (plan.ts) is never moved: these phases end where it starts and start where it ends, so a client
// with the line and one without see the same train wherever both draw it. Pure.
import { BRANCH, BRANCH_SPEED, headAt, legHead, legSpeed, lineArrAt, lineDepAt, profileOf, runIn, runOut, type Leg, type LineHalt, type TrainCall } from '@elmhood/protocol';
import { at, line, project, type Line, type P3, type RailData, type RailEdge } from '../world/rail/railData.ts';
import { type Phase, type Plan } from './plan.ts';

/** How far along the line beyond Älmhult's tracks a train is followed (m). */
const REACH = 34000;
/** A train is drawn while its middle is within this and its own length of the player (m, Trains.tsx): less than the line goes
 *  on past the kommun's border, so it is out of sight before its rails end (border.test.ts). */
export const FOLLOWED = 2000;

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
 * main track or branch there, at each node on along the edge that turns least (main tracks first). Null when
 * no track of `data` is within 12 m.
 */
export function wayOut(data: RailData, x: number, z: number, dx: number, dz: number, reach = REACH): Line | null {
    let best: { e: RailEdge; i: number; d: number; u: number } | null = null;
    for (const e of data.edges) {
        if (e.kind !== 'main' && e.kind !== 'branch') continue;
        for (let i = 0; i + 1 < e.pts.length; i++) {
            const a = e.pts[i], b = e.pts[i + 1];
            const ex = b[0] - a[0], ez = b[2] - a[2], L2 = ex * ex + ez * ez || 1;
            const u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[2]) * ez) / L2));
            const px = x - a[0] - u * ex, pz = z - a[2] - u * ez;
            if (px * px + pz * pz >= 144) continue;   // (nearly all: thousands of pieces)
            const d = Math.hypot(px, pz);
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
            const op = o.fwd ? o.e.pts : [o.e.pts[o.e.pts.length - 1]!, o.e.pts[o.e.pts.length - 2]!];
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

/** Kept of a graph: its ways out of Älmhult (`on`), each the other way round too (`to`, in travel order towards Älmhult). There are a few, the
 *  same for every train at every update of the timetable; working them out again took 30 ms each time. */
type Way = { on: Line; to: Line };
const ways = new WeakMap<RailData, Map<string, Way | null>>(), WAYS = 40;
function wayFrom(data: RailData, o: { x: number; z: number }, dx: number, dz: number): Way | null {
    let had = ways.get(data);
    if (!had) ways.set(data, (had = new Map()));
    const key = `${o.x},${o.z},${dx},${dz}`, was = had.get(key);
    if (was !== undefined) return was;
    if (had.size >= WAYS) had.clear();
    const on = wayOut(data, o.x, o.z, dx, dz), way = on && { on, to: line(on.pts.slice().reverse()) };
    had.set(key, way);
    return way;
}

/** One of a run's legs (trainRun.ts) along `way`, as a phase of a plan. */
const phase = (way: Line, l: Leg): Phase => ({ line: way, from: l.from, to: l.to, head: (t) => legHead(l, t), v: (t) => legSpeed(l, t), ...(l.at ? { stand: true, at: l.at } : {}) });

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

type Drawn = (x: number, z: number) => boolean;
const everywhere: Drawn = () => true, bare = new WeakMap<Line, { drawn: Drawn; head: number; tail: number }>();
/** How far from its start along `way` nothing is drawn (`drawn`: tiles there), and from its end; kept, as the ways are. */
function undrawn(way: Line, drawn: Drawn): { head: number; tail: number } {
    const had = bare.get(way);
    if (had?.drawn === drawn) return had;
    let i = 0, j = way.pts.length - 1;
    while (i < way.pts.length && !drawn(way.pts[i]![0], way.pts[i]![2])) i++;
    while (j >= 0 && !drawn(way.pts[j]![0], way.pts[j]![2])) j--;
    const now = { drawn, head: i < way.pts.length ? way.cum[i]! : way.len, tail: j >= 0 ? way.len - way.cum[j]! : way.len };
    bare.set(way, now);
    return now;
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
export function onLine(p: Plan, data: RailData & { stops: LineStop[] }, calls: Map<string, TrainCall>, drawn: Drawn = everywhere): Plan {
    // (one of the branch's keeps to the branch's speed)
    const kind = profileOf(p.call.kind), pr = p.call.track === BRANCH ? { ...kind, V: BRANCH_SPEED } : kind;
    const first = p.phases[0], last = p.phases[p.phases.length - 1];
    const out: Phase[] = [];
    const o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
    const c = p.call;
    const stopsOn = (way: Line) => {
        const list: LineHalt[] = [];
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
    const back = wayFrom(data, o, -o.tx, -o.tz);
    let t0 = p.t0;
    // (one that starts in Älmhult wasn't on the line before)
    if (back && back.on.len > 50 && !first.stand) {
        const way = back.to, end = way.len + Math.min(0, h0);
        const stops = stopsOn(way).filter((s) => s.s < way.len - 50), v = Math.max(first.v(p.t0), 1);
        // as planned from the settled time (and a passing train's settled speed): where it comes
        // into Älmhult's tracks then
        const V = c.pass && c.lineSpeed ? c.lineSpeed : v;
        const Ev = c.lineArr ? c.lineArr - ((lineArrAt(c) - p.t0) * v) / V : p.t0;
        // (the difference is taken up where nothing is drawn, from g0 to Älmhult's tracks)
        const ph = runIn(end, p.t0, Ev, V, stops, pr, way.len - undrawn(way, drawn).tail).map((l) => phase(way, l));
        if (ph.length) { out.push(...ph); t0 = ph[0]!.from; }
    }
    const own = out.length;
    out.push(...p.phases);
    // after: the way from where the last phase's line ends, onwards
    const h1 = last.head(p.t1);
    at(last.line, Math.min(last.line.len, h1), o);
    const ahead = wayFrom(data, o, o.tx, o.tz)?.on;
    let t1 = p.t1;
    if (ahead && ahead.len > 50 && !last.stand) {
        const s0 = Math.max(0, h1 - last.line.len), stops = stopsOn(ahead).filter((s) => s.s > 50), v = last.v(p.t1);
        const V = c.pass && c.lineSpeed ? c.lineSpeed : v;
        const Ev = c.lineDep ? c.lineDep + ((p.t1 - lineDepAt(c)) * Math.max(v, 1)) / Math.max(V, 1) : p.t1;
        // (southwards no town comes, only the kommun's border: nothing to be on time for, so it goes as it left)
        const ph = runOut(ahead.len + 200, s0, p.t1, v, Ev, V, stops, pr, undrawn(ahead, drawn).head).map((l) => phase(ahead, l));
        if (ph.length) { out.push(...ph); t1 = ph[ph.length - 1]!.to; }
    }
    const on = joined(p.phases, first.stand ? null : back && back.to, last.stand ? null : ahead ?? null);
    out.splice(own, on.length, ...on);
    return { ...p, phases: out, t0, t1 };
}
