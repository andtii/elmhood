// The map's footpaths led on to where they were going. OpenStreetMap often ends one on the lawn a few metres before the
// house, the street or the path it leads to: on a map one doesn't see it, in the town one does. Straight on, or a little to
// the side, it goes on to the nearest of those, unless something stands in the way. One with nothing to come to is worn away
// into the grass at that end (`worn`), as a trodden path is: its drawing narrows there (ground/roads.ts). Whoever draws a tile's roads does it by
// this (the client as a tile loads, the audit); the tile's own data, and the road graph, have the map's. Pure.
import { inRing } from './ring.ts';
import { segMeet } from './segMeet.ts';
import { lineDist, nearestOnSeg, outsideDist } from './segment.ts';
import type { XZ } from './street.ts';

type Path = { kind: string; width: number; pts: XZ[]; h?: number[]; bridge?: boolean; tunnel?: boolean; worn?: Worn };
/** Whether a path wears out into the grass at its first point and at its last. */
export type Worn = readonly [boolean, boolean];
type House = { kind: string; area: number; footprint: XZ[] };
export type PathTile<R extends Path = Path> = {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: R[]; buildings: House[]; areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[]; barriers?: { pts: XZ[] }[]; rails?: { pts: XZ[] }[];
  props?: { kind: string; p: XZ }[];
};

/** So far on at most (m); this near something it has come to it already; so far to the side (degrees). */
const MOST = 14, THERE = 0.6, TURN = 60;
/** Nobody has a path to these. */
const SHED = /garage|carport|shed|roof|hut|greenhouse|silo|tank|barn|farm_auxiliary|transformer|service/;
/** A path that ends on one of these has come to it. */
const GOAL = /^(parking|bus_station|paved|platform|pitch|water|sand)$/;
/** One that ends this near (m) a wall, a bench, a fence or such a ground has come to that, though not quite; and at its tile's edge
 *  one doesn't see what it comes to. */
const BY_WALL = 2.5, BY_FENCE = 1.5, BY_GOAL = 2, BY_EDGE = 3;
export const BY_BENCH = 5;
const cm = (v: number) => Math.round(v * 100) / 100;

