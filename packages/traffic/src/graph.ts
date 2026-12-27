// The lane graph cars drive on, built from the town road graph (town/roads.gen.json,
// tools/pipeline/src/roads.ts). Plain TypeScript that the Velt server compiles too: the server
// and every client build the same graph from the same file, so a lane index means the same
// stretch of road everywhere (docs/design/traffic.md).
//
// A *path* is either a lane (one driving direction of a road edge, offset to the right of the
// centre line and trimmed back from junctions) or a connector (a curve through a junction from
// one lane's end to another lane's start). Both are polylines with cumulative lengths, and every
// path lists the paths that may follow it.

import { townPaths } from './townCars.ts';

/** The parts of town/roads.gen.json traffic reads. */
export type RoadsNode = { id: string; x: number; z: number; control?: string };
export type RoadsEdge = {
  id: string; from: string; to: string; kind: string; drivable: boolean;
  lanes: number; oneway: boolean; maxspeed: number; width: number; roundabout?: boolean;
  pts: number[][];
};
export type RoadsJson = { nodes: RoadsNode[]; edges: RoadsEdge[] };

export type Path = {
  conn: boolean;      // a connector through a junction
  node: number;       // lanes: the node at the end; connectors: the junction node
  start: number;      // lanes: the node at the start; connectors: -1
  edge: number;       // lanes: the road edge; connectors: -1
  rank: number;       // road class, higher is bigger (route choice; right of way uses the in-lane's)
  round: boolean;     // on a roundabout (connectors: coming from a roundabout lane)
  from: number;       // connectors: the lane they leave; lanes: -1
  turn: number;       // connectors: -1 left, 0 straight on, 1 right
  hx: number; hz: number; // connectors: the heading coming in (unit vector)
  xs: number[]; zs: number[]; cum: number[]; len: number;
  speed: number;      // m/s: the speed limit, or the comfortable curve speed on a connector
  half: number;       // m: half the lane's width (connectors: the narrower of the two lanes they join)
  next: number[];     // paths that may follow (empty: the trip ends here)
  weight: number[];   // route-choice weight of each `next`
  end: number;        // lanes: route-choice weight of ending the trip here (a garage); 0: never
  conflicts: number[]; // connectors: other connectors at the same junction a car must not meet
  tile: number;       // tile key of the midpoint (tileKey)
};

export type Graph = {
  paths: Path[];
  nodeX: number[]; nodeZ: number[];
  /** traffic edges meeting at each node */
  nodeDeg: number[];
  /** nodes with a zebra crossing (control: crossing) */
  nodeCross: boolean[];
  /** nodes where a driveway or car park (a drivable service road) joins: cars come out and turn in there */
  nodeGarage: boolean[];
  /** nodes where a road goes on into another town's graph (control: link, links.ts): a car reaching one is handed over */
  nodeLink: boolean[];
  /** the road edge id (roads.gen.json) of each lane's `edge` */
  edgeIds: string[];
  /** lanes (not connectors) by tile key of their midpoint */
  tileLanes: Map<number, number[]>;
  /** lane length (m) by tile key, for the density target */
  tileLength: Map<number, number>;
  /** lane length × cars per metre for its road class, by tile key: the density target at full traffic */
  tileLoad: Map<number, number>;
  /** by path: whether the town's own cars drive there (townCars.ts) */
  town: boolean[];
  /** a short number both sides compare to be sure they built the same graph */
  hash: number;
};

/** Road kinds that carry traffic, and their class (route choice). service and track do not. */
const RANK: Map<string, number> = new Map<string, number>([
  ['motorway', 7], ['trunk', 6], ['primary', 5], ['primary_link', 4], ['secondary', 4], ['secondary_link', 3],
  ['tertiary', 3], ['tertiary_link', 2], ['unclassified', 2], ['residential', 1], ['road', 1], ['living_street', 0],
]);

type E = { from: number; to: number; e: RoadsEdge; rank: number };

export const TILE = 250;
/** A tile coordinate is biased into 8 bits, -128..127: the same range as every tile id (protocol bodies.ts). */
export const TILE_BIAS = 128, TILE_SPAN = 256;

/** Route weight of a trip ending at a garage it passes (straight on weighs 6 × (1 + road class)). */
export const GARAGE_END = 2;

/** Cars per kilometre of lane at the busiest hour, by road class (RANK). */
export function densityOf(rank: number): number {
  return rank >= 5 ? 8 : rank == 4 ? 6 : rank == 3 ? 4 : rank == 2 ? 2.5 : rank == 1 ? 1.5 : 0.5;
}

