// Streets lie even: measured ground (Lantmäteriet's, every metre) has the kerbs, ditches and verges beside a street, and a
// tile reads it every 5 m, so a street laid on it gets waves along its edges. Here each street gets a height of its own
// along its middle, smoothed, and the ground under it and its kerbs takes that, level across.
// The street at most CAP from what was measured; the ground just beside it, where a grid point in a ditch would pull the
// kerb down, at most VERGE. Where somebody built by hand, by bridges, tunnels, ramps and the ground fixes, and at
// the area's edge the ground stays as it is; beside other houses it is never raised over their floor.
// The railway's bed is graded after this (rail.ts), so a level crossing goes by the rails. Deterministic.
import type { RoadEdge, RoadGraph } from './roads.ts';
import type { XZ } from './osm.ts';

/** The most the ground is moved (m). */
export const CAP = 0.3;
/** ... and within NEXT m of a street's edge, but not by a wall, a track or water. */
export const VERGE = 0.6, NEXT = 5;
/** A height is taken this often along a street (m). */
const STEP = 5;
/** Rounds of smoothing, each with the neighbours STEP away: about 10 m to either side. */
const ROUNDS = 8;
/** The ground goes by the street this far beyond its edge (m), so that no grid point under its kerbs is left out, and eases
 *  back over EASE. */
const BESIDE = 4, EASE = 5;
/** Clear of what is made by hand: whole this far off (m). */
const HANDS_OFF = 5;
const CELL = 32;

export type BedHouse = { footprint: XZ[]; base: number; hand: boolean };
export type BedIn = {
  roads: RoadGraph; height(x: number, z: number): number; houses: BedHouse[];
  /** edges with heights of their own (grade.ts) */ graded: ReadonlySet<string>;
  /** places whose ground is set by hand, with how far round them it is */ fixed: { ring: XZ[]; blend: number }[];
  /** by a track or water: only CAP there */ tight(x: number, z: number): boolean;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
};

const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
const laid = (e: RoadEdge) => e.drivable && e.kind !== 'track' && !e.bridge && !e.tunnel;

type Seg = { ax: number; az: number; bx: number; bz: number; ha: number; hb: number; w: number; stays: boolean };

class Near<T> {
  private cells = new Map<string, T[]>();
  add(x0: number, z0: number, x1: number, z1: number, t: T) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = `${i},${j}`, l = this.cells.get(k);
      if (l) l.push(t); else this.cells.set(k, [t]);
    }
  }
  at(x: number, z: number): readonly T[] { return this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []; }
}

const toSeg = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return { d: Math.hypot(x - ax - dx * u, z - az - dz * u), u };
};
/** How far outside a ring a point is (m), 0 inside it. */
export function outside(x: number, z: number, ring: XZ[]): number {
  let d = Infinity, c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    d = Math.min(d, toSeg(x, z, xi, zi, xj, zj).d);
  }
  return c ? 0 : d;
}

