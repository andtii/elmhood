// How a road on the light ground ends (roads.ts, lightWork.ts roadsNear). Two roads of the file that meet end to end
// are one road to whoever looks at them: both are cut along the same slant between them (their mitre), so no wedge of
// grass shows on the outside of the bend. A road cut at a town's tile goes on a little past the tile's edge, where the
// cell's own edge cuts it: the tile cuts its road there too, so a road that crosses at an angle has no notch. Pure.
import type { FarRoad } from './roads.ts';

type XZ = [number, number];
/** The end of a road: the way from it into the road. */
type End = { d: XZ };

/** A tile's side (m), and how near a multiple of it counts as its edge. */
const TILE = 250, ON = 0.06;
/** The longest a road goes on past a tile's edge (m): enough for one that crosses at 8°. */
const ON_MOST = 25;
/** Two ends join when the bend between them is at most 120° (as the cosine between the two ways into the roads). */
const SHARP = 0.5;

const pointAt = (r: FarRoad, k: number): XZ => [r.p[k]! / 10, r.p[k + 1]! / 10];
const unit = (a: XZ, b: XZ): XZ => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
const keyOf = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const dot = (a: XZ, b: XZ) => a[0] * b[0] + a[1] * b[1];
/** Is it laid on the ground (no bridge with a deck or a gap)? */
const laid = (r: FarRoad) => !r.b || r.b === 'ground';

const known = new WeakMap<readonly FarRoad[], Map<string, End[]>>();
/** The ends of `roads`, by place. */
function endsOf(roads: readonly FarRoad[]): Map<string, End[]> {
    let m = known.get(roads);
    if (m) return m;
    known.set(roads, m = new Map());
    for (const r of roads) {
        if (!laid(r) || r.p.length < 4) continue;
        const n = r.p.length;
        for (const [a, b] of [[0, 2], [n - 2, n - 4]] as const) {
            const p = pointAt(r, a), k = keyOf(p), l = m.get(k), e = { d: unit(p, pointAt(r, b)) };
            if (l) l.push(e); else m.set(k, [e]);
        }
    }
    return m;
}

/** The way into the road that the road ending at `p` with the way `d` into it goes on as: the straightest on of those
 *  that end there, if it is theirs too; null when there is none. */
function onward(ends: readonly End[], d: XZ): XZ | null {
    const best = (of: XZ) => {
        let b: XZ | null = null;
        for (const e of ends) { const c = dot(e.d, of); if (c < SHARP && (!b || c < dot(b, of) - 1e-9)) b = e.d; }
        return b;
    };
    const o = best(d), back = o && best(o);
    return o && back && dot(back, d) > 0.9999 ? o : null;
}

/** How a road's line goes on at an end: `bend`, a point of the road it joins (its way there), or `past`, where it runs
 *  on to over a tile's edge; neither where it just ends. `p` the end, `q` the point of the line before it. */
export function endOf(roads: readonly FarRoad[], p: XZ, q: XZ, w: number): { bend?: XZ; past?: XZ } {
    const d = unit(p, q), on = onward(endsOf(roads).get(keyOf(p)) ?? [], d);
    if (on) return { bend: [p[0] + on[0], p[1] + on[1]] };
    const edge = (v: number) => Math.abs(v - Math.round(v / TILE) * TILE) < ON;
    // far enough that both its sides reach the edge: half its width along the edge, by how much it slants
    const past = (into: number, along: number) => Math.min(ON_MOST, (w / 2) * Math.abs(along) / Math.max(1e-3, Math.abs(into)) + 0.5);
    const far = edge(p[0]) ? past(d[0], d[1]) : edge(p[1]) ? past(d[1], d[0]) : 0;
    return far ? { past: [p[0] - d[0] * far, p[1] - d[1] * far] } : {};
}

/** A part of a road to lay: its line, how far along the road it begins, and the points its ends bend towards. */
export type Laid = { pts: XZ[]; s0: number; before?: XZ; after?: XZ };

/** `part` of road `r` (its whole line `pts`) with its two ends as they go on (only where it has the road's own ends). */
export function withEnds(roads: readonly FarRoad[], r: FarRoad, pts: readonly XZ[], part: { pts: XZ[]; s0: number }): Laid {
    const out: Laid = { pts: part.pts.slice(), s0: part.s0 }, n = pts.length, same = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
    if (!laid(r) || part.pts.length < 2) return out;
    if (same(part.pts[part.pts.length - 1]!, pts[n - 1]!)) {
        const e = endOf(roads, pts[n - 1]!, pts[n - 2]!, r.w);
        out.after = e.bend;
        if (e.past) out.pts.push(e.past);
    }
    if (same(part.pts[0]!, pts[0]!)) {
        const e = endOf(roads, pts[0]!, pts[1]!, r.w);
        out.before = e.bend;
        if (e.past) { out.pts.unshift(e.past); out.s0 -= Math.hypot(e.past[0] - pts[0]![0], e.past[1] - pts[0]![1]); }
    }
    return out;
}
