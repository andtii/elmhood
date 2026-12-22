// The ground over a tunnel. Lantmäteriet's ground is measured without bridges, so where a street crosses a tunnel the
// trench the tunnel lies in runs on under the street, and the street, laid on the ground, went down into it: up to 2.8 m,
// with grass through the asphalt. Here the ground under such a street, and beside it, is lifted to the line between the
// firm ground on either side of the trench. Only ever up; never over a house's floor, nor out along the tunnel's trenches.
// Before the streets are evened out (road-bed.ts) and the railway's bed is graded (rail.ts). A tunnel measured on the
// spot has its ground from ground-fixes.ts. Deterministic.
import { UNDERPASS, inRing, nearestOnSeg, tunnelEdge } from '@elmhood/protocol';
import type { RoadEdge } from './roads.ts';
import type { XZ } from './osm.ts';

/** The trench's sides reach at most this far beyond the tunnel's own (m): firm ground is looked for up to there. */
export const SIDES = 14;
/** The ground goes by the street this far beyond its edge (m), and eases back over EASE. */
const BESIDE = 4, EASE = 5;
/** Out from under the tunnel's roof it is back as measured this far beyond its mouths (m). */
const MOUTH = 3;
/** A dip less than this (m) is the ground's own. */
const LEAST = 0.3;
const STEP = 1;

export type CoverIn = {
  edges: readonly RoadEdge[]; height(x: number, z: number): number;
  /** edges with heights of their own (grade.ts) */ graded: ReadonlySet<string>;
  houses?: readonly { footprint: XZ[]; base: number }[];
};
/** One street over one tunnel: the street's line there, from `a` to `b` metres along it, with the ground's height at both. */
export type Cover = { street: XZ[]; half: number; a: number; b: number; ha: number; hb: number; tunnel: XZ[]; at: XZ; deep: number };

const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const lengths = (pts: readonly XZ[]) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1])); return s; };
/** The nearest point of a line: how far along it, and how far off. */
function on(pts: readonly XZ[], s: readonly number[], x: number, z: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity };
  for (let i = 1; i < pts.length; i++) { const n = nearestOnSeg(x, z, pts[i - 1]!, pts[i]!); if (n.d < best.d) best = { s: s[i - 1]! + n.t * (s[i]! - s[i - 1]!), d: n.d }; }
  return best;
}
function point(pts: readonly XZ[], s: readonly number[], at: number): XZ {
  let i = 1;
  while (i + 1 < pts.length && s[i]! < at) i++;
  const u = (at - s[i - 1]!) / (s[i]! - s[i - 1]! || 1), [a, b] = [pts[i - 1]!, pts[i]!];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

/** Each street with the pieces of it that follow at its ends (its name's, or its way's), so a crossing near a junction is seen whole. */
function whole(e: RoadEdge, byNode: Map<string, RoadEdge[]>): XZ[] {
  const goes = (o: RoadEdge) => o !== e && (e.name ? o.name === e.name : o.way === e.way);
  const way = (p: XZ, q: XZ): XZ => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  /** The piece that goes straightest on from the node `n` (where a street parts in two carriageways there are two). */
  const next = (n: string) => {
    const end = n === e.to, u = end ? way(e.pts[e.pts.length - 2]!, e.pts[e.pts.length - 1]!) : way(e.pts[1]!, e.pts[0]!);
    const on = (o: RoadEdge) => { const v = o.from === n ? way(o.pts[0]!, o.pts[1]!) : way(o.pts[o.pts.length - 1]!, o.pts[o.pts.length - 2]!); return u[0] * v[0] + u[1] * v[1]; };
    return byNode.get(n)!.filter((o) => goes(o) && on(o) > 0.7).sort((a, b) => on(b) - on(a) || (a.id < b.id ? -1 : 1))[0] ?? null;
  };
  const from = next(e.from), to = next(e.to), pts = [...e.pts];
  if (from) pts.unshift(...(from.to === e.from ? from.pts.slice(0, -1) : from.pts.slice(1).reverse()));
  if (to && to !== from) pts.push(...(to.from === e.to ? to.pts.slice(1) : to.pts.slice(0, -1).reverse()));
  return pts;
}

/** Every street that lies over a tunnel and dips into its trench. */
export function covers({ edges, height, graded }: CoverIn): Cover[] {
  const tunnels = edges.filter((e) => e.tunnel && !tunnelEdge(e.id) && !UNDERPASS.ways.includes(e.way)), out: Cover[] = [];
  const byNode = new Map<string, RoadEdge[]>();
  for (const e of edges) if (e.drivable && !e.tunnel) for (const n of [e.from, e.to]) { const l = byNode.get(n); if (l) l.push(e); else byNode.set(n, [e]); }
  for (const t of tunnels) for (const e of edges) {
    if (!e.drivable || e.tunnel || e.bridge || graded.has(e.id)) continue;
    const cross = crossing(e.pts, t.pts);
    if (!cross) continue;
    const street = whole(e, byNode), s = lengths(street), c = on(street, s, cross.p[0], cross.p[1]).s;
    // the firm ground: the two points, one on either side, whose line passes highest over the tunnel
    const reach = Math.min(30, (t.width / 2 + SIDES) / cross.sin), side = (way: 1 | -1) => {
      const l: { s: number; h: number }[] = [];
      for (let d = t.width / 2 + 1; d <= reach; d += STEP) { const k = c + way * d; if (k < 0 || k > s[s.length - 1]!) break; const p = point(street, s, k), h = height(p[0], p[1]); if (Number.isFinite(h)) l.push({ s: k, h }); }
      return l;
    };
    const before = side(-1), after = side(1), own = height(cross.p[0], cross.p[1]);
    let best: Cover | null = null, high = own + LEAST;
    for (const p of before) for (const q of after) {
      const h = p.h + ((q.h - p.h) * (c - p.s)) / (q.s - p.s);
      if (h > high + 0.02) { high = h; best = { street, half: e.width / 2, a: p.s, b: q.s, ha: p.h, hb: q.h, tunnel: t.pts, at: cross.p, deep: h - own }; }
    }
    if (best) out.push(best);
  }
  return out;
}

/** Where two lines cross, and the sine of the angle between them there. */
function crossing(a: readonly XZ[], b: readonly XZ[]): { p: XZ; sin: number } | null {
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) {
    const [p, q, r, s] = [a[i - 1]!, a[i]!, b[j - 1]!, b[j]!], ux = q[0] - p[0], uz = q[1] - p[1], vx = s[0] - r[0], vz = s[1] - r[1], d = ux * vz - uz * vx;
    if (!d) continue;
    const u = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / d, v = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / d;
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return { p: [p[0] + ux * u, p[1] + uz * u], sin: Math.max(0.3, Math.abs(d) / (Math.hypot(ux, uz) * Math.hypot(vx, vz))) };
  }
  return null;
}

