// How a road on the light ground ends (roads.ts, lightWork.ts roadsNear). Two roads of the file that meet end to end
// are one road to whoever looks at them: both are cut along the same slant between them (their mitre), so no wedge of
// grass shows on the outside of the bend. A road cut at a town's tile goes on a little past the tile's edge, where the
// cell's own edge cuts it: the tile cuts its road there too, so a road that crosses at an angle has no notch. Pure.
import type { FarRoad } from './roads.ts';

type XZ = [number, number];
/** The end of a road: the way from it into the road. */
type End = { d: XZ; r: FarRoad };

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
            const p = pointAt(r, a), k = keyOf(p), l = m.get(k), e = { d: unit(p, pointAt(r, b)), r };
            if (l) l.push(e); else m.set(k, [e]);
        }
    }
    return m;
}

/** The end that the road ending with the way `d` into it goes on as: the straightest on of those
 *  that end there, if it is theirs too; null when there is none. */
function onward(ends: readonly End[], d: XZ): End | null {
    const best = (of: XZ) => {
        let b: End | null = null;
        for (const e of ends) { const c = dot(e.d, of); if (c < SHARP && (!b || c < dot(b.d, of) - 1e-9)) b = e; }
        return b;
    };
    const o = best(d), back = o && best(o.d);
    return o && back && dot(back.d, d) > 0.9999 ? o : null;
}

/** How a road's line goes on at an end: `bend`, a point of the road it joins (its way there), or `past`, where it runs
 *  on to over a tile's edge; neither where it just ends. `to`: half as wide as the wider road it joins. `p` the end, `q` the point of the line before it. */
export function endOf(roads: readonly FarRoad[], p: XZ, q: XZ, w: number): { bend?: XZ; past?: XZ; to?: number } {
    const d = unit(p, q), on = onward(endsOf(roads).get(keyOf(p)) ?? [], d);
    if (on) return { bend: [p[0] + on.d[0], p[1] + on.d[1]], ...(on.r.w > w + 0.01 ? { to: on.r.w / 2 } : {}) };
    const edge = (v: number) => Math.abs(v - Math.round(v / TILE) * TILE) < ON;
    // far enough that both its sides reach the edge: half its width along the edge, by how much it slants
    const past = (into: number, along: number) => Math.min(ON_MOST, (w / 2) * Math.abs(along) / Math.max(1e-3, Math.abs(into)) + 0.5);
    const far = edge(p[0]) ? past(d[0], d[1]) : edge(p[1]) ? past(d[1], d[0]) : 0;
    return far ? { past: [p[0] - d[0] * far, p[1] - d[1] * far] } : {};
}

/** The passages of roads through a place: every road that has a point there, with its ways on from it (one at its end). */
type Pass = { r: FarRoad; arms: XZ[]; /** each arm: the place's index in the road's points, and which way along them it goes */ ways: { k: number; to: 1 | -1 }[] };
const passed = new WeakMap<readonly FarRoad[], Map<string, Pass[]>>();
export function passes(roads: readonly FarRoad[]): Map<string, Pass[]> {
    let m = passed.get(roads);
    if (m) return m;
    passed.set(roads, m = new Map());
    for (const r of roads) if (laid(r)) for (let k = 0; k + 1 < r.p.length; k += 2) {
        const p = pointAt(r, k), ways = ([-1, 1] as const).filter((to) => k + 2 * to >= 0 && k + 2 * to + 1 < r.p.length).map((to) => ({ k, to }));
        const arms = ways.map(({ to }) => unit(p, pointAt(r, k + 2 * to))), key = keyOf(p), l = m.get(key), q = { r, arms, ways };
        if (l) l.push(q); else m.set(key, [q]);
    }
    return m;
}

