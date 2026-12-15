// What is painted on the town's streets, worked out from the whole town's roads at once (a tile
// alone can't tell which street gives way): where cars give way or stop, the bays of car parks and
// street-side parking, cycle lanes and divided paths, bus stops, and where the kerb is lowered.
// Pure (no I/O): build-streets.ts reads the data and writes town/tiles/<id>/streets.gen.json.
import type { OsmArea, OsmPoint, OsmWay, XZ } from './osm.ts';
import { pointInRing, signedArea } from './osm.ts';
import type { BusTimetable } from '@elmhood/protocol';
import type { RoadEdge, RoadGraph } from './roads.ts';

/** A painted line across a lane where cars give way or stop: p = its middle, a = the heading of the
 *  cars coming up to it (yaw, atan2(dx, dz)), w = how wide the lane is. */
export type Hold = { k: 'yield' | 'stop'; id: string; p: XZ; a: number; w: number };
/** A symbol or word on the road, read by whoever comes along heading a. */
export type Sym = { k: 'bike' | 'walk' | 'bus'; p: XZ; a: number };
/** A painted line; dash / gap in metres (0: solid). */
export type Line = { k: 'line'; pts: XZ[]; w: number; dash: number; gap: number };
/** A row of parking bays: at = [x, z, yaw of a car standing in it], each `w` wide and `l` long. */
export type Bays = { id: string; kind: 'perpendicular' | 'diagonal' | 'parallel'; w: number; l: number; unpainted?: boolean; private?: boolean;
  /** what brings the cars here (how full it is at which hour); in which bays none can stand (indices) */
  use?: Use; no?: number[];
  at: [number, number, number][] };
export type Use = 'home' | 'shop' | 'work' | 'station' | 'mixed';

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0; // + 0: no -0
export const yawOf = (dx: number, dz: number) => r3(Math.atan2(dx, dz));

/** Road classes that carry traffic, as packages/traffic's graph.ts ranks them. */
export const RANK: Record<string, number> = { motorway: 7, trunk: 6, primary: 5, primary_link: 4, secondary: 4, secondary_link: 3,
  tertiary: 3, tertiary_link: 2, unclassified: 2, residential: 1, road: 1, living_street: 0 };
/** Streets of this class and up have priority over smaller ones that meet them. */
const MAIN = 3;

