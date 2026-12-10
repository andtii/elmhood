// What stands in the streets besides signs and lamps (`things` in streets.gen.json): bus shelters,
// refuge islands in the middle of wide streets, bollards and barriers across paths, bicycle stands
// at shops. Pure functions; build-streets.ts writes them out.
import { STREET, type StreetGround } from '@elmhood/protocol';
import { pointInRing, type OsmPoint, type OsmWay, type XZ } from './osm.ts';
import type { RoadEdge, RoadGraph } from './roads.ts';
import { corners, lineDist, project, type Box } from './streets.ts';

/** `a`: the yaw its front (+z) faces; for an island, along the street. */
export type Thing = { k: 'shelter' | 'island' | 'bollard' | 'block' | 'hoop' | 'rack'; p: XZ; a: number };
export const SHELTER = { w: 3.2, d: 1.4 };
/** A refuge island: half its width, and from where to where along the street it reaches, from the crossing's middle. */
export const ISLAND = { half: 0.45, from: STREET.zebraLen / 2 + 0.25, to: STREET.zebraLen / 2 + 1.85 };

const r2 = (v: number) => Math.round(v * 100) / 100, r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
const thing = (k: Thing['k'], x: number, z: number, a: number): Thing => ({ k, p: [r2(x), r2(z)], a: r3(Math.atan2(Math.sin(a), Math.cos(a))) });

/** The way nearest p, the point on it and its direction there. */
function nearest(edges: RoadEdge[], p: XZ, max: number): { e: RoadEdge; q: XZ; tx: number; tz: number; d: number } | null {
  let best: { e: RoadEdge; q: XZ; tx: number; tz: number; d: number } | null = null;
  for (const e of edges) for (let i = 0; i + 1 < e.pts.length; i++) {
    const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1];
    if (Math.max(ax, bx) < p[0] - max || Math.min(ax, bx) > p[0] + max || Math.max(az, bz) < p[1] - max || Math.min(az, bz) > p[1] + max) continue;
    const { q, d } = project(p, e.pts[i], e.pts[i + 1]), L = Math.hypot(bx - ax, bz - az) || 1;
    if (d < max && (!best || d < best.d)) best = { e, q, tx: (bx - ax) / L, tz: (bz - az) / L, d };
  }
  return best;
}
const outline = (b: Box): XZ[] => {
  const cs = corners(b, 0);
  return [b.c, ...cs, ...cs.map((p, i): XZ => [(p[0] + cs[(i + 1) % 4][0]) / 2, (p[1] + cs[(i + 1) % 4][1]) / 2])];
};

export type Room = {
  roads: RoadGraph; ground: StreetGround;
  /** lamps, trees, benches, signs */
  standing: XZ[];
  /** nothing is put here (a tile someone has furnished by hand) */
  taken: (p: XZ) => boolean;
  /** water, pitches, car parks */
  soft: XZ[][];
};

/** Room for something `w` × `d` at p facing `a`: off the road, the footways, the houses and what stands there. */
function fits(room: Room, p: XZ, a: number, w: number, d: number, off: number): boolean {
  if (room.taken(p)) return false;
  const b: Box = { c: p, ux: Math.cos(a), uz: -Math.sin(a), hu: w / 2, hv: d / 2 };
  const pts = outline(b);
  if (!pts.every(([x, z]) => room.ground.clearance(x, z) > off && !room.ground.inBuilding(x, z) && !room.ground.onCrossing(x, z))) return false;
  if (room.soft.some((r) => pts.some((q) => pointInRing(q, r)))) return false;
  if (room.standing.some(([x, z]) => {
    const dx = x - p[0], dz = z - p[1];
    return Math.abs(dx * b.ux + dz * b.uz) < b.hu + 0.5 && Math.abs(dz * b.ux - dx * b.uz) < b.hv + 0.5;
  })) return false;
  return room.roads.edges.every((e) => e.drivable || e.tunnel || pts.every((q) => lineDist(q, e.pts) > e.width / 2 + 0.2));
}