/** A tile's roads, its footpaths led on, without the steps that lead nowhere at all. The ones nothing is missing of are the very same. `drives`: the kinds cars drive on. */
export function pathsOn<R extends Path>(t: PathTile<R>, drives: ReadonlySet<string>): R[] {
  const ways = t.roads.filter((r) => r.pts.length > 1), { minX, maxX, minZ, maxZ } = t.bounds;
  const by = (pts: readonly XZ[], [x, z]: XZ, r: number) => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [a, b] of pts) { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, a); z1 = Math.max(z1, b); }
    return x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
  };
  /** Whether its end `p` lies on its own line farther on: it goes round and comes back to itself. */
  const round = (r: R, p: XZ) => {
    const pts = r.pts[0] === p ? r.pts : [...r.pts].reverse(), reach = r.width / 2 + THERE;
    let i = 1;
    for (let s = 0; i < pts.length && s < 2 * reach; i++) s += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    return pts.length > i && lineDist(pts.slice(i - 1), p[0], p[1]) < reach;
  };
  /** Whether its end `p`, which leads on to nothing, is by something one would walk to all the same. */
  const comes = (r: R, p: XZ, [x, z] = p) => Math.min(x - minX, maxX - x, z - minZ, maxZ - z) < BY_EDGE || round(r, p)
    || t.buildings.some((b) => by(b.footprint, [x, z], BY_WALL) && outsideDist(b.footprint, x, z) < BY_WALL)
    || t.areas.some((a) => GOAL.test(a.kind) && by(a.ring, [x, z], BY_GOAL) && outsideDist(a.ring, x, z) < BY_GOAL)
    || [...(t.barriers ?? []), ...(t.rails ?? [])].some((b) => by(b.pts, [x, z], BY_FENCE) && lineDist(b.pts, x, z) < BY_FENCE)
    || (t.props ?? []).some((o) => o.kind === 'bench' && Math.hypot(o.p[0] - x, o.p[1] - z) < BY_BENCH)
    || ways.some((o) => o !== r && drives.has(o.kind) && by(o.pts, [x, z], BY_WALL + o.width / 2) && lineDist(o.pts, x, z) < BY_WALL + o.width / 2);
  /** Where it goes on to from its end `p`, `from` the point before it; 'nowhere' when it ends in nothing. */
  const onward = (r: R, p: XZ, from: XZ): XZ | 'nowhere' | null => {
    // cut at the tile's edge it goes on in the next one
    if (p[0] < minX + 0.5 || p[0] > maxX - 0.5 || p[1] < minZ + 0.5 || p[1] > maxZ - 0.5) return null;
    const near = ways.filter((o) => o !== r && by(o.pts, p, MOST)), houses = t.buildings.filter((b) => by(b.footprint, p, MOST));
    if (near.some((o) => lineDist(o.pts, p[0], p[1]) < o.width / 2 + THERE) || houses.some((b) => outsideDist(b.footprint, p[0], p[1]) < THERE)) return null;
    if (t.areas.some((a) => GOAL.test(a.kind) && by(a.ring, p, 0) && inRing(a.ring, p[0], p[1]) && !a.holes?.some((h) => inRing(h, p[0], p[1])))) return null;
    const l = Math.hypot(p[0] - from[0], p[1] - from[1]) || 1, ahead = Math.atan2(p[1] - from[1], p[0] - from[0]);
    const turns = [0, 15, -15, 30, -30];
    // and straight to the nearest of what lies beside it
    for (const o of near) for (let i = 1; i < o.pts.length; i++) {
      const { q } = nearestOnSeg(p[0], p[1], o.pts[i - 1]!, o.pts[i]!), a = ((Math.atan2(q[1] - p[1], q[0] - p[0]) - ahead) * 180) / Math.PI;
      turns.push(((a + 540) % 360) - 180);
    }
    let best: XZ | null = null, least = Infinity;
    for (const turn of turns) {
      if (Math.abs(turn) > TURN || l < 0.01) continue;
      const a = ahead + (turn * Math.PI) / 180, s: XZ = [p[0] + Math.cos(a) * 0.05, p[1] + Math.sin(a) * 0.05], far: XZ = [p[0] + Math.cos(a) * MOST, p[1] + Math.sin(a) * MOST];
      let hit: XZ | null = null, d = Infinity, shut = false;
      const meet = (pts: readonly XZ[], ring: boolean, stops: boolean) => {
        for (let i = ring ? 0 : 1; i < pts.length; i++) {
          const m = segMeet(s, far, pts[(i || pts.length) - 1]!, pts[i]!), e = m ? Math.hypot(m[0] - p[0], m[1] - p[1]) : Infinity;
          if (m && e < d) { d = e; hit = m; shut = stops; }
        }
      };
      for (const o of near) meet(o.pts, false, !!(o.h || o.bridge || o.tunnel));
      for (const b of houses) meet(b.footprint, true, b.area < 45 || SHED.test(b.kind));
      for (const b of t.barriers ?? []) if (by(b.pts, p, MOST)) meet(b.pts, false, true);
      for (const b of t.rails ?? []) if (by(b.pts, p, MOST)) meet(b.pts, false, true);
      for (const q of t.areas) if (q.kind === 'water' && by(q.ring, p, MOST)) meet(q.ring, true, true);
      const cost = d * (1 + Math.abs(turn) / 45);
      if (hit && !shut && cost < least) { least = cost; best = hit; }
    }
    return best ? [cm(best[0]), cm(best[1])] : comes(r, p) ? null : 'nowhere';
  };
  /** A flight of steps by itself on a lawn: no way at either end, no house, wall or ground it leads to. Nobody would see what it is for. */
  const alone = (r: R) => r.kind === 'steps' && !r.h && !r.bridge && !r.tunnel && r.pts.length > 1 && [r.pts[0]!, r.pts[r.pts.length - 1]!].every((p) => !comes(r, p) && !ways.some((o) => o !== r && by(o.pts, p, BY_WALL + o.width / 2) && lineDist(o.pts, p[0], p[1]) < BY_WALL + o.width / 2));
  return t.roads.filter((r) => !alone(r)).map((r) => {
    if (drives.has(r.kind) || r.kind === 'steps' || r.kind === 'track' || r.h || r.bridge || r.tunnel || r.pts.length < 2) return r;
    const n = r.pts.length, a = onward(r, r.pts[0]!, r.pts[1]!), b = onward(r, r.pts[n - 1]!, r.pts[n - 2]!);
    if (!a && !b) return r;
    const worn: Worn = [a === 'nowhere', b === 'nowhere'];
    return { ...r, pts: [...(a && a !== 'nowhere' ? [a] : []), ...r.pts, ...(b && b !== 'nowhere' ? [b] : [])], ...(worn[0] || worn[1] ? { worn } : {}) };
  });
}
