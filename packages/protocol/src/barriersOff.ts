// The map's hedges, fences and walls held off the streets as we draw them. OpenStreetMap has them where they are, but a
// street is drawn at its kind's width with a pavement beside it, so some came to stand on the pavement or in the roadway.
// One that runs along a street is moved out to behind its pavement, one that comes to it ends there, and one across a path
// has an opening. Whoever reads a tile's barriers does it by this (the client as a tile loads, the townsfolk's network, the
// audit): the tile's own data has the map's. Pure.
import { BUILT_UP_LAND, onBuiltUp, streetEdges } from './frontage.ts';
import { inRing } from './ring.ts';
import { segMeet } from './segMeet.ts';
import { nearestOnSeg, outsideDist } from './segment.ts';
import { STREET, type XZ } from './street.ts';

type Road = { kind: string; width: number; pts: XZ[]; surface?: string; sidewalk?: string; kerb?: false; h?: number[]; bridge?: boolean; tunnel?: boolean };
type Ring = { ring: XZ[]; holes?: XZ[][] };
export type Barrier = { id?: string; kind: string; h: number; pts: XZ[]; /** what its colours come from (default: its id and place) */ seed?: string };
export type StreetTile<B extends Barrier = Barrier> = { roads: Road[]; areas: (Ring & { kind: string })[]; buildings: { footprint: XZ[] }[]; barriers?: B[] };

/** One stands so far from a pavement or a kerb with its side (m); it is looked at this closely. */
const AIR = 0.1, STEP = 0.5;
/** Moved at most so far (m): one farther in is left out there. A piece shorter than SHORT is left out too. */
const MOST = 4.5, SHORT = 1;
/** It runs along a street when the two are at less than 45 degrees. */
const ALONG = Math.SQRT1_2;
/** So far from a house's wall there is room for it (m). */
const WALL = 0.3;
/** What stands on a tile's edge of a street by itself, or holds the ground up, stays. */
const MOVES = new Set(['hedge', 'fence', 'wall']);

/** Half a barrier's thickness as drawn (world/nature/barrierGeo.ts). */
export const halfThick = (b: Pick<Barrier, 'kind' | 'h'>) => (b.kind === 'hedge' ? Math.min(0.6, 0.3 + b.h * 0.15) : b.kind === 'fence' ? 0.08 : 0.2);

type Band = { pts: XZ[]; left: number; right: number; box: [number, number, number, number] };
const boxOf = (pts: readonly XZ[], by: number): [number, number, number, number] => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0 - by, z0 - by, x1 + by, z1 + by];
};
const meet = (a: readonly number[], b: readonly number[]) => a[0]! < b[2]! && a[2]! > b[0]! && a[1]! < b[3]! && a[3]! > b[1]!;

/** A tile's streets with their kerbs and pavements, each side's reach from the middle. */
export class StreetSides {
  private bands: Band[];
  constructor(t: Pick<StreetTile, 'roads' | 'areas'>, drives: ReadonlySet<string>) {
    const land = t.areas.filter((a) => BUILT_UP_LAND.has(a.kind)), builtUp = ([x, z]: XZ) => land.some((a) => inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z)));
    this.bands = t.roads.filter((r) => drives.has(r.kind) && !r.h && !r.bridge && !r.tunnel && r.pts.length > 1).map((r) => {
      const { kerb, pave } = streetEdges(r, onBuiltUp(r.pts, builtUp));
      const side = (s: 'left' | 'right') => r.width / 2 + (kerb || pave === 'both' || pave === s ? STREET.kerb : 0) + (pave === 'both' || pave === s ? STREET.pavement : 0);
      const [left, right] = [side('left'), side('right')];
      return { pts: r.pts, left, right, box: boxOf(r.pts, Math.max(left, right)) };
    });
  }
  /** Those of them that reach into a box. */
  near(box: readonly number[]): StreetSides {
    const some = new StreetSides({ roads: [], areas: [] }, new Set());
    some.bands = this.bands.filter((b) => meet(b.box, box));
    return some;
  }
  get none() { return !this.bands.length; }
  /** How far (x, z) with `r` round it is into a street or its pavement, where it would be clear of it, and the way the street
   *  runs there; null when it is clear. Of several the one it is deepest in. */
  into(x: number, z: number, r: number): { by: number; out: XZ; way: XZ } | null {
    let best: { by: number; out: XZ; way: XZ } | null = null;
    for (const s of this.bands) {
      const last = s.pts.length - 2;
      let d = Infinity, hit: { q: XZ; way: XZ; reach: number; past: boolean } | null = null;
      for (let i = 0; i <= last; i++) {
        const a = s.pts[i]!, b = s.pts[i + 1]!, n = nearestOnSeg(x, z, a, b);
        if (n.d >= d) continue;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, way: XZ = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], along = (x - n.q[0]) * way[0] + (z - n.q[1]) * way[1];
        d = n.d;
        // right of the way it runs is +: x, z with z down the map
        hit = { q: n.q, way, reach: way[0] * (z - n.q[1]) - way[1] * (x - n.q[0]) > 0 ? s.right : s.left, past: (i === 0 && n.t <= 0 && along < -1e-6) || (i === last && n.t >= 1 && along > 1e-6) };
      }
      if (!hit || hit.past) continue;
      const by = hit.reach + r - d;
      if (by <= 1e-6 || (best && by <= best.by)) continue;
      const nx = d > 1e-3 ? (x - hit.q[0]) / d : -hit.way[1], nz = d > 1e-3 ? (z - hit.q[1]) / d : hit.way[0];
      best = { by, out: [hit.q[0] + nx * (hit.reach + r), hit.q[1] + nz * (hit.reach + r)], way: hit.way };
    }
    return best;
  }
}