export function project(p: XZ, a: XZ, b: XZ) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
  const q: XZ = [a[0] + u * dx, a[1] + u * dz];
  return { q, u, d: Math.hypot(p[0] - q[0], p[1] - q[1]), tx: dx / Math.sqrt(l2), tz: dz / Math.sqrt(l2) };
}
export function lineDist(p: XZ, pts: XZ[]): number {
  let d = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, project(p, pts[i], pts[i + 1]).d);
  return d;
}
/** The point `s` metres along a line and the direction there. */
export function along(pts: XZ[], s: number): { p: XZ; tx: number; tz: number } {
  let i = 0;
  for (; i + 2 < pts.length; i++) {
    const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (s <= L) break;
    s -= L;
  }
  const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
  return { p: [a[0] + tx * s, a[1] + tz * s], tx, tz };
}
export function lengthOf(pts: XZ[]): number {
  let L = 0;
  for (let i = 0; i + 1 < pts.length; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return L;
}

// ---------------------------------------------------------------- giving way

/** One arm of a junction: an edge seen from the junction outwards. */
type Arm = { e: RoadEdge; pts: XZ[]; rank: number; inward: boolean };

/** Where cars give way and stop: at OSM's give-way and stop nodes, at roundabouts, and where a
 *  smaller street meets one of the main ones. */
export function holds(g: RoadGraph, points: OsmPoint[], ways: OsmWay[]): Hold[] {
  const out: Hold[] = [];
  const arms = new Map<string, Arm[]>();
  for (const e of g.edges) {
    if (!(e.kind in RANK) || !e.drivable || e.pts.length < 2) continue;
    for (const end of ['from', 'to'] as const) {
      const n = e[end], arm: Arm = { e, pts: end === 'from' ? e.pts : e.pts.slice().reverse(), rank: RANK[e.kind], inward: end === 'to' || !e.oneway };
      const l = arms.get(n); if (l) l.push(arm); else arms.set(n, [arm]);
    }
  }
  const traffic = g.edges.filter((e) => e.kind in RANK && e.drivable && !e.tunnel);
  /** Clear of the carriageways of the streets with priority? */
  const clear = (p: XZ, over: RoadEdge[]) => over.every((e) => lineDist(p, e.pts) > e.width / 2 + 0.7);
  const hold = (k: Hold['k'], id: string, e: RoadEdge, c: XZ, tx: number, tz: number): Hold => {
    // the cars' own half of the road: right of (tx, tz)
    const off = e.oneway ? 0 : e.width / 4, w = (e.oneway ? e.width : e.width / 2) - 0.5;
    return { k, id, p: [r2(c[0] - tz * off), r2(c[1] + tx * off)], a: yawOf(tx, tz), w: r2(w) };
  };

  // OSM's: on the way, with the direction of the traffic it stops
  const isWay = new Map<number, { w: OsmWay; i: number }>();
  for (const w of ways) if (w.tags.highway in RANK && !(w.tags.area === 'yes')) w.nodes.forEach((n, i) => { if (!isWay.has(n)) isWay.set(n, { w, i }); });
  for (const p of points) {
    const k = p.tags.highway === 'give_way' ? 'yield' : p.tags.highway === 'stop' ? 'stop' : null;
    if (!k) continue;
    const at = isWay.get(Number(p.id.slice(1)));
    if (!at || at.w.nodes.length !== at.w.pts.length) continue;
    const e = traffic.find((x) => x.way === at.w.id);
    if (!e) continue;
    const s = p.tags.direction === 'backward' ? -1 : 1;
    const pts = at.w.pts, j = at.i + s >= 0 && at.i + s < pts.length ? at.i + s : at.i - s;
    const sign = j === at.i + s ? 1 : -1;
    let tx = (pts[j][0] - p.p[0]) * sign, tz = (pts[j][1] - p.p[1]) * sign;
    const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    // a node drawn inside the street it gives way to: back to that street's edge
    const over = traffic.filter((x) => x.way !== e.way && (x.roundabout || RANK[x.kind] > RANK[e.kind] || RANK[x.kind] >= MAIN) && lineDist(p.p, x.pts) < 14
      && crossing(x.pts, p.p, tx, tz));
    let c = p.p;
    for (let d = 0.5; d < 9 && !clear(c, over); d += 0.5) c = [p.p[0] - tx * d, p.p[1] - tz * d];
    out.push(hold(k, p.id, e, c, tx, tz));
  }

  // the ones OSM misses: a smaller street into a main one, and every way into a roundabout
  const mapped = out.length;
  for (const n of g.nodes) {
    const list = arms.get(n.id);
    if (!list || list.length < 3) continue;
    const round = list.filter((a) => a.e.roundabout);
    const top = Math.max(...list.map((a) => a.rank));
    const main = round.length >= 2 ? round : list.filter((a) => a.rank === top);
    if (main.length < 2 || (!round.length && top < MAIN)) continue;
    for (const a of list) {
      if (main.includes(a) || !a.inward) continue;
      const total = lengthOf(a.pts), over = main.map((m) => m.e);
      let s = 0, at = along(a.pts, 0);
      while (s < Math.min(total - 0.5, 14) && !clear(at.p, over)) at = along(a.pts, (s += 0.25));
      if (!clear(at.p, over)) continue;
      const tx = -at.tx, tz = -at.tz;
      // OSM has it already, or it has a sign of its own further back
      if (out.slice(0, mapped).some((h) => Math.hypot(h.p[0] - n.x, h.p[1] - n.z) < 28 && Math.sin(h.a) * tx + Math.cos(h.a) * tz > 0.7)) continue;
      out.push(hold('yield', `${n.id}-${a.e.id}`, a.e, at.p, tx, tz));
    }
  }
  return out.filter((h) => !NO_HOLD.has(h.id));
}

/** Street View, Hallandsvägen by the cycle tunnel (June 2026), and the aerial view: the lane to the right
 *  from Bäckgatan runs on as a lane of its own, nobody gives way. */
const NO_HOLD = new Set(['n476982781-w70186272:0']);

/** Does the ray from p along (tx, tz), up to 16 m ahead, meet the line? */
function crossing(pts: XZ[], p: XZ, tx: number, tz: number): boolean {
  for (let d = -2; d < 16; d += 0.5) if (lineDist([p[0] + tx * d, p[1] + tz * d], pts) < 0.6) return true;
  return false;
}

// ---------------------------------------------------------------- parking bays

export const BAY_W = 2.5, BAY_L = 5, PARALLEL_L = 6, PARALLEL_W = 2;
const AISLE = 2.9; // half the drivable strip between two rows

export type Box = { c: XZ; ux: number; uz: number; hu: number; hv: number };
export const corners = (b: Box, inset: number): XZ[] => ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([i, j]) => {
  const u = (b.hu - inset) * i, v = (b.hv - inset) * j;
  return [b.c[0] + b.ux * u - b.uz * v, b.c[1] + b.uz * u + b.ux * v];
});
/** Whether a line (a fence, a railing) runs through the box, `inset` metres in from its sides. */
export function crosses(b: Box, pts: XZ[], inset = 0): boolean {
  const hu = b.hu - inset, hv = b.hv - inset;
  const loc = (p: XZ): XZ => { const dx = p[0] - b.c[0], dz = p[1] - b.c[1]; return [dx * b.ux + dz * b.uz, -dx * b.uz + dz * b.ux]; };
  for (let i = 1; i < pts.length; i++) {
    const [ax, av] = loc(pts[i - 1]), [bx, bv] = loc(pts[i]);
    // Liang-Barsky: clip the segment to the box
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dv = bv - av;
    const clip = (p: number, q: number) => {
      if (p === 0) return q >= 0;
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    };
    if (clip(-dx, ax + hu) && clip(dx, hu - ax) && clip(-dv, av + hv) && clip(dv, hv - av) && t0 <= t1) return true;
  }
  return false;
}

export function overlaps(a: Box, b: Box, slack = 0.1): boolean {
  const dx = b.c[0] - a.c[0], dz = b.c[1] - a.c[1];
  for (const [p, q] of [[a, b], [b, a]]) {
    for (const [ux, uz, h] of [[p.ux, p.uz, p.hu], [-p.uz, p.ux, p.hv]]) {
      const r = h + q.hu * Math.abs(q.ux * ux + q.uz * uz) + q.hv * Math.abs(-q.uz * ux + q.ux * uz);
      if (Math.abs(dx * ux + dz * uz) > r - slack) return false;
    }
  }
  return true;
}