/** Where a road comes out on another, which goes on past it: that one's ways on from there, half its width, and the roads it is. */
export type Mouth = { arms: XZ[]; half: number; of: readonly FarRoad[] };
/** The mouth of road `r` ending at `p` with the way `d` into it; null: it goes on there, or just ends. */
export function mouthOf(roads: readonly FarRoad[], r: FarRoad, p: XZ, d: XZ): Mouth | null {
    const key = keyOf(p), ends = endsOf(roads).get(key) ?? [];
    if (onward(ends, d)) return null;
    let best: Mouth | null = null;
    const take = (m: Mouth) => { if (!best || m.half > best.half) best = m; };
    for (const q of passes(roads).get(key) ?? []) if (q.r !== r && q.arms.length === 2) take({ arms: q.arms, half: q.r.w / 2, of: [q.r] });
    for (const e of ends) { const o = onward(ends, e.d); if (o && o.r !== r && e.r !== r) take({ arms: [e.d, o.d], half: Math.max(e.r.w, o.r.w) / 2, of: [e.r, o.r] }); }
    return best;
}

/** How far out along `d` the asphalt a mouth comes out on ends, `off` m to the side of its middle (positive: to the left of
 *  the way (d, up)); null: it comes in along it, not out on it. */
export function outOf(m: Pick<Mouth, 'arms' | 'half'>, d: XZ, off = 0): number | null {
    let far = Infinity;
    // (each side by the piece of the road that runs that way: it may bend there)
    const along = (u: XZ) => (-d[1] * u[0] + d[0] * u[1]) * off;
    for (const u of m.arms) {
        const s = -u[1] * d[0] + u[0] * d[1] < 0 ? -1 : 1, n: XZ = [-u[1] * s, u[0] * s], den = dot(n, d);
        if (den < SLANT) return null;
        if (!m.arms.some((o) => along(o) > along(u) + 1e-9)) far = Math.min(far, (m.half - UNDER - off * (-d[1] * n[0] + d[0] * n[1])) / den);
    }
    return far;
}
/** The least a mouth stands across the road it is on (the sine between them). */
const SLANT = 0.45;
/** So far in under the asphalt's edge it goes (m). */
const UNDER = 0.15;
/** So much wider it is where it meets it, on either side (m): a road, a way one car wide. */
export const FLARE = { road: 2.2, way: 1.1 };
export const flareOf = (w: number) => (w < 4 ? FLARE.way : FLARE.road);

const opened = new WeakMap<readonly FarRoad[], { x: number; z: number; r: number }[]>();
/** The mouths of `roads`, each a circle that nothing stands in. */
export function mouthsOf(roads: readonly FarRoad[]): { x: number; z: number; r: number }[] {
    let out = opened.get(roads);
    if (out) return out;
    opened.set(roads, out = []);
    for (const r of roads) if (laid(r) && r.p.length >= 4) for (const [a, b] of [[0, 2], [r.p.length - 2, r.p.length - 4]] as const) {
        const p = pointAt(r, a), d = unit(p, pointAt(r, b)), m = mouthOf(roads, r, p, d), s = m && outOf(m, d);
        if (s) out.push({ x: p[0] + d[0] * (s + 1), z: p[1] + d[1] * (s + 1), r: r.w / 2 + flareOf(r.w) + 0.6 });
    }
    return out;
}

/** What comes out on road `r` along it: where (m along), how far either way, on which side (1: the left of its line, -1; 0: both). */
export type Beside = { s: number; half: number; side: 1 | -1 | 0 };
export function besideOf(roads: readonly FarRoad[], r: FarRoad): Beside[] {
    const out: Beside[] = [], all = passes(roads), ends = endsOf(roads);
    for (let k = 0, s = 0; k + 1 < r.p.length; k += 2) {
        const p = pointAt(r, k), key = keyOf(p);
        if (k) s += Math.hypot(r.p[k]! - r.p[k - 2]!, r.p[k + 1]! - r.p[k - 1]!) / 10;
        const at = all.get(key)!;
        if (!at || at.length < 2) continue;
        const t = unit(pointAt(r, Math.max(0, k - 2)), pointAt(r, Math.min(r.p.length - 2, k + 2)));
        for (const q of at) if (q.r !== r && q.arms.length === 2) out.push({ s, half: q.r.w / 2 + 1.5, side: 0 });
        for (const e of ends.get(key) ?? []) if (e.r !== r && mouthOf(roads, e.r, p, e.d)?.of.includes(r)) out.push(besideAt(s, t, e.d, r.w / 2, e.r.w));
    }
    return out;
}
/** A way `w` wide that comes out along `d` on a road's stretch `t`, `s` m along it, half as wide as `half`. */
export function besideAt(s: number, t: XZ, d: XZ, half: number, w: number): Beside {
    const n = -t[1] * d[0] + t[0] * d[1], den = Math.max(0.3, Math.abs(n));
    return { s: s + (half * dot(t, d)) / den, half: (w / 2 + flareOf(w)) / den + 0.3, side: n > 0 ? 1 : -1 };
}