/** One number per tile (tiles -128..127 each way: the whole region, as every tile id: protocol bodies.ts). */
export function tileKey(x: number, z: number): number {
  const tx = Math.floor(x / TILE), ty = Math.floor(-z / TILE);
  return (tx + TILE_BIAS) * TILE_SPAN + (ty + TILE_BIAS);
}
export function keyTx(k: number): number { return Math.floor(k / TILE_SPAN) - TILE_BIAS; }
export function keyTy(k: number): number { return (k % TILE_SPAN) - TILE_BIAS; }

/** sqrt(dx² + dz²): plain arithmetic and sqrt are correctly rounded everywhere (Math.hypot is not). */
export function len2(dx: number, dz: number): number { return Math.sqrt(dx * dx + dz * dz); }

function cumulative(xs: number[], zs: number[]): number[] {
  const cum: number[] = [0];
  for (let i = 1; i < xs.length; i++) cum.push(cum[i - 1] + len2(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
  return cum;
}

/** The part of a polyline from arc length a to b. */
function cut(xs: number[], zs: number[], cum: number[], a: number, b: number, ox: number[], oz: number[]) {
  const n = xs.length;
  let i = 0;
  while (i < n - 2 && cum[i + 1] <= a) i++;
  let u = cum[i + 1] > cum[i] ? (a - cum[i]) / (cum[i + 1] - cum[i]) : 0;
  ox.push(xs[i] + (xs[i + 1] - xs[i]) * u); oz.push(zs[i] + (zs[i + 1] - zs[i]) * u);
  while (i < n - 2 && cum[i + 1] < b) {
    i++;
    ox.push(xs[i]); oz.push(zs[i]);
  }
  u = cum[i + 1] > cum[i] ? (b - cum[i]) / (cum[i + 1] - cum[i]) : 1;
  ox.push(xs[i] + (xs[i + 1] - xs[i]) * u); oz.push(zs[i] + (zs[i + 1] - zs[i]) * u);
}

/** The polyline moved `off` metres to the right of its direction (x east, z south). */
function offsetLine(xs: number[], zs: number[], off: number, ox: number[], oz: number[]) {
  const n = xs.length;
  for (let i = 0; i < n; i++) {
    let nx = 0, nz = 0;
    let fx = 0, fz = 0;
    if (i > 0) {
      const dx = xs[i] - xs[i - 1], dz = zs[i] - zs[i - 1], l = len2(dx, dz) || 1;
      nx += -dz / l; nz += dx / l; fx = -dz / l; fz = dx / l;
    }
    if (i < n - 1) {
      const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i], l = len2(dx, dz) || 1;
      nx += -dz / l; nz += dx / l; fx = -dz / l; fz = dx / l;
    }
    const l = len2(nx, nz);
    if (l < 1e-6) { nx = fx; nz = fz; } else { nx /= l; nz /= l; }
    const cos = Math.max(0.5, nx * fx + nz * fz);
    ox.push(xs[i] + (nx * off) / cos); oz.push(zs[i] + (nz * off) / cos);
  }
}

/** Unit direction at the start or end of a polyline. */
function dirOf(xs: number[], zs: number[], atEnd: boolean, out: number[]) {
  const n = xs.length;
  const dx = atEnd ? xs[n - 1] - xs[n - 2] : xs[1] - xs[0];
  const dz = atEnd ? zs[n - 1] - zs[n - 2] : zs[1] - zs[0];
  const l = len2(dx, dz) || 1;
  out[0] = dx / l; out[1] = dz / l;
}

function segmentsCross(ax: number[], az: number[], bx: number[], bz: number[]): boolean {
  for (let i = 0; i + 1 < ax.length; i++) {
    for (let j = 0; j + 1 < bx.length; j++) {
      const px = ax[i], pz = az[i], rx = ax[i + 1] - px, rz = az[i + 1] - pz;
      const qx = bx[j], qz = bz[j], sx = bx[j + 1] - qx, sz = bz[j + 1] - qz;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((qx - px) * sz - (qz - pz) * sx) / den;
      const u = ((qx - px) * rz - (qz - pz) * rx) / den;
      if (t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98) return true;
    }
  }
  return false;
}

function pointSegDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let u = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  u = Math.max(0, Math.min(1, u));
  return len2(px - ax - dx * u, pz - az - dz * u);
}