/** The smallest rectangle round a ring: its long axis, and its extent along and across it. */
export function boxOf(ring: XZ[]): { ux: number; uz: number; u0: number; u1: number; v0: number; v1: number } {
  let best: ReturnType<typeof boxOf> | null = null, area = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const e = extent(ring, ux, uz), A = (e.u1 - e.u0) * (e.v1 - e.v0);
    if (A < area - 1e-6) { area = A; best = { ux, uz, ...e }; }
  }
  if (!best) return { ux: 1, uz: 0, u0: 0, u1: 0, v0: 0, v1: 0 };
  return best.u1 - best.u0 >= best.v1 - best.v0 ? best : turned(best);
}
const turned = (b: ReturnType<typeof boxOf>) => ({ ux: -b.uz, uz: b.ux, u0: b.v0, u1: b.v1, v0: -b.u1, v1: -b.u0 });
function extent(ring: XZ[], ux: number, uz: number) {
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of ring) {
    const u = x * ux + z * uz, v = -x * uz + z * ux;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  return { u0, u1, v0, v1 };
}
/** Where the line u = const crosses a ring: the first and last v. */
function slice(ring: XZ[], ux: number, uz: number, u: number): [number, number] | null {
  const vs: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    const ua = a[0] * ux + a[1] * uz, ub = b[0] * ux + b[1] * uz;
    if ((ua > u) === (ub > u)) continue;
    const t = (u - ua) / (ub - ua), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    vs.push(-x * uz + z * ux);
  }
  return vs.length < 2 ? null : [Math.min(...vs), Math.max(...vs)];
}

export type ParkingInput = {
  areas: OsmArea[]; roads: RoadEdge[]; buildings: XZ[][];
  /** parking aisles that may lie in no mapped car park: they get rows of their own (way ids) */
  aisles?: Set<string>;
  /** areas in which no bay may be (lawns, water) */
  soft?: XZ[][];
  /** strips no bay may touch */
  free?: { pts: XZ[]; r: number }[];
  /** fences, railings and walls no bay may stand across */
  barriers?: XZ[][];
};

const boxExtent = (pts: XZ[], pad: number) => [Math.min(...pts.map((p) => p[0])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[1])) + pad];
const hits = (pts: XZ[], [x0, x1, z0, z1]: number[]) => { const [a, b, c, d] = boxExtent(pts, 0); return b >= x0 && a <= x1 && d >= z0 && c <= z1; };

type Straight = { a: XZ; b: XZ; L: number };
/** An aisle's straight stretches: nodes it hardly bends at join them. */
function straights(e: RoadEdge): Straight[] {
  const out: Straight[] = [];
  let from = e.pts[0];
  for (let i = 1; i < e.pts.length; i++) {
    const p = e.pts[i], n = e.pts[i + 1];
    if (n) {
      const d1 = Math.atan2(p[1] - from[1], p[0] - from[0]), d2 = Math.atan2(n[1] - p[1], n[0] - p[0]);
      if (Math.abs(Math.atan2(Math.sin(d2 - d1), Math.cos(d2 - d1))) < 0.06) continue;
    }
    out.push({ a: from, b: p, L: Math.hypot(p[0] - from[0], p[1] - from[1]) });
    from = p;
  }
  return out;
}

/** Bays on both sides of an aisle's straight stretches, longest first; `paved` gets the ground of each run of them, from the aisle's middle out. */
function rowsAlong(segs: Straight[], free: (b: Box, inset: number) => boolean, add: (b: Box, yaw: number) => void, paved?: (ring: XZ[]) => void) {
  for (const s of segs.slice().sort((p, q) => q.L - p.L || p.a[0] - q.a[0] || p.a[1] - q.a[1])) {
    const n = Math.floor(s.L / BAY_W);
    if (n < 2) continue;
    const tx = (s.b[0] - s.a[0]) / s.L, tz = (s.b[1] - s.a[1]) / s.L, lead = (s.L - n * BAY_W) / 2;
    const on = (u: number, v: number): XZ => [r2(s.a[0] + tx * u - tz * v), r2(s.a[1] + tz * u + tx * v)];
    for (const side of [1, -1]) {
      let run = -1, far = 0;
      const flush = (k: number) => {
        if (run >= 0) paved?.([on(lead + run * BAY_W - 0.8, 0), on(lead + k * BAY_W + 0.8, 0), on(lead + k * BAY_W + 0.8, far), on(lead + run * BAY_W - 0.8, far)]);
        run = -1; far = 0;
      };
      for (let k = 0; k < n; k++) {
        let ok = false;
        for (const gap of [0, 0.6, 1.2]) {
          const off = (AISLE + gap + BAY_L / 2) * side, u = lead + (k + 0.5) * BAY_W;
          const b: Box = { c: [s.a[0] + tx * u - tz * off, s.a[1] + tz * u + tx * off], ux: -tz, uz: tx, hu: BAY_L / 2, hv: BAY_W / 2 };
          if (!free(b, 0.3)) continue;
          add(b, Math.atan2(-tz * side, tx * side));
          far = side * Math.max(Math.abs(far), Math.abs(off) + BAY_L / 2 + 1); // meets the row behind it
          ok = true;
          break;
        }
        if (ok && run < 0) run = k; else if (!ok) flush(k);
      }
      flush(n);
    }
  }
}

