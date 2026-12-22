// The map's footpaths led on to where they were going. OpenStreetMap often ends one on the lawn a few metres before the
// house, the street or the path it leads to: on a map one doesn't see it, in the town one does. Straight on, or a little to
// the side, it goes on to the nearest of those, unless something stands in the way. Whoever draws a tile's roads does it by
// this (the client as a tile loads, the audit); the tile's own data, and the road graph, have the map's. Pure.
import { inRing } from './ring.ts';
import { segMeet } from './segMeet.ts';
import { lineDist, nearestOnSeg, outsideDist } from './segment.ts';
import type { XZ } from './street.ts';

type Path = { kind: string; width: number; pts: XZ[]; h?: number[]; bridge?: boolean; tunnel?: boolean };
type House = { kind: string; area: number; footprint: XZ[] };
export type PathTile<R extends Path = Path> = {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: R[]; buildings: House[]; areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[]; barriers?: { pts: XZ[] }[]; rails?: { pts: XZ[] }[];
};

/** So far on at most (m); this near something it has come to it already; so far to the side (degrees). */
const MOST = 14, THERE = 0.6, TURN = 60;
/** Nobody has a path to these. */
const SHED = /garage|carport|shed|roof|hut|greenhouse|silo|tank|barn|farm_auxiliary|transformer|service/;
/** A path that ends on one of these has come to it. */
const GOAL = /^(parking|bus_station|paved|platform|pitch|water|sand)$/;
const cm = (v: number) => Math.round(v * 100) / 100;

/** A tile's roads, its footpaths led on. The ones nothing is missing of are the very same. `drives`: the kinds cars drive on. */
export function pathsOn<R extends Path>(t: PathTile<R>, drives: ReadonlySet<string>): R[] {
  const ways = t.roads.filter((r) => r.pts.length > 1), { minX, maxX, minZ, maxZ } = t.bounds;
  const by = (pts: readonly XZ[], [x, z]: XZ, r: number) => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [a, b] of pts) { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, a); z1 = Math.max(z1, b); }
    return x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
  };
  /** Where it goes on to from its end `p`, `from` the point before it. */
  const onward = (r: R, p: XZ, from: XZ): XZ | null => {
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
    return best && [cm(best[0]), cm(best[1])];
  };
  return t.roads.map((r) => {
    if (drives.has(r.kind) || r.kind === 'steps' || r.kind === 'track' || r.h || r.bridge || r.tunnel || r.pts.length < 2) return r;
    const n = r.pts.length, a = onward(r, r.pts[0]!, r.pts[1]!), b = onward(r, r.pts[n - 1]!, r.pts[n - 2]!);
    return a || b ? { ...r, pts: [...(a ? [a] : []), ...r.pts, ...(b ? [b] : [])] } : r;
  });
}