const cm = (v: number) => Math.round(v * 100) / 100;
/** The points a line can do without, no farther than 3 cm from it. */
function plain(pts: XZ[]): XZ[] {
  if (pts.length < 3) return pts;
  const a = pts[0]!, b = pts[pts.length - 1]!;
  let far = 0.03, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const { d } = nearestOnSeg(pts[i]![0], pts[i]![1], a, b); if (d > far) { far = d; at = i; } }
  return at ? [...plain(pts.slice(0, at + 1)).slice(0, -1), ...plain(pts.slice(at))] : [a, b];
}

/** A tile's barriers, off its streets. The ones nothing is wrong with are the very same; one that is moved keeps its colours. */
export function barriersOff<B extends Barrier>(t: StreetTile<B>, drives: ReadonlySet<string>): B[] {
  const streets = new StreetSides(t, drives), paths = t.roads.filter((r) => !drives.has(r.kind) && !r.h && !r.bridge && !r.tunnel).map((r) => ({ r, box: boxOf(r.pts, r.width) }));
  return (t.barriers ?? []).flatMap((b) => {
    if (!MOVES.has(b.kind)) return [b];
    const thick = halfThick(b) + AIR, box = boxOf(b.pts, 1), near = streets.near(box), over = paths.filter((p) => meet(p.box, box));
    const holes: { x: number; z: number; r: number }[] = [];
    for (const { r } of over) for (let i = 1; i < r.pts.length; i++) for (let j = 1; j < b.pts.length; j++) {
      const at = segMeet(r.pts[i - 1]!, r.pts[i]!, b.pts[j - 1]!, b.pts[j]!);
      if (at) holes.push({ x: at[0], z: at[1], r: r.width / 2 + thick });
    }
    if (near.none && !holes.length) return [b];
    const houses = near.none ? [] : t.buildings.filter((h) => meet(boxOf(h.footprint, MOST), box));
    let same = true, run: XZ[] = [];
    const runs: XZ[][] = [], end = () => { if (run.length > 1) runs.push(run); run = []; };
    for (let i = 1; i < b.pts.length; i++) {
      const [a, c] = [b.pts[i - 1]!, b.pts[i]!], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.ceil(l / STEP));
      if (!l) continue;
      const way: XZ = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const p: XZ = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n];
        let at: XZ | null = holes.some((h) => Math.hypot(h.x - p[0], h.z - p[1]) < h.r) ? null : p;
        // out of one street it may come into the next one
        for (let tries = 0; at && tries < 4; tries++) {
          const s = near.into(at[0], at[1], thick);
          if (!s) break;
          at = tries < 3 && Math.abs(s.way[0] * way[0] + s.way[1] * way[1]) > ALONG ? s.out : null;
        }
        if (at && at !== p && (Math.hypot(at[0] - p[0], at[1] - p[1]) > MOST || houses.some((h) => outsideDist(h.footprint, at![0], at![1]) < WALL))) at = null;
        if (at !== p) same = false;
        // not across the street to its other side
        const was = run[run.length - 1];
        if (!at || (was && Math.hypot(at[0] - was[0], at[1] - was[1]) > 4 * STEP)) end();
        if (at) run.push(at);
      }
    }
    end();
    if (same) return [b];
    return runs.map((r) => plain(r).map(([x, z]): XZ => [cm(x), cm(z)])).filter((r) => r.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - r[i - 1]![0], p[1] - r[i - 1]![1]) : 0), 0) >= SHORT).map((pts) => ({ ...b, pts, seed: b.seed ?? `${b.id}${b.pts[0]!.join()}` }));
  });
}