/** Bays at the kerb of streets OSM says cars park along, where they leave the traffic room (`clear`). */
export function kerbside(g: RoadGraph, crossings: XZ[], clear: (b: Box) => boolean): Bays[] {
  const out: Bays[] = [];
  for (const e of g.edges) {
    if (!e.parking || !(e.kind in RANK) || e.tunnel || e.bridge) continue;
    const L = lengthOf(e.pts), others = g.edges.filter((o) => o !== e && o.drivable && o.way !== e.way && o.name !== e.name && hits(o.pts, boxExtent(e.pts, 15)));
    for (const [side, s] of [['right', 1], ['left', -1]] as const) {
      if (e.parking !== 'both' && e.parking !== side) continue;
      const r: Bays = { id: `kerb:${e.id}:${side}`, kind: 'parallel', w: PARALLEL_W, l: PARALLEL_L, unpainted: true, use: 'mixed', at: [] };
      for (let d = 9; d < L - 9; d += PARALLEL_L) {
        const q = along(e.pts, d), off = (e.width / 2 - 1.1) * s;
        const b: Box = { c: [q.p[0] - q.tz * off, q.p[1] + q.tx * off], ux: q.tx, uz: q.tz, hu: PARALLEL_L / 2, hv: PARALLEL_W / 2 };
        // 10 m from crossings and junctions, as the law says; not across a driveway
        if (crossings.some((c) => Math.hypot(c[0] - b.c[0], c[1] - b.c[1]) < 11)) continue;
        if (others.some((o) => lineDist(b.c, o.pts) < o.width / 2 + (o.kind === 'service' ? 4.5 : 10))) continue;
        if (!clear(b)) continue;
        const f = e.oneway ? 1 : s;
        r.at.push([r2(b.c[0]), r2(b.c[1]), r3(Math.atan2(q.tx * f, q.tz * f))]);
      }
      if (r.at.length) out.push(r);
    }
  }
  return out;
}

/** In front of garages: one car before the door, where there is room and nobody walks. */
export function garageFronts(buildings: { id: string; kind: string; obb: { cx: number; cz: number; angle: number; len: number; wid: number } }[], g: RoadGraph, clear: (b: Box) => boolean): Bays[] {
  const out: Bays[] = [];
  const roads = g.edges.filter((e) => e.drivable && !e.tunnel && e.kind !== 'track');
  const walks = g.edges.filter((e) => !e.drivable && !e.tunnel && e.kind !== 'track');
  const walked = (b: Box) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => {
    const p: XZ = [b.c[0] + b.ux * b.hu * i - b.uz * b.hv * j, b.c[1] + b.uz * b.hu * i + b.ux * b.hv * j];
    return walks.some((w) => lineDist(p, w.pts) < w.width / 2);
  }));
  for (const h of buildings) {
    if (h.kind !== 'garage') continue;
    const { cx, cz, angle, len, wid } = h.obb;
    let best: { d: number; b: Box } | null = null;
    for (const [a, half] of [[angle, len / 2], [angle + Math.PI, len / 2], [angle + Math.PI / 2, wid / 2], [angle - Math.PI / 2, wid / 2]]) {
      const dx = Math.cos(a), dz = Math.sin(a), b: Box = { c: [cx + dx * (half + 3.2), cz + dz * (half + 3.2)], ux: dx, uz: dz, hu: 2.5, hv: 1.2 };
      const d = Math.min(...roads.map((e) => lineDist([cx + dx * (half + 6), cz + dz * (half + 6)], e.pts)));
      if (d < 14 && (!best || d < best.d - 0.01)) best = { d, b };
    }
    if (!best || walked(best.b) || !clear(best.b)) continue;
    out.push({ id: `garage:${h.id}`, kind: 'perpendicular', w: 2.4, l: 5, unpainted: true, private: true, use: 'home', at: [[r2(best.b.c[0]), r2(best.b.c[1]), r3(Math.atan2(-best.b.ux, -best.b.uz))]] });
  }
  return out;
}

/**
 * Which bays a car can reach from the roads by a lot (where it backs out of each: 1.3 m beyond one end
 * of it), driving inside the lot, over a verge of up to `verge` m from a road (a drive the map lacks), and round fences, houses and
 * the other bays, as wide as a car (a grid of 0.5 m). Null when no road comes that near the lot, or a
 * car from it gets no way into the lot at all (its way in isn't mapped: nothing to tell); `judged`: the
 * empty lot was found to have a way in, so bays that shut it are bays nobody gets to.
 */
export function reachable(ring: XZ[], boxes: Box[], roads: { pts: XZ[]; width: number }[], fences: XZ[][], houses: XZ[][], judged = false, verge = 2.5): boolean[] | null {
  const h = 0.5, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const m = verge + 2, x0 = Math.min(...xs) - m, z0 = Math.min(...zs) - m, W = Math.ceil((Math.max(...xs) + m - x0) / h), H = Math.ceil((Math.max(...zs) + m - z0) / h);
  const grid = new Uint8Array(W * H);           // 0 blocked, 1 free, 2 road
  const inBox = (b: Box, p: XZ) => { const dx = p[0] - b.c[0], dz = p[1] - b.c[1]; return Math.abs(dx * b.ux + dz * b.uz) < b.hu + 0.1 && Math.abs(-dx * b.uz + dz * b.ux) < b.hv + 0.05; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p: XZ = [x0 + (i + 0.5) * h, z0 + (j + 0.5) * h];
    const inLot = pointInRing(p, ring), onRoad = roads.some((r) => lineDist(p, r.pts) < r.width / 2 + verge);
    if (!inLot && !onRoad) continue;
    if (fences.some((f) => lineDist(p, f) < 0.4) || houses.some((b) => pointInRing(p, b)) || boxes.some((b) => inBox(b, p))) continue;
    grid[j * W + i] = inLot ? 1 : 2;
  }
  // a car is some 2 m wide: a cell it can stand on has free cells 1 m round it
  const pass = new Uint8Array(W * H);
  for (let j = 2; j < H - 2; j++) for (let i = 2; i < W - 2; i++) {
    let ok = grid[j * W + i] > 0;
    for (let dj = -2; dj <= 2 && ok; dj++) for (let di = -2; di <= 2 && ok; di++) if (!grid[(j + dj) * W + i + di]) ok = false;
    if (ok) pass[j * W + i] = grid[j * W + i];
  }
  const seen = new Uint8Array(W * H), q: number[] = [];
  for (let k = 0; k < W * H; k++) if (pass[k] === 2) { seen[k] = 1; q.push(k); }
  if (!q.length) return null;
  while (q.length) {
    const k = q.pop()!, i = k % W, j = (k - i) / W;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, n = nj * W + ni;
      if (ni < 0 || ni >= W || nj < 0 || nj >= H || seen[n] || !pass[n]) continue;
      seen[n] = 1; q.push(n);
    }
  }
  // the way in isn't where a road runs by (a drive the map hasn't): nothing to tell
  let inside = 0;
  for (let k = 0; k < W * H; k++) if (seen[k] && pass[k] === 1) inside++;
  if (inside < 40 && !judged) return null;
  return boxes.map((b) => [-1, 1].some((sd) => {
    const d = (b.hu + 1.3) * sd, p: XZ = [b.c[0] + b.ux * d, b.c[1] + b.uz * d];
    const i = Math.floor((p[0] - x0) / h), j = Math.floor((p[1] - z0) / h);
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const ni = i + di, nj = j + dj; if (ni >= 0 && ni < W && nj >= 0 && nj < H && seen[nj * W + ni]) return true; }
    return false;
  }));
}