/** Do two connectors cross, or pass closer than a car's width? */
function tooClose(ax: number[], az: number[], bx: number[], bz: number[]): boolean {
  if (segmentsCross(ax, az, bx, bz)) return true;
  for (let i = 0; i < ax.length; i++) {
    for (let j = 0; j + 1 < bx.length; j++) if (pointSegDist(ax[i], az[i], bx[j], bz[j], bx[j + 1], bz[j + 1]) < 2.2) return true;
  }
  for (let j = 0; j < bx.length; j++) {
    for (let i = 0; i + 1 < ax.length; i++) if (pointSegDist(bx[j], bz[j], ax[i], az[i], ax[i + 1], az[i + 1]) < 2.2) return true;
  }
  return false;
}

function newPath(conn: boolean, node: number, start: number, edge: number, rank: number, xs: number[], zs: number[], speed: number): Path {
  const cum = cumulative(xs, zs);
  const len = cum[cum.length - 1];
  const mid = Math.floor(xs.length / 2);
  return { conn, node, start, edge, rank, round: false, from: -1, turn: 0, hx: 0, hz: 0, xs, zs, cum, len, speed, half: 1.5, next: [], weight: [], end: 0, conflicts: [], tile: tileKey(xs[mid], zs[mid]) };
}

/** Builds the lane graph. Deterministic: the same roads give the same paths in the same order. */
export function buildGraph(roads: RoadsJson): Graph {
  const nodeIndex: Map<string, number> = new Map<string, number>();
  const nodeX: number[] = [], nodeZ: number[] = [], nodeDeg: number[] = [], nodeWidth: number[] = [];
  const nodeCross: boolean[] = [], nodeLink: boolean[] = [];
  for (const n of roads.nodes) {
    nodeIndex.set(n.id, nodeX.length);
    nodeX.push(n.x); nodeZ.push(n.z); nodeDeg.push(0); nodeWidth.push(0);
    nodeCross.push(n.control == "crossing");
    nodeLink.push(n.control == "link");
  }
  // driveways and car parks: drivable service roads (not driven themselves)
  const service: number[] = [];
  for (let i = 0; i < nodeX.length; i++) service.push(0);
  for (const e of roads.edges) {
    if (e.kind != "service" || !e.drivable) continue;
    const a = nodeIndex.get(e.from), b = nodeIndex.get(e.to);
    if (a !== undefined) service[a]++;
    if (b !== undefined) service[b]++;
  }
  const edges: E[] = [];
  for (const e of roads.edges) {
    const rank = RANK.get(e.kind);
    if (!e.drivable || rank === undefined || e.pts.length < 2) continue;
    const from = nodeIndex.get(e.from), to = nodeIndex.get(e.to);
    if (from === undefined || to === undefined || from === to) continue;
    edges.push({ from, to, e, rank });
    nodeDeg[from]++; nodeDeg[to]++;
    const w = e.width > 0 ? e.width : Math.max(1, e.lanes) * 3.25;
    nodeWidth[from] = Math.max(nodeWidth[from], w); nodeWidth[to] = Math.max(nodeWidth[to], w);
  }

  // lanes: one per driving direction, offset right, trimmed back from the nodes
  const paths: Path[] = [];
  const into: number[][] = [], outOf: number[][] = [];
  for (let i = 0; i < nodeX.length; i++) { into.push([]); outOf.push([]); }
  // back from a junction by half the widest road meeting there plus a margin, so a car waiting
  // at the end of its lane is clear of the cars crossing in front of it
  const trimAt = (node: number, len: number): number => {
    const deg = nodeDeg[node];
    if (deg <= 1) return 0;
    const want = deg == 2 ? 1.5 : Math.min(10, Math.max(4, nodeWidth[node] / 2 + 3));
    return Math.min(want, len * 0.35);
  };
  for (let ei = 0; ei < edges.length; ei++) {
    const E = edges[ei], e = E.e;
    const cx: number[] = [], cz: number[] = [];
    for (const p of e.pts) { cx.push(p[0]); cz.push(p[1]); }
    const lanes = Math.max(1, e.lanes);
    const width = e.width > 0 ? e.width : lanes * 3.25;
    let off = 0;
    if (!e.oneway) off = lanes >= 4 ? width / 2 - width / (2 * lanes) : Math.max(1.4, width / 4);
    else if (lanes >= 2) off = width / 2 - width / (2 * lanes);
    const speed = (e.maxspeed > 0 ? e.maxspeed : 50) / 3.6;
    const dirs = e.oneway ? 1 : 2;
    for (let d = 0; d < dirs; d++) {
      const sx: number[] = [], sz: number[] = [];
      if (d == 0) { for (let i = 0; i < cx.length; i++) { sx.push(cx[i]); sz.push(cz[i]); } }
      else { for (let i = cx.length - 1; i >= 0; i--) { sx.push(cx[i]); sz.push(cz[i]); } }
      const a = d == 0 ? E.from : E.to, b = d == 0 ? E.to : E.from;
      const ox: number[] = [], oz: number[] = [];
      offsetLine(sx, sz, off, ox, oz);
      const cum = cumulative(ox, oz);
      const len = cum[cum.length - 1];
      if (len < 0.5) continue;
      const t0 = trimAt(a, len), t1 = trimAt(b, len);
      const tx: number[] = [], tz: number[] = [];
      cut(ox, oz, cum, t0, len - t1, tx, tz);
      const p = newPath(false, b, a, ei, E.rank, tx, tz, speed);
      p.round = e.roundabout == true;
      p.half = width / (2 * (e.oneway ? lanes : Math.max(2, lanes)));
      outOf[a].push(paths.length);
      into[b].push(paths.length);
      paths.push(p);
    }
  }

  // connectors: every lane into a node to every lane out of it on another edge (no U-turns)
  const nLanes = paths.length;
  const d0: number[] = [0, 0], d1: number[] = [0, 0];
  for (let node = 0; node < nodeX.length; node++) {
    const first = paths.length;
    for (const li of into[node]) {
      const L = paths[li];
      for (const oi of outOf[node]) {
        const O = paths[oi];
        if (O.edge == L.edge) continue;
        dirOf(L.xs, L.zs, true, d0);
        dirOf(O.xs, O.zs, false, d1);
        const d0x = d0[0], d0z = d0[1], d1x = d1[0], d1z = d1[1];
        const cosTurn = d0x * d1x + d0z * d1z;
        if (cosTurn < -0.9) continue; // a U-turn in all but name

        const n0 = L.xs.length - 1;
        const p0x = L.xs[n0], p0z = L.zs[n0], p2x = O.xs[0], p2z = O.zs[0];
        const chord = len2(p2x - p0x, p2z - p0z);
        // control point: where the two lanes' directions meet, else halfway
        let p1x = (p0x + p2x) / 2, p1z = (p0z + p2z) / 2;
        const den = d0x * d1z - d0z * d1x;
        if (Math.abs(den) > 1e-3) {
          const t = ((p2x - p0x) * d1z - (p2z - p0z) * d1x) / den;
          const u = ((p2x - p0x) * d0z - (p2z - p0z) * d0x) / den;
          if (t > 0 && u > 0 && t < 2 * chord + 1 && u < 2 * chord + 1) { p1x = p0x + d0x * t; p1z = p0z + d0z * t; }
        }
        const k = Math.max(2, Math.min(12, Math.ceil(chord / 1.5)));
        const xs: number[] = [], zs: number[] = [];
        for (let i = 0; i <= k; i++) {
          const s = i / k, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), c = s * s;
          xs.push(a * p0x + b * p1x + c * p2x); zs.push(a * p0z + b * p1z + c * p2z);
        }
        // comfortable curve speed: lateral acceleration under 2.5 m/s² on the bend's radius
        const len = Math.max(0.1, cumulative(xs, zs)[k]);
        // the turn angle, near enough for a speed (which clients never compute)
        const k1 = Math.max(0, 1 - cosTurn);
        const turn = Math.sqrt(2 * k1) * (1 + k1 / 12);
        const radius = Math.max(len, 12) / Math.max(turn, 0.01);
        const speed = Math.max(2.5, Math.min(L.speed, O.speed, Math.sqrt(2.5 * radius)));
        const c = newPath(true, node, -1, -1, Math.min(L.rank, O.rank), xs, zs, speed);
        c.next.push(oi); c.weight.push(1);
        c.from = li; c.round = L.round; c.hx = d0x; c.hz = d0z;
        c.half = Math.min(L.half, O.half);
        c.turn = cosTurn > 0.825 ? 0 : den < 0 ? -1 : 1;
        // route choice: mostly straight on, towards bigger roads
        const straight = cosTurn > 0.825 ? 6 : cosTurn > 0.362 ? 3 : 2; // within 34°, 69°
        L.next.push(paths.length);
        L.weight.push(straight * (1 + O.rank));
        paths.push(c);
      }
    }
    // conflicts between this junction's connectors: crossing, merging into one lane, or
    // splitting from one lane (a car must not meet the one ahead of it at the fork)
    for (let i = first; i < paths.length; i++) {
      for (let j = i + 1; j < paths.length; j++) {
        const A = paths[i], B = paths[j];
        const fromA = prevLaneOf(paths, i, into[node]), fromB = prevLaneOf(paths, j, into[node]);
        const sameIn = fromA == fromB, sameOut = A.next[0] == B.next[0];
        if ((sameIn && !sameOut) || (!sameIn && sameOut) || (!sameIn && tooClose(A.xs, A.zs, B.xs, B.zs))) {
          A.conflicts.push(j); B.conflicts.push(i);
        }
      }
    }
  }

  const tileLanes: Map<number, number[]> = new Map<number, number[]>();
  const tileLength: Map<number, number> = new Map<number, number>();
  const tileLoad: Map<number, number> = new Map<number, number>();
  const nodeGarage: boolean[] = [];
  for (let i = 0; i < nodeX.length; i++) nodeGarage.push(service[i] > 0 && nodeDeg[i] >= 2);
  for (let i = 0; i < nLanes; i++) if (nodeGarage[paths[i].node] && paths[i].next.length > 0) paths[i].end = GARAGE_END;
  let h = paths.length;
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i];
    h = (h * 31 + Math.round(p.len * 100) + p.next.length * 7 + p.conflicts.length + p.end * 3) % 2147483647;
    if (i >= nLanes) continue;
    const list = tileLanes.get(p.tile);
    if (list === undefined) tileLanes.set(p.tile, [i]); else list.push(i);
    tileLength.set(p.tile, (tileLength.get(p.tile) ?? 0) + p.len);
    tileLoad.set(p.tile, (tileLoad.get(p.tile) ?? 0) + p.len * densityOf(p.rank) / 1000);
  }
  const edgeIds: string[] = [];
  for (const E of edges) edgeIds.push(E.e.id);
  return { paths, nodeX, nodeZ, nodeDeg, nodeCross, nodeGarage, nodeLink, edgeIds, tileLanes, tileLength, tileLoad, town: townPaths(paths), hash: h };
}

