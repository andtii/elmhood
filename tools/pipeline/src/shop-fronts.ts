// Paving before the shops of a town of the region: from a shop's wall out to the street, as wide as its front,
// one strip where shops stand side by side on one wall. OSM draws the pavement along the street but nothing
// between it and a shop that stands back from it, so in the towns a shop stood on the lawn. Pure, tested
// (shop-fronts.test.ts); written as frontage paving (`fronts`) into streets.gen.json by build-streets.ts, drawn
// by the ground as the pipeline's own frontage strips (world/ground/roads.ts): level with what it meets.
import type { XZ } from './osm.ts';

export type FrontPlace = { id: string; kind: string; b?: string; door?: { x: number; z: number; nx: number; nz: number } };
export type FrontInput = {
  places: FrontPlace[];
  /** buildings by OSM id */
  buildings: Map<string, XZ[]>;
  /** every other building's footprint, to keep out of */
  footprints: XZ[][];
  /** streets, footways and paths: where the strip ends, at their edge (`walk`: a footway or path, no street) */
  ways: { pts: XZ[]; width: number; walk?: boolean }[];
  /** the pavements' and squares' areas: where the strip ends too */
  paved?: XZ[][];
  /** hedges, fences, walls: a strip whose way out crosses one is not laid */
  barriers: XZ[][];
  /** water */
  water: XZ[][];
  /** the ground's height */
  height: (x: number, z: number) => number;
  /** places whose front stays as it is (shop-front-fixes.ts), by OSM id */
  skip?: Set<string>;
};

/** The places with a front onto the street: shops, cafés and the like. */
export const FRONTED = new Set(['grocery', 'shop', 'hair', 'cafe', 'restaurant', 'fastfood', 'bank', 'pharmacy']);
/** At most this far out from the wall (m): a shop farther from its street keeps its lawn. */
export const MOST = 16;
/** Fronts on one wall closer than this (m) are one strip. */
export const JOIN = 6;
/** The front of one shop: this much each side of its door (m), within its wall. */
export const HALF = 4;
/** Steeper than this (rise over run) the strip is not laid: no paving down a bank. */
export const STEEP = 0.15;

