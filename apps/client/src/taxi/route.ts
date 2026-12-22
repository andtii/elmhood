// The way for a taxi through the town's streets, along the lanes, the quickest. Pure, tested. It looks at
// thousands of lanes, so it is found a piece at a time (a generator).
import type { Graph } from '@elmhood/traffic';
import type { OnLane } from './lanes.ts';

/** The way: its points [x, z, x, z, …], and its length (m). */
export type Way = { pts: number[]; len: number };
/** So many lanes are looked at in a piece. */
const PIECE = 300;
/** Nobody drives faster than this (m/s, car.ts TOP); turning round first costs this much time (s). */
const TOP = 13.9, ROUND = 10;

/** The part of lane `i` from `a` to `b` m along it, added to `out`. */
function along(g: Graph, i: number, a: number, b: number, out: number[]) {
    const p = g.paths[i]!, at = (s: number) => {
        let k = 0;
        while (k < p.cum.length - 2 && p.cum[k + 1]! < s) k++;
        const l = p.cum[k + 1]! - p.cum[k]! || 1, u = Math.max(0, Math.min(1, (s - p.cum[k]!) / l));
        out.push(p.xs[k]! + (p.xs[k + 1]! - p.xs[k]!) * u, p.zs[k]! + (p.zs[k + 1]! - p.zs[k]!) * u);
    };
    at(a);
    for (let k = 1; k < p.cum.length - 1; k++) if (p.cum[k]! > a && p.cum[k]! < b) out.push(p.xs[k]!, p.zs[k]!);
    at(b);
}

/** The lane that goes the other way beside `on`, if there is one: one turns round onto it. */
export function other(g: Graph, on: OnLane): OnLane | null {
    const p = g.paths[on.lane]!;
    for (const i of g.tileLanes.get(p.tile) ?? []) {
        const q = g.paths[i]!;
        if (i === on.lane || q.edge !== p.edge) continue;
        const s = Math.max(0, Math.min(q.len, q.len - on.s));
        const o: number[] = [];
        along(g, i, s, s, o);
        return { lane: i, s, x: o[0]!, z: o[1]!, d: on.d, yaw: on.yaw + Math.PI };
    }
    return null;
}

/** The quickest way from `from` to `to` or to the other side of the street there; null when there is none. */
export function* findWay(g: Graph, from: OnLane, to: OnLane): Generator<void, Way | null> {
    const P = g.paths, time = new Map<number, number>(), before = new Map<number, number>(), heap: [t: number, lane: number][] = [];
    const push = (t: number, lane: number) => {
        let i = heap.push([t, lane]) - 1;
        while (i > 0) { const up = (i - 1) >> 1; if (heap[up]![0] <= heap[i]![0]) break; [heap[up], heap[i]] = [heap[i]!, heap[up]!]; i = up; }
    };
    const pop = () => {
        const top = heap[0]!, last = heap.pop()!;
        if (heap.length) {
            heap[0] = last;
            for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l; if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; }
        }
        return top;
    };
    const takes = (i: number) => P[i]!.len / Math.min(P[i]!.speed, TOP), goals = new Map([[to.lane, to.s]]), back = other(g, to), turned = other(g, from);
    if (back) goals.set(back.lane, back.s);
    const starts = new Map([[from.lane, from.s]]);
    if (turned) starts.set(turned.lane, turned.s);
    let best = Infinity, end = -1, straight = false;
    // what is left of the lane it is on, which may be all it takes
    for (const [i, s] of starts) {
        const extra = i === from.lane ? 0 : ROUND, v = Math.min(P[i]!.speed, TOP), goal = goals.get(i);
        if (goal !== undefined && goal >= s && extra + (goal - s) / v < best) { best = extra + (goal - s) / v; end = i; straight = true; }
        time.set(i, extra + (P[i]!.len - s) / v);
        for (const n of P[i]!.next) { const t = time.get(i)!; if (t < (time.get(n) ?? Infinity) && !starts.has(n)) { time.set(n, t); before.set(n, i); push(t, n); } }
    }
    for (let k = 1; heap.length; k++) {
        if (k % PIECE === 0) yield;
        const [t, i] = pop();
        if (t > time.get(i)!) continue;
        if (t >= best) break;
        const goal = goals.get(i);
        if (goal !== undefined) { const at = t + goal / Math.min(P[i]!.speed, TOP); if (at < best) { best = at; end = i; straight = false; } }
        for (const n of P[i]!.next) { const u = t + takes(i); if (u < (time.get(n) ?? Infinity) && !starts.has(n)) { time.set(n, u); before.set(n, i); push(u, n); } }
    }
    if (end < 0) return null;
    const pts: number[] = [], lanes = [end];
    if (!straight) while (before.has(lanes[0]!)) lanes.unshift(before.get(lanes[0]!)!);
    lanes.forEach((i, k) => along(g, i, k === 0 ? starts.get(i)! : 0, k === lanes.length - 1 ? goals.get(i)! : P[i]!.len, pts));
    let len = 0;
    for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!);
    return { pts, len };
}

/** Where (x, z) is on the way: how far off it (m), and what is left of it from there; looked for from the `from`th point on. */
export function onWay(w: Way, x: number, z: number, from = 0): { off: number; i: number; left: number; x: number; z: number } {
    let off = Infinity, at = from, qx = x, qz = z;
    for (let i = from; i + 3 < w.pts.length; i += 2) {
        const ax = w.pts[i]!, az = w.pts[i + 1]!, ex = w.pts[i + 2]! - ax, ez = w.pts[i + 3]! - az, l2 = ex * ex + ez * ez;
        const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)) : 0, d = Math.hypot(ax + ex * u - x, az + ez * u - z);
        // (the first of those as near: a way may cross itself)
        if (d < off - 0.5) { off = d; at = i; qx = ax + ex * u; qz = az + ez * u; }
    }
    let left = at + 3 < w.pts.length ? Math.hypot(w.pts[at + 2]! - qx, w.pts[at + 3]! - qz) : 0;
    for (let i = at + 2; i + 3 < w.pts.length; i += 2) left += Math.hypot(w.pts[i + 2]! - w.pts[i]!, w.pts[i + 3]! - w.pts[i + 1]!);
    return { off, i: at, left, x: qx, z: qz };
}