function prevLaneOf(paths: Path[], conn: number, lanesIn: number[]): number {
  for (const li of lanesIn) {
    for (const n of paths[li].next) if (n == conn) return li;
  }
  return -1;
}

/** Lanes and connectors around a small loop are this long at most (m): a ring of a few cars. */
export const LOOP_MAX = 60;

/** The small loops of a lane graph: the loop each path is on (-1: none), and each loop's length (m). */
export type Loops = { of: number[]; len: number[] };

function root(up: number[], i: number): number {
  let r = i;
  while (up[r] != r) r = up[r];
  while (up[i] != r) { const n = up[i]; up[i] = r; i = n; }
  return r;
}

/** Follows paths from `p` (with `d` m behind it) looking for a way back to `start` within LOOP_MAX; joins every path of each one found. */
function loopsFrom(paths: Path[], start: number, p: number, d: number, trail: number[], up: number[]) {
  trail.push(p);
  const nd = d + paths[p].len;
  for (const n of paths[p].next) {
    if (n == start) {
      for (const q of trail) { const a = root(up, q), b = root(up, start); if (a != b) up[Math.max(a, b)] = Math.min(a, b); }
    } else if (nd <= LOOP_MAX && trail.indexOf(n) < 0) loopsFrom(paths, start, n, nd, trail, up);
  }
  trail.pop();
}

/** The small loops in the lane graph: paths on a cycle of at most LOOP_MAX m, joined where cycles share a path. */
export function smallLoops(g: Graph): Loops {
  const paths = g.paths;
  let nLanes = 0;
  while (nLanes < paths.length && !paths[nLanes].conn) nLanes++;
  const up: number[] = [];
  for (let i = 0; i < paths.length; i++) up.push(i);
  const trail: number[] = [];
  for (let s = 0; s < nLanes; s++) loopsFrom(paths, s, s, 0, trail, up);
  const of: number[] = [];
  const len: number[] = [];
  const id: Map<number, number> = new Map<number, number>();
  const size: Map<number, number> = new Map<number, number>();
  for (let i = 0; i < paths.length; i++) { const r = root(up, i); size.set(r, (size.get(r) ?? 0) + 1); }
  for (let i = 0; i < paths.length; i++) {
    const r = root(up, i);
    if ((size.get(r) ?? 0) < 2) { of.push(-1); continue; }
    let k = id.get(r);
    if (k === undefined) { k = len.length; id.set(r, k); len.push(0); }
    of.push(k);
    len[k] += paths[i].len;
  }
  return { of, len };
}