const sub = (a: XZ, b: XZ): XZ => [a[0] - b[0], a[1] - b[1]];
const dot = (a: XZ, b: XZ) => a[0] * b[0] + a[1] * b[1];
function segDist(p: XZ, a: XZ, b: XZ) {
  const d = sub(b, a), L2 = dot(d, d) || 1, t = Math.max(0, Math.min(1, dot(sub(p, a), d) / L2));
  return Math.hypot(a[0] + d[0] * t - p[0], a[1] + d[1] * t - p[1]);
}
function inRing(p: XZ, r: XZ[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [a, b] = r[i], [d, e] = r[j];
    if ((b > p[1]) !== (e > p[1]) && p[0] < ((d - a) * (p[1] - b)) / (e - b) + a) c = !c;
  }
  return c;
}
function crosses(a: XZ, b: XZ, c: XZ, d: XZ) {
  const o = (p: XZ, q: XZ, r: XZ) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The paved strips before the town's shops: one ring each, from the wall to the nearest street or path edge. */
export function shopFronts({ places, buildings, footprints, ways, paved = [], barriers, water, height, skip = new Set() }: FrontInput): { id: string; ring: XZ[]; depth: number; places: string[]; level?: 'walk'; dips?: XZ[] }[] {
  // the shops on each wall: building, wall (its index), and the span of each along it
  const walls = new Map<string, { a: XZ; t: XZ; n: XZ; len: number; spans: [number, number, string][] }>();
  for (const p of places) {
    if (!FRONTED.has(p.kind) || !p.door || !p.b || skip.has(p.id)) continue;
    const ring = buildings.get(p.b);
    if (!ring) continue;
    const d: XZ = [p.door.x, p.door.z];
    let best = -1, bd = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const dd = segDist(d, ring[i], ring[(i + 1) % ring.length]);
      if (dd < bd) { bd = dd; best = i; }
    }
    if (best < 0 || bd > 1) continue;
    const a = ring[best], b = ring[(best + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 2) continue;
    const t: XZ = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    // outward: the door's own normal decides the side
    const n: XZ = dot([-t[1], t[0]], [p.door.nx, p.door.nz]) > 0 ? [-t[1], t[0]] : [t[1], -t[0]];
    const s = dot(sub(d, a), t), key = `${p.b}:${best}`;
    const w = walls.get(key) ?? { a, t, n, len, spans: [] };
    w.spans.push([Math.max(0, s - HALF), Math.min(len, s + HALF), p.id]);
    walls.set(key, w);
  }
  const out: { id: string; ring: XZ[]; depth: number; places: string[]; level?: 'walk'; dips?: XZ[] }[] = [];
  /** what is at p: a footway or path ('walk'), a pavement, square or car park ('pave'), a street, or nothing */
  const hit = (p: XZ): 'walk' | 'pave' | 'street' | null => {
    if (paved.some((r) => inRing(p, r))) return 'pave';
    let walk = false;
    for (const r of ways) if (r.pts.some((_, i) => i > 0 && segDist(p, r.pts[i - 1], r.pts[i]) < r.width / 2)) { if (!r.walk) return 'street'; walk = true; }
    return walk ? 'walk' : null;
  };
  const across = (p: XZ, q: XZ) => barriers.some((l) => l.some((_, i) => i > 0 && crosses(p, q, l[i - 1], l[i])));
  for (const [key, w] of walls) {
    // side by side: one strip where the fronts meet, or nearly
    const spans = w.spans.sort((x, y) => x[0] - y[0]), merged: [number, number, string[]][] = [];
    for (const [a, b, id] of spans) {
      const last = merged[merged.length - 1];
      if (last && a <= last[1] + JOIN) { last[1] = Math.max(last[1], b); last[2].push(id); } else merged.push([a, b, [id]]);
    }
    for (const [k, [s0, s1, ids]] of merged.entries()) {
      const at = (s: number, o: number): XZ => [w.a[0] + w.t[0] * s + w.n[0] * o, w.a[1] + w.t[1] * s + w.n[1] * o];
      // out from the wall every metre along the front until a street's, path's, pavement's or car park's edge: the
      // outer edge follows it, so the strip meets the way all along, with no steps
      const n = Math.max(2, Math.ceil(s1 - s0)), ss = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n);
      const met: ('walk' | 'pave' | 'street')[] = [];
      const reach = ss.map((s) => { for (let o = 0.25; o <= MOST + 0.01; o += 0.25) { const h = hit(at(s, o)); if (h) { met.push(h); return o; } } return NaN; });
      const found = reach.filter((d) => !Number.isNaN(d));
      if (found.length < reach.length * 2 / 3 || Math.max(...found) < 0.5) continue;      // no way within reach, or the pavement is at the wall
      // a metre that reaches nothing takes its neighbours' depth
      const depth = reach.map((d, i) => {
        if (!Number.isNaN(d)) return d;
        const l = reach.slice(0, i).reverse().find((x) => !Number.isNaN(x)), r = reach.slice(i + 1).find((x) => !Number.isNaN(x));
        return l === undefined ? r! : r === undefined ? l : (l + r) / 2;
      });
      // nothing in the way: no hedge, fence or wall across the way out, no water, no other building, no bank
      if (ss.some((s, i) => across(at(s, 0.1), at(s, depth[i])))) continue;
      const inner: XZ[] = [];
      for (const [i, s] of ss.entries()) for (let o = 0.6; o < depth[i]; o += 1.5) inner.push(at(Math.min(s1 - 0.3, Math.max(s0 + 0.3, s)), o));
      if (inner.some((p) => water.some((r) => inRing(p, r)) || footprints.some((r) => inRing(p, r)))) continue;
      const steep = ss.some((s, i) => {
        let prev = height(...at(s, 0.3));
        for (let o = 1.3; o <= depth[i] + 0.01; o += 1) { const h = height(...at(s, o)); if (Math.abs(h - prev) > STEEP) return true; prev = h; }
        return false;
      });
      if (steep) continue;
      const ring: XZ[] = [at(s0, 0.02), at(s1, 0.02), ...ss.map((s, i) => at(s, depth[i] + 0.3)).reverse()];
      // level with what it meets: a footway's flat paving where most of it meets a footway or path, else a
      // pavement's (raised, kerbed only against the street, its own edge against the lawn)
      const walk = met.filter((m) => m === 'walk').length * 2 > met.length;
      // a raised strip that meets the street itself has its kerb lowered before each door (dips)
      const doors = w.spans.filter((x) => ids.includes(x[2])).map(([a, b]) => (a + b) / 2);
      const dips = walk ? [] : doors.flatMap((s) => {
        const i = ss.reduce((bi, x, j) => (Math.abs(x - s) < Math.abs(ss[bi] - s) ? j : bi), 0);
        return hit(at(s, depth[i] + 0.3)) === 'street' ? [at(s, depth[i] + 0.3).map(r2) as XZ] : [];
      });
      out.push({ id: `front:${key}${merged.length > 1 ? `:${k}` : ''}`, ring: ring.map(([x, z]) => [r2(x), r2(z)] as XZ), depth: Math.round(Math.max(...depth) * 10) / 10, places: ids, ...(walk ? { level: 'walk' as const } : {}), ...(dips.length ? { dips } : {}) });
    }
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}