/** How a part's end looks: a `mouth` on another road, or as wide as `to` (half, m) there, where a wider road or a town's tile goes on. */
export type EndLook = { mouth?: Mouth; to?: number };
/** A part of a road to lay: its line, how far along the road it begins, and the points its ends bend towards. */
export type Laid = { pts: XZ[]; s0: number; before?: XZ; after?: XZ; start?: EndLook; end?: EndLook; /** what comes out on the road along it */ beside?: Beside[] };

/** `part` of road `r` (its whole line `pts`) with its two ends as they go on (only where it has the road's own ends). */
export function withEnds(roads: readonly FarRoad[], r: FarRoad, pts: readonly XZ[], part: { pts: XZ[]; s0: number }): Laid {
    const out: Laid = { pts: part.pts.slice(), s0: part.s0 }, n = pts.length, same = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
    if (!laid(r) || part.pts.length < 2) return out;
    if (!r.g) out.beside = besideOf(roads, r);
    const lookOf = (e: ReturnType<typeof endOf>, p: XZ, q: XZ): EndLook | undefined => {
        const to = e.to ?? (e.past && r.full ? r.full / 2 : undefined), mouth = e.bend || e.past ? null : mouthOf(roads, r, p, unit(p, q));
        return to ? { to } : mouth ? { mouth } : undefined;
    };
    if (same(part.pts[part.pts.length - 1]!, pts[n - 1]!)) {
        const e = endOf(roads, pts[n - 1]!, pts[n - 2]!, r.w);
        out.after = e.bend;
        out.end = lookOf(e, pts[n - 1]!, pts[n - 2]!);
        if (e.past) out.pts.push(e.past);
    }
    if (same(part.pts[0]!, pts[0]!)) {
        const e = endOf(roads, pts[0]!, pts[1]!, r.w);
        out.before = e.bend;
        out.start = lookOf(e, pts[0]!, pts[1]!);
        if (e.past) { out.pts.unshift(e.past); out.s0 -= Math.hypot(e.past[0] - pts[0]![0], e.past[1] - pts[0]![1]); }
    }
    return out;
}

/** A part as it is laid: its line and how wide it is at each point, how far along the road it begins, and where it meets
 *  another road the two corners of that end, on the other's edge ([left, right] of the line). */
export type Shaped = { pts: XZ[]; w: number[]; s0: number; before?: XZ; after?: XZ; first?: [XZ, XZ]; last?: [XZ, XZ] };
/** Over so many metres a road that is wider at its end narrows, and a mouth. */
const NARROWS = 22, MOUTH = 6.5;