/** The narrowest aisle a lot's rows are laid out with (m), and the widest when its rows are drawn in from its sides. */
export const LOT_AISLE = 5.5, LOT_AISLE_MOST = 7;

/**
 * Rows across a lot `W` metres deep that has no aisle mapped: as many as fit with each row's cars
 * backing out into an aisle (LOT_AISLE wide at least): a row, an aisle, two rows back to back, an aisle,
 * ... The rows at the sides stand against them and room to spare widens the aisles, or (`inward`) the
 * aisles widen to LOT_AISLE_MOST at most and the rest is left at both sides alike. Each row as
 * [the middle of its bays from the near side, -1: its aisle on the far side, 1: on the near side].
 */
export function rowPlan(W: number, L = BAY_L, inward = false): [number, number][] {
  if (W < L) return [];
  let best = { n: 1, a: 0 };
  for (let a = 1; a * LOT_AISLE + L <= W; a++) {
    const n = Math.min(2 * a, Math.floor((W - a * LOT_AISLE) / L + 1e-9));
    if (n > best.n) best = { n, a };
  }
  const { n, a } = best;
  if (a === 0) return [[L / 2, -1]];
  // a row, then an aisle, then two rows back to back ... ; a row short at the far end
  const groups = [1, ...Array<number>(a - 1).fill(2), 1];
  for (let k = groups.length - 1, over = 2 * a - n; over > 0; k = k > 0 ? k - 1 : groups.length - 1) if (groups[k] > 0) { groups[k]--; over--; }
  const aisle = inward ? Math.min(LOT_AISLE_MOST, (W - n * L) / a) : (W - n * L) / a, lead = (W - n * L - a * aisle) / 2;
  const out: [number, number][] = [];
  let v = lead;
  groups.forEach((g, i) => {
    for (let k = 0; k < g; k++) {
      // the first of a pair backs into the aisle before it, the second (or a lone row before an aisle) into the one after
      const side = i === 0 ? -1 : i === groups.length - 1 ? 1 : g === 2 ? (k === 0 ? 1 : -1) : 1;
      out.push([v + L / 2, side]);
      v += L;
    }
    if (i < a) v += aisle;
  });
  return out;
}

/** The bays of every mapped car park and parking strip, and the asphalt between a strip and its street
 *  (OSM draws the strip some way off the carriageway's edge). */