/** The ground under and beside the streets: from a point and the height measured there, the height it gets. */
export function roadBed(q: BedIn): (x: number, z: number, h: number) => number {
  // heights along every street, its ends shared with the streets it meets
  const y: number[] = [], next: number[][] = [], pinned: boolean[] = [], nodes = new Map<string, number>();
  const point = (h: number) => { y.push(h); next.push([]); pinned.push(false); return y.length - 1; };
  const segs = new Near<Seg>(), list: { s: Omit<Seg, 'ha' | 'hb'>; a: number; b: number }[] = [];
  for (const e of q.roads.edges) {
    const own = q.graded.has(e.id) || !laid(e);
    if (own && !e.drivable && !q.graded.has(e.id)) continue;   // a path on the ground: goes by it
    if (e.drivable && e.kind === 'track' && !q.graded.has(e.id)) continue;
    const at: XZ[] = [], dir: XZ[] = [];
    e.pts.forEach((p, i) => {
      if (!i) { at.push(p); const n = e.pts[1] ?? p, L = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1; dir.push([(n[0] - p[0]) / L, (n[1] - p[1]) / L]); return; }
      const o = e.pts[i - 1], L = Math.hypot(p[0] - o[0], p[1] - o[1]), n = Math.max(1, Math.round(L / STEP));
      for (let k = 1; k <= n; k++) { at.push([o[0] + ((p[0] - o[0]) * k) / n, o[1] + ((p[1] - o[1]) * k) / n]); dir.push([(p[0] - o[0]) / (L || 1), (p[1] - o[1]) / (L || 1)]); }
    });
    const ids = at.map((p, i) => {
      const node = i === 0 ? e.from : i === at.length - 1 ? e.to : '';
      const seen = node ? nodes.get(node) : undefined;
      if (seen !== undefined) return seen;
      // the middle one of five across the carriageway: a kerb or a drain is not the street
      const across = [-0.4, -0.2, 0, 0.2, 0.4].map((k) => q.height(p[0] - dir[i][1] * e.width * k, p[1] + dir[i][0] * e.width * k)).sort((a, b) => a - b);
      const id = point(across[2]);
      if (node) nodes.set(node, id);
      return id;
    });
    for (let i = 1; i < ids.length; i++) {
      if (own) { pinned[ids[i - 1]] = pinned[ids[i]] = true; }
      next[ids[i - 1]].push(ids[i]); next[ids[i]].push(ids[i - 1]);
      list.push({ s: { ax: at[i - 1][0], az: at[i - 1][1], bx: at[i][0], bz: at[i][1], w: e.width / 2, stays: own }, a: ids[i - 1], b: ids[i] });
    }
  }
  const was = [...y];
  for (let r = 0; r < ROUNDS; r++) {
    const o = [...y];
    for (let i = 0; i < y.length; i++) if (!pinned[i] && next[i].length > 1) y[i] = (o[i] + next[i].reduce((s, j) => s + o[j], 0) / next[i].length) / 2;
  }
  for (let i = 0; i < y.length; i++) y[i] = was[i] + clamp(y[i] - was[i], CAP);
  const R = BESIDE + EASE;
  for (const { s, a, b } of list) {
    const r = s.w + R;
    segs.add(Math.min(s.ax, s.bx) - r, Math.min(s.az, s.bz) - r, Math.max(s.ax, s.bx) + r, Math.max(s.az, s.bz) + r, { ...s, ha: y[a], hb: y[b] });
  }
  const houses = new Near<BedHouse>(), fixed = new Near<{ ring: XZ[]; blend: number }>();
  const box = (ring: XZ[], r: number) => [Math.min(...ring.map((p) => p[0])) - r, Math.min(...ring.map((p) => p[1])) - r, Math.max(...ring.map((p) => p[0])) + r, Math.max(...ring.map((p) => p[1])) + r] as const;
  for (const h of q.houses) houses.add(...box(h.footprint, HANDS_OFF + EASE), h);
  for (const f of q.fixed) fixed.add(...box(f.ring, f.blend + EASE), f);

  return (x, z, h) => {
    let sum = 0, all = 0, share = 0, keep = 1, edge = Infinity;
    for (const s of segs.at(x, z)) {
      const { d, u } = toSeg(x, z, s.ax, s.az, s.bx, s.bz), w = 1 - smooth((d - s.w - BESIDE) / EASE);
      if (w <= 0) continue;
      if (s.stays) { keep = Math.min(keep, 1 - w); continue; }
      edge = Math.min(edge, d - s.w);
      // where streets meet, the nearest counts most
      const k = w / (Math.max(0, d - s.w) + 0.5 + 0.1 * d) ** 2;
      sum += k * (s.ha + (s.hb - s.ha) * u); all += k; share = Math.max(share, w);
    }
    if (!all) return h;
    const { minX, maxX, minZ, maxZ } = q.bounds;
    keep *= smooth((Math.min(x - minX, maxX - x, z - minZ, maxZ - z) - STEP) / 15);
    for (const f of fixed.at(x, z)) keep = Math.min(keep, smooth((outside(x, z, f.ring) - f.blend) / EASE));
    let floor = Infinity, wall = false;
    for (const b of houses.at(x, z)) {
      const d = outside(x, z, b.footprint);
      if (b.hand) keep = Math.min(keep, smooth((d - HANDS_OFF) / EASE));
      if (d < HANDS_OFF) wall = true;
      if (!b.hand && d < HANDS_OFF) floor = Math.min(floor, b.base);
    }
    const out = h + clamp(sum / all - h, edge > 0 && edge < NEXT && !wall && !q.tight(x, z) ? VERGE : CAP) * share * keep;
    return out > h && out > floor ? Math.max(h, floor) : out;
  };
}