/** The line `pts`, `w` wide, with its first end as `look` says. */
function shapeStart(pts: readonly XZ[], w: number, look: EndLook | undefined): { pts: XZ[]; w: number[]; cut: number; corners?: [XZ, XZ] } {
    const far: number[] = [0];
    for (let i = 1; i < pts.length; i++) far.push(far[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const total = far[far.length - 1]!, as = { pts: pts.slice(), w: pts.map(() => w), cut: 0 };
    const at = (s: number): XZ => { let i = 1; while (i < pts.length - 1 && far[i]! < s) i++; const a = pts[i - 1]!, b = pts[i]!, f = (s - far[i - 1]!) / Math.max(1e-9, far[i]! - far[i - 1]!); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    /** the line from `from` on, with points at `more`, as wide there as `width` says */
    const made = (from: number, more: number[], width: (s: number) => number) => {
        const ss = [from, ...more, ...far.filter((s) => s > from + 0.05)].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1]! > 0.02);
        return { pts: ss.map((s) => { const k = far.indexOf(s); return k < 0 ? at(s) : pts[k]!; }), w: ss.map(width), cut: from };
    };
    if (look?.to) {
        const wide = look.to * 2, k = Math.min(1, total / (NARROWS + 6)), a = 4 * k, b = (4 + NARROWS) * k;
        return made(0, [a, b].filter((s) => s < total), (s) => (s <= a ? wide : s >= b ? w : wide + ((w - wide) * (s - a)) / (b - a)));
    }
    if (!look?.mouth) return as;
    const d = unit(pts[0]!, pts[1]!), m = look.mouth, mid = outOf(m, d);
    if (mid === null || total < mid + 1.5) return as;
    const wide = total > mid + 14, flare = wide ? flareOf(w) : 0, half = w / 2 + flare, l = outOf(m, d, half), r = outOf(m, d, -half);
    if (l === null || r === null) return as;
    const p = pts[0]!, corner = (s: number, o: number): XZ => [p[0] + d[0] * s - d[1] * o, p[1] + d[1] * s + d[0] * o], a = Math.max(l, r, mid) + 0.8;
    // (askew it takes more room than there may be: then it is cut straight)
    if (a > total - 1 || far.length > 2 && a > far[1]! + 3) return made(mid, [], () => w);
    const out = made(mid, wide ? [a, a + 2, a + 4.5].filter((s) => s < total) : [a], (s) => w + 2 * flare * Math.max(0, 1 - Math.max(0, s - a + 0.8) / MOUTH) ** 2);
    // (no bend of its own before its corners are past)
    const keep = out.pts.map((_, i) => i).filter((i) => i === 0 || Math.hypot(out.pts[i]![0] - p[0], out.pts[i]![1] - p[1]) >= a - 0.05);
    return { pts: keep.map((i) => out.pts[i]!), w: keep.map((i) => out.w[i]!), cut: mid, corners: [corner(l, half), corner(r, -half)] };
}

/** `part` of a road `w` wide with both its ends as they look. */
export function shaped(part: Laid, w: number): Shaped {
    const a = shapeStart(part.pts, w, part.start), n = part.pts.length;
    const b = shapeStart(part.pts.slice().reverse(), w, part.end);
    if (!part.end || a.pts.length < 2) return { pts: a.pts, w: a.w, s0: part.s0 + a.cut, before: a.cut ? undefined : part.before, after: part.after, first: a.corners };
    if (!part.start) { return { pts: b.pts.reverse(), w: b.w.reverse(), s0: part.s0, before: part.before, after: b.cut ? undefined : part.after, last: b.corners && [b.corners[1], b.corners[0]] }; }
    // both: each half of it from the end it is nearest
    let L = 0;
    for (let i = 1; i < n; i++) L += Math.hypot(part.pts[i]![0] - part.pts[i - 1]![0], part.pts[i]![1] - part.pts[i - 1]![1]);
    const half = (q: { pts: XZ[]; w: number[]; cut: number }) => { const out: { p: XZ; w: number }[] = []; let s = q.cut; for (let i = 0; i < q.pts.length; i++) { if (i) s += Math.hypot(q.pts[i]![0] - q.pts[i - 1]![0], q.pts[i]![1] - q.pts[i - 1]![1]); if (s > L / 2) break; out.push({ p: q.pts[i]!, w: q.w[i]! }); } return out; };
    const all = [...half(a), ...half(b).reverse()].filter((q, i, l) => !i || Math.hypot(q.p[0] - l[i - 1]!.p[0], q.p[1] - l[i - 1]!.p[1]) > 0.02);
    return { pts: all.map((q) => q.p), w: all.map((q) => q.w), s0: part.s0 + a.cut, before: a.cut ? undefined : part.before, after: b.cut ? undefined : part.after, first: a.corners, last: b.corners && [b.corners[1], b.corners[0]] };
}