export function bays({ areas, roads, buildings, aisles, soft = [], free: strips = [], barriers = [] }: ParkingInput): { rows: Bays[]; aprons: { id: string; ring: XZ[] }[] } {
  const aprons: { id: string; ring: XZ[] }[] = [];
  const out: Bays[] = [];
  const taken: Box[] = [];
  const kept = (b: Box) => strips.some((k) => [b.c, ...corners(b, 0)].some((p) => lineDist(p, k.pts) < k.r));
  const drive = roads.filter((e) => e.drivable && !e.tunnel && e.kind !== 'track');
  const walks = roads.filter((e) => !e.drivable && !e.tunnel && /footway|path|steps|cycleway|pedestrian/.test(e.kind));
  for (const a of areas) {
    const ring = a.outer, t = a.tags;
    if (ring.length < 3 || t.parking === 'underground' || t.parking === 'multi-storey' || t.building) continue;
    if (Math.abs(signedArea(ring)) < 9) continue;
    const box = boxOf(ring);
    const pad = 12, inBox = (p: XZ) => p[0] >= ext[0] - pad && p[0] <= ext[1] + pad && p[1] >= ext[2] - pad && p[1] <= ext[3] + pad;
    const ext = [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[1]))];
    const near = drive.filter((e) => e.pts.some((p, i) => inBox(p) || (i > 0 && inBox([(p[0] + e.pts[i - 1][0]) / 2, (p[1] + e.pts[i - 1][1]) / 2]))));
    const nearHouses = buildings.filter((b) => b.some(inBox));
    const nearFences = barriers.filter((f) => f.some(inBox));
    const inside = (p: XZ) => pointInRing(p, ring) && !a.holes.some((h) => pointInRing(p, h));
    const free = (b: Box, inset: number) => {
      const cs = corners(b, inset);
      if (!cs.every(inside) || kept(b)) return false;
      const probes = [...cs, b.c, ...cs.map((p, i): XZ => [(p[0] + cs[(i + 1) % 4][0]) / 2, (p[1] + cs[(i + 1) % 4][1]) / 2])];
      for (const e of near) {
        const w = e.kind === 'service' ? Math.max(e.width / 2, 2.2) : e.width / 2;
        if (probes.some((p) => lineDist(p, e.pts) < w - 0.15)) return false;
      }
      if (nearHouses.some((h) => probes.some((p) => pointInRing(p, h)))) return false;
      if (nearFences.some((f) => crosses(b, f, 0.25))) return false;
      return !taken.some((o) => Math.hypot(o.c[0] - b.c[0], o.c[1] - b.c[1]) < 8 && overlaps(o, b));
    };
    const row = (kind: Bays['kind'], w: number, l: number): Bays => ({ id: a.id, kind, w: r2(w), l: r2(l), at: [],
      ...(/gravel|grass|ground|dirt|unpaved/.test(t.surface ?? '') ? { unpainted: true } : {}), ...(t.access === 'private' ? { private: true } : {}) });
    const add = (r: Bays, b: Box, yaw: number) => { taken.push(b); r.at.push([r2(b.c[0]), r2(b.c[1]), r3(yaw)]); };

    const strip = t.parking === 'street_side' || t.parking === 'lane' || box.v1 - box.v0 < 7.5;
    if (strip) {
      // along the road it lies by, or else along its long side
      let { ux, uz } = box;
      const c: XZ = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
      let road: (ReturnType<typeof project> & { e: RoadEdge }) | null = null;
      for (const [ei, e] of near.entries()) for (let i = 0; i + 1 < e.pts.length; i++) {
        const pr = project(c, e.pts[i], e.pts[i + 1]);
        if (pr.d < 16 && (!road || pr.d < road.d)) road = { ...pr, e: near[ei] };
      }
      const square = (box.u1 - box.u0) / Math.max(0.1, box.v1 - box.v0) < 2;
      if (road && square && Math.abs(road.tx * ux + road.tz * uz) < 0.7) [ux, uz] = [-uz, ux];
      const e = extent(ring, ux, uz), depth = e.v1 - e.v0;
      const kind = t.orientation === 'parallel' || (t.orientation !== 'perpendicular' && t.orientation !== 'diagonal' && depth < 3.6) ? 'parallel'
        : t.orientation === 'diagonal' ? 'diagonal' : 'perpendicular';
      const pitch = kind === 'parallel' ? PARALLEL_L : kind === 'diagonal' ? 2.9 : BAY_W;
      const len = e.u1 - e.u0, n = kind === 'parallel' ? Math.max(len > 4.4 ? 1 : 0, Math.floor((len + 0.6) / pitch)) : Math.floor((len + 0.3) / pitch);
      if (!n) continue;
      const step = Math.min(len / n, pitch * 1.25);
      // noses away from the road: which side of the strip it is on
      const rv = road ? -road.q[0] * uz + road.q[1] * ux : e.v0 - 1;
      const side = rv < (e.v0 + e.v1) / 2 ? 1 : -1; // +1: the road is on the low-v side
      const l = kind === 'parallel' ? Math.min(step, PARALLEL_L + 0.5) : Math.min(5.2, Math.max(3.8, depth)), w = kind === 'parallel' ? PARALLEL_W : step;
      const r = row(kind, w, l);
      for (let k = 0; k < n; k++) {
        const u = e.u0 + (k + 0.5) * step + (len - n * step) / 2;
        const cut = slice(ring, ux, uz, u);
        if (!cut) continue;
        const d = kind === 'parallel' ? w : l;
        if (cut[1] - cut[0] < d - 0.6) continue;
        const v = side > 0 ? cut[1] - d / 2 : cut[0] + d / 2;
        const p: XZ = [u * ux - v * uz, u * uz + v * ux];
        if (kind === 'parallel') {
          // facing the way the cars on that side go: the road on the car's left
          const f = side > 0 ? 1 : -1;
          const b: Box = { c: p, ux, uz, hu: l / 2, hv: w / 2 };
          if (free(b, 0.45)) add(r, b, Math.atan2(ux * f, uz * f));
        } else {
          let dx = -uz * side, dz = ux * side;
          if (kind === 'diagonal') { const ca = Math.cos(0.5), sa = Math.sin(0.5) * side; [dx, dz] = [dx * ca - dz * sa, dx * sa + dz * ca]; }
          const b: Box = { c: p, ux: -uz, uz: ux, hu: l / 2, hv: w / 2 };
          if (free(b, 0.45)) add(r, b, Math.atan2(dx, dz));
        }
      }
      if (r.at.length) out.push(r);
      if (road && r.at.length && Math.abs(road.tx * ux + road.tz * uz) > 0.9) {
        // from the strip's near side to the middle of its street
        const vn = (side > 0 ? e.v0 : e.v1) + 0.4 * side;
        const edge: XZ[] = [], mid: XZ[] = [];
        let gap = 0, off = 0;
        for (let k = 0; k <= 4; k++) {
          const u = e.u0 + 0.2 + ((len - 0.4) * k) / 4, p: XZ = [u * ux - vn * uz, u * uz + vn * ux];
          let q = project(p, road.e.pts[0], road.e.pts[1]);
          for (let i = 1; i + 1 < road.e.pts.length; i++) { const o = project(p, road.e.pts[i], road.e.pts[i + 1]); if (o.d < q.d) q = o; }
          // the strip runs on past the street's end: stop there
          if (Math.abs((q.q[0] - p[0]) * ux + (q.q[1] - p[1]) * uz) > 1.5) { off++; continue; }
          gap = Math.max(gap, q.d - road.e.width / 2);
          edge.push([r2(p[0]), r2(p[1])]); mid.unshift([r2(q.q[0]), r2(q.q[1])]);
        }
        const ring = [...edge, ...mid];
        if (off < 3 && gap > 0.2 && gap < 5 && !nearHouses.some((h) => ring.some((p) => pointInRing(p, h)))) aprons.push({ id: `apron:${a.id}`, ring });
      }
      continue;
    }

    // a lot: rows on both sides of its aisles
    const r = row('perpendicular', BAY_W, BAY_L);
    const segs = near.filter((e) => e.kind === 'service').flatMap(straights);
    rowsAlong(segs, free, (b, yaw) => add(r, b, yaw));
    if (!r.at.length) {
      const lotWalks = walks.filter((w) => w.pts.some((q, i) => inBox(q) || (i > 0 && inBox([(q[0] + w.pts[i - 1][0]) / 2, (q[1] + w.pts[i - 1][1]) / 2]))));
      const onWalk = (b: Box) => {
        const cs = corners(b, 0.1), probes = [b.c, ...cs, ...cs.map((q, i): XZ => [(q[0] + cs[(i + 1) % 4][0]) / 2, (q[1] + cs[(i + 1) % 4][1]) / 2])];
        return lotWalks.some((w) => crosses(b, w.pts, 0.1) || probes.some((q) => lineDist(q, w.pts) < Math.max(0.75, w.width / 2)));
      };
      // no aisle mapped: rows across all of its depth (rowPlan), along its long side or across it, or, where railings
      // run inside it, along them (they part its rows: across them no aisle would get through); the rows
      // against its sides or drawn in from them (where something stands by a side): whichever holds more
      // (and across it: aisles that run to a road on its long side)
      let axes: [number, number][] = [[box.ux, box.uz], [-box.uz, box.ux]];
      const rail = nearFences.filter((f) => f.some((p) => inside(p))).sort((a, b) => lengthOf(b) - lengthOf(a))[0];
      if (rail) {
        const [a, b] = [rail[0], rail[rail.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l > 1 && Math.abs(((b[0] - a[0]) * box.ux + (b[1] - a[1]) * box.uz) / l) < 0.9) axes = [[(b[0] - a[0]) / l, (b[1] - a[1]) / l]];
      }
      const plan = ([ux, uz]: [number, number], inward: boolean) => {
        const { u0, u1, v0, v1 } = extent(ring, ux, uz);
        const n = Math.floor((u1 - u0) / BAY_W), lead = (u1 - u0 - n * BAY_W) / 2;
        return rowPlan(v1 - v0, BAY_L, inward).flatMap(([dv, s]) => {
          const v = v0 + dv;
          return Array.from({ length: n }, (_, k) => {
            const u = u0 + lead + (k + 0.5) * BAY_W;
            return { b: { c: [u * ux - v * uz, u * uz + v * ux], ux: -uz, uz: ux, hu: BAY_L / 2, hv: BAY_W / 2 } as Box, yaw: Math.atan2(-uz * s, ux * s) };
          // (drawn in, a bay is held to its very corners: nearer a road or a house than the rows against the sides come;
          // and no bay of such a lot stands on a footway or a path across it)
          }).filter((x) => free(x.b, inward ? 0 : 0.4) && !onWalk(x.b));
        });
      };
      // where a way in is found, the layout a car gets to the most bays of wins (the rows against the long
      // sides, as before, are one of them: no lot gets fewer such bays than it had); else the most bays
      // (every road a segment of which passes within 8 m of the lot's box: a long one's corners may lie far off)
      const by = (pts: XZ[]) => pts.some((p, i) => i > 0 && crosses({ c: [(ext[0] + ext[1]) / 2, (ext[2] + ext[3]) / 2], ux: 1, uz: 0, hu: (ext[1] - ext[0]) / 2 + 8, hv: (ext[3] - ext[2]) / 2 + 8 }, [pts[i - 1], p]));
      const roadsBy = drive.filter((e) => by(e.pts)).map((e) => ({ pts: e.pts, width: e.width }));
      // its way in: from a road close by, or else over a short drive the map lacks
      const verge = [2.5, 8].find((v) => reachable(ring, [], roadsBy, nearFences, nearHouses, false, v) !== null);
      const judged = verge !== undefined;
      let best: { b: Box; yaw: number }[] = [], top = -1;
      for (const ax of axes) for (const inward of [false, true]) {
        const p = plan(ax, inward);
        const ok = judged ? reachable(ring, p.map((x) => x.b), roadsBy, nearFences, nearHouses, true, verge) : null;
        const score = ok ? ok.filter(Boolean).length + p.length / 1e4 : p.length;
        if (score > top) { top = score; best = p; }
      }
      for (const { b, yaw } of best) add(r, b, yaw);
    }
    if (r.at.length) out.push(r);
  }
  // aisles OSM has in no car park: rows along them, on asphalt of their own
  const lotRings = areas.map((a) => a.outer);
  for (const e of drive) {
    if (!aisles?.has(e.way)) continue;
    const ex = boxExtent(e.pts, 12);
    const houses = buildings.filter((b) => hits(b, ex)), land = soft.filter((b) => hits(b, ex)), lots = lotRings.filter((b) => hits(b, ex)), fences = barriers.filter((b) => hits(b, ex));
    const roadsNear = roads.filter((o) => hits(o.pts, ex));
    const free = (b: Box, inset: number) => {
      const cs = corners(b, inset), probes = [...cs, b.c, ...cs.map((p, i): XZ => [(p[0] + cs[(i + 1) % 4][0]) / 2, (p[1] + cs[(i + 1) % 4][1]) / 2])];
      if (kept(b) || taken.some((o) => Math.hypot(o.c[0] - b.c[0], o.c[1] - b.c[1]) < 8 && overlaps(o, b))) return false;
      for (const r of [...houses, ...land, ...lots]) if (probes.some((p) => pointInRing(p, r))) return false;
      if (fences.some((f) => crosses(b, f, 0.25))) return false;
      return roadsNear.every((o) => probes.every((p) => lineDist(p, o.pts) > (o.drivable ? Math.max(o.width / 2, 2.2) + (o.kind === 'service' ? 0 : 2.4) : 1)));
    };
    const r: Bays = { id: `aisle:${e.id}`, kind: 'perpendicular', w: BAY_W, l: BAY_L, at: [] };
    rowsAlong(straights(e), free, (b, yaw) => { taken.push(b); r.at.push([r2(b.c[0]), r2(b.c[1]), r3(yaw)]); }, (ring) => aprons.push({ id: `apron:${r.id}`, ring }));
    if (r.at.length) out.push(r);
  }
  return { rows: out, aprons };
}