/** A shelter at each stop that has none near: behind the pavement's walking line, open to the street. */
export function shelters(stops: { p: XZ; deps: number }[], have: XZ[], room: Room): Thing[] {
  const out: Thing[] = [];
  const streets = room.roads.edges.filter((e) => e.drivable && !e.tunnel && e.kind !== 'service' && e.kind !== 'track');
  for (const s of stops) {
    if (s.deps < 6 || have.some((h) => Math.hypot(h[0] - s.p[0], h[1] - s.p[1]) < 30)) continue;
    if (out.some((o) => Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) < 15)) continue;
    const at = nearest(streets, s.p, 14);
    if (!at || at.d < 0.5) continue;
    const nx = (s.p[0] - at.q[0]) / at.d, nz = (s.p[1] - at.q[1]) / at.d, a = Math.atan2(-nx, -nz);
    search: for (const back of [1.6, 2.6, 0.8]) for (const on of [2.6, -2.6, 4, -4, 5.5, -5.5, 7, -7]) {
      const off = at.e.width / 2 + STREET.kerb + back + SHELTER.d / 2;
      const p: XZ = [at.q[0] + at.tx * on + nx * off, at.q[1] + at.tz * on + nz * off];
      if (!fits(room, p, a, SHELTER.w, SHELTER.d, 0.8)) continue;
      out.push(thing('shelter', p[0], p[1], a));
      break search;
    }
  }
  return out;
}

/** Refuges where OSM has an island on a crossing and the traffic leaves room: its two ends, each side of the zebra. */
export function islands(points: OsmPoint[], g: RoadGraph, traffic: (p: XZ) => number): Thing[] {
  const out: Thing[] = [];
  const streets = g.edges.filter((e) => e.drivable && !e.oneway && e.kind !== 'service');
  for (const p of points) {
    if (p.tags['crossing:island'] !== 'yes') continue;
    const at = nearest(streets, p.p, 2);
    if (!at) continue;
    for (const s of [1, -1]) {
      const m = (ISLAND.from + ISLAND.to) / 2, c: XZ = [at.q[0] + at.tx * s * m, at.q[1] + at.tz * s * m];
      const b: Box = { c, ux: at.tx, uz: at.tz, hu: (ISLAND.to - ISLAND.from) / 2, hv: ISLAND.half };
      // a car is 0.95 m to each side of its lane's middle
      if (Math.min(...streets.map((e) => lineDist(c, e.pts))) > 0.15 || outline(b).some((q) => traffic(q) < 1.15)) continue;
      out.push(thing('island', c[0], c[1], Math.atan2(at.tx * s, at.tz * s)));
    }
  }
  return out;
}

/** Bollards, blocks and cycle barriers across paths. */
export function barriers(points: OsmPoint[], ways: OsmWay[], g: RoadGraph): Thing[] {
  const out: Thing[] = [];
  for (const p of points) {
    const k = p.tags.barrier;
    if (k !== 'bollard' && k !== 'block' && k !== 'cycle_barrier') continue;
    const at = nearest(g.edges.filter((e) => !e.tunnel), p.p, 3);
    const tx = at?.tx ?? 1, tz = at?.tz ?? 0, a = Math.atan2(tx, tz), [x, z] = p.p;
    if (k === 'bollard') out.push(thing('bollard', x, z, a));
    else if (k === 'block') {
      // two, with room between them for whoever walks or cycles
      for (const s of [1, -1]) out.push(thing('block', x - tz * s * 1.35, z + tx * s * 1.35, a));
    } else for (const s of p.tags.cycle_barrier === 'single' ? [1] : [1, -1])
      out.push(thing('hoop', x - tz * s * 0.95 + tx * s * 0.8, z + tx * s * 0.95 + tz * s * 0.8, a));
  }
  for (const w of ways) {
    if (w.tags.barrier !== 'bollard') continue;
    let left = 0;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (; left <= L; left += 1.6) out.push(thing('bollard', ax + ((bx - ax) * left) / L, az + ((bz - az) * left) / L, 0));
      left -= L;
    }
  }
  return out;
}

/** Bicycle stands by the doors people cycle to that have none mapped near. */
export function racks(doors: { x: number; z: number; nx: number; nz: number }[], have: XZ[], room: Room): Thing[] {
  const out: Thing[] = [];
  for (const d of doors) {
    if ([...have, ...out.map((o) => o.p)].some((h) => Math.hypot(h[0] - d.x, h[1] - d.z) < 30)) continue;
    const a = Math.atan2(d.nx, d.nz);
    for (const on of [4, -4, 5.5, -5.5, 7.5, -7.5]) {
      const p: XZ = [d.x - d.nz * on + d.nx * 1.3, d.z + d.nx * on + d.nz * 1.3];
      if (!fits(room, p, a, 3.6, 1.7, 0.6)) continue;
      out.push(thing('rack', p[0], p[1], a));
      break;
    }
  }
  return out;
}