/** The ground with every tunnel under a street covered: from a point and the height measured there, the height it gets. */
export function tunnelCover(q: CoverIn): (x: number, z: number, h: number) => number {
  const list = covers(q).map((c) => ({ ...c, s: lengths(c.street), t: lengths(c.tunnel) }));
  return (x, z, h) => {
    let y = h;
    for (const c of list) {
      if (Math.hypot(x - c.at[0], z - c.at[1]) > 60) continue;
      const p = on(c.street, c.s, x, z);
      if (p.s < c.a || p.s > c.b) continue;
      const across = 1 - smooth((p.d - c.half - BESIDE) / EASE);
      if (across <= 0) continue;
      // beyond the tunnel's mouths its trench is open: only as far as the roof
      const m = on(c.tunnel, c.t, x, z), end = m.s <= 0 || m.s >= c.t[c.t.length - 1]! ? past(c.tunnel, m.s <= 0, x, z) : 0;
      const w = across * (p.d <= c.half ? 1 : 1 - smooth(end / MOUTH)), line = c.ha + ((c.hb - c.ha) * (p.s - c.a)) / (c.b - c.a);
      y = Math.max(y, h + (line - h) * w);
    }
    if (y > h) for (const b of q.houses ?? []) if (y > b.base && close(b.footprint, x, z)) y = Math.max(h, b.base);
    return y;
  };
}

/** How far beyond the end of a line a point lies, along the line (m). */
function past(pts: readonly XZ[], first: boolean, x: number, z: number): number {
  const [a, b] = first ? [pts[0]!, pts[1]!] : [pts[pts.length - 1]!, pts[pts.length - 2]!], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  return Math.max(0, ((x - a[0]) * (a[0] - b[0]) + (z - a[1]) * (a[1] - b[1])) / l);
}
/** In a house or within a grid step of it: its ground is drawn from this point too. */
const close = (ring: readonly XZ[], x: number, z: number) => inRing(ring, x, z) || ring.some((p, i) => nearestOnSeg(x, z, p, ring[(i + 1) % ring.length]!).d < 5);