// ---------------------------------------------------------------- cycling, buses, lowered kerbs

/** The line `d` metres right of a line (x east, z south). */
export function beside(pts: XZ[], d: number): XZ[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [r2(p[0] - ((b[1] - a[1]) / L) * d), r2(p[1] + ((b[0] - a[0]) / L) * d)];
  });
}

/** Cycle lanes (OSM cycleway:*=lane) and the line between the two halves of a divided foot and cycle path. */
export function cycling(ways: OsmWay[], g: RoadGraph): { lines: Line[]; syms: Sym[] } {
  const lines: Line[] = [], syms: Sym[] = [];
  const streets = g.edges.filter((e) => e.drivable && !e.tunnel);
  const tags = new Map(ways.map((w) => [w.id, w.tags]));
  for (const e of g.edges) {
    const t = tags.get(e.way);
    if (!t || e.tunnel || e.bridge) continue;
    const L = lengthOf(e.pts);
    if (e.drivable) {
      for (const [side, s] of [['right', 1], ['left', -1]] as const) {
        if ((t[`cycleway:${side}`] ?? t['cycleway:both'] ?? t.cycleway) !== 'lane' || e.width < 6) continue;
        lines.push({ k: 'line', pts: beside(e.pts, s * (e.width / 2 - 1.4)), w: 0.1, dash: 1, gap: 1 });
        for (let d = 12; d < L - 6; d += 60) {
          const q = along(e.pts, d), off = s * (e.width / 2 - 0.75);
          syms.push({ k: 'bike', p: [r2(q.p[0] - q.tz * off), r2(q.p[1] + q.tx * off)], a: yawOf(q.tx * s, q.tz * s) });
        }
      }
    } else if (t.segregated === 'yes' && (t.bicycle === 'designated' || t.highway === 'cycleway')) {
      // not across the streets it crosses
      const clearOf = (p: XZ, more: number) => streets.every((r) => lineDist(p, r.pts) > r.width / 2 + more);
      let run: XZ[] = [];
      const flush = () => { if (run.length > 1) lines.push({ k: 'line', pts: run, w: 0.08, dash: 0, gap: 0 }); run = []; };
      const n = Math.max(1, Math.ceil(L / 2));
      for (let i = 0; i <= n; i++) {
        const q = along(e.pts, (L * i) / n).p;
        if (clearOf(q, 0.4)) run.push([r2(q[0]), r2(q[1])]); else flush();
      }
      flush();
      for (let d = 5; d < L - 3; d += 70) for (const [k, off] of [['bike', -0.6], ['walk', 0.6]] as const) {
        const q = along(e.pts, d);
        if (clearOf(q.p, 3)) syms.push({ k, p: [r2(q.p[0] - q.tz * off), r2(q.p[1] + q.tx * off)], a: yawOf(q.tx, q.tz) });
      }
    }
  }
  return { lines, syms };
}

/** BUSS on the lane at every bus stop by a street. OSM maps the stops on the road's middle line, so
 *  which side they are on comes from the timetable (town/buses.json): the way the buses go there. */
export function busStops(tt: Pick<BusTimetable, 'stops' | 'shapes' | 'trips'>, g: RoadGraph): Sym[] {
  const out: Sym[] = [], done = new Set<string>();
  const roads = g.edges.filter((e) => e.kind in RANK && e.drivable && !e.tunnel && !e.bridge && !e.roundabout);
  for (const t of tt.trips) for (let i = 0; i < t.c.length; i += 4) {
    const stop = tt.stops[t.c[i]];
    // the terminal's bays are no streets
    if (!stop || done.has(stop.id) || /station/i.test(stop.name)) continue;
    const flat = tt.shapes[t.sh].pts, pts = Array.from({ length: flat.length / 2 }, (_, k): XZ => [flat[2 * k], flat[2 * k + 1]]);
    const b = along(pts, t.c[i + 3]);
    let best: { e: RoadEdge; pr: ReturnType<typeof project> } | null = null;
    for (const e of roads) for (let k = 0; k + 1 < e.pts.length; k++) {
      const pr = project(b.p, e.pts[k], e.pts[k + 1]);
      if (pr.d < 8 && (!best || pr.d < best.pr.d)) best = { e, pr };
    }
    if (!best || best.e.width < 5) continue;
    const { e, pr } = best, cos = pr.tx * b.tx + pr.tz * b.tz;
    if (Math.abs(cos) < 0.8) continue;
    done.add(stop.id);
    const tx = pr.tx * Math.sign(cos), tz = pr.tz * Math.sign(cos), off = e.oneway ? 0 : e.width / 4;
    out.push({ k: 'bus', p: [r2(pr.q[0] - tz * off), r2(pr.q[1] + tx * off)], a: yawOf(tx, tz) });
  }
  return out;
}

/** Where people cross: the kerb is lowered there. */
export function lowered(points: OsmPoint[]): XZ[] {
  return points.filter((p) => p.tags.highway === 'crossing' && p.tags.kerb !== 'raised').map((p) => p.p);
}
