// Turns raw OpenStreetMap data (osm-extract.ts) into world-space features: ways with coordinates, assembled
// multipolygons, and point nodes. Everything is sorted by id so output is deterministic.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { fixLines } from './line-fixes.ts';
import { houseOffsets, moveHouses } from './house-offsets.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';

export type XZ = [number, number];
export type Tags = Record<string, string>;
export type OsmWay = { id: string; tags: Tags; nodes: number[]; pts: XZ[]; closed: boolean };
export type OsmArea = { id: string; tags: Tags; outer: XZ[]; holes: XZ[][] };
export type OsmPoint = { id: string; tags: Tags; p: XZ };

export type OsmData = {
  ways: OsmWay[];          // every tagged way
  areas: OsmArea[];        // closed ways + multipolygon relations with area-ish tags
  points: OsmPoint[];      // tagged nodes
  nodePos: Map<number, XZ>;
};

type Raw = { type: string; id: number; tags?: Tags; lat?: number; lon?: number; nodes?: number[];
  members?: { type: string; ref: number; role: string }[] };

/** `asMapped`: Älmhult's houses where the map has them, not moved to where they stand (house-offsets.ts). */
export function loadOsm(toWorld: (lon: number, lat: number) => XZ, file = join(RAW, 'osm.json'), asMapped = false): OsmData {
  const raw: { elements: Raw[] } = JSON.parse(readFileSync(file, 'utf8'));
  const nodePos = new Map<number, XZ>();
  const rawWays = new Map<number, Raw>();
  const points: OsmPoint[] = [];
  const rels: Raw[] = [];
  for (const e of raw.elements) {
    if (e.type === 'node') {
      const p = toWorld(e.lon!, e.lat!);
      nodePos.set(e.id, p);
      if (e.tags) points.push({ id: `n${e.id}`, tags: e.tags, p });
    } else if (e.type === 'way') rawWays.set(e.id, e);
    else if (e.type === 'relation') rels.push(e);
  }
  const ways: OsmWay[] = [];
  const memberWayIds = new Set<number>();
  for (const r of rels) for (const m of r.members ?? []) if (m.type === 'way') memberWayIds.add(m.ref);

  const wayPts = (w: Raw) => (w.nodes ?? []).map((n) => nodePos.get(n)).filter(Boolean) as XZ[];
  for (const w of rawWays.values()) {
    if (!w.tags) continue;
    const pts = wayPts(w);
    if (pts.length < 2) continue;
    const n = w.nodes!;
    ways.push({ id: `w${w.id}`, tags: w.tags, nodes: n, pts, closed: n.length > 3 && n[0] === n[n.length - 1] });
  }

  fixLines(ways);

  const areas: OsmArea[] = [];
  for (const w of ways) if (w.closed) areas.push({ id: w.id, tags: w.tags, outer: ringOf(w.pts), holes: [] });
  for (const r of rels) {
    if (r.tags?.type !== 'multipolygon' && r.tags?.type !== 'building') continue;
    const get = (role: string) => (r.members ?? [])
      .filter((m) => m.type === 'way' && (m.role === role || (role === 'outer' && m.role === '')))
      .map((m) => rawWays.get(m.ref)).filter(Boolean).map((w) => ({ nodes: w!.nodes ?? [] }));
    const outers = joinRings(get('outer'), nodePos);
    const inners = joinRings(get('inner'), nodePos);
    // Tags may live on the relation (modern) or on the outer way (old style).
    outers.forEach((outer, i) => areas.push({
      id: `r${r.id}${outers.length > 1 ? `.${i}` : ''}`,
      tags: r.tags!, outer, holes: inners.filter((h) => pointInRing(h[0], outer)),
    }));
  }
  const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  ways.sort(byId); areas.sort(byId); points.sort(byId);
  const osm: OsmData = { ways, areas, points, nodePos };
  if (!asMapped && file === join(RAW, 'osm.json')) moveHouses(osm, houseOffsets());
  return osm;
}

/** Drops the duplicated closing point. */
function ringOf(pts: XZ[]): XZ[] {
  const r = pts.slice();
  const a = r[0], b = r[r.length - 1];
  if (r.length > 1 && a[0] === b[0] && a[1] === b[1]) r.pop();
  return r;
}

/** Joins member way segments end-to-end into closed rings. Unclosable leftovers are dropped. */
function joinRings(segs: { nodes: number[] }[], pos: Map<number, XZ>): XZ[][] {
  const pool = segs.map((s) => s.nodes.slice()).filter((n) => n.length > 1);
  const rings: XZ[][] = [];
  while (pool.length) {
    let cur = pool.shift()!;
    let grew = true;
    while (cur[0] !== cur[cur.length - 1] && grew) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const s = pool[i];
        const end = cur[cur.length - 1];
        if (s[0] === end) cur = cur.concat(s.slice(1));
        else if (s[s.length - 1] === end) cur = cur.concat(s.slice(0, -1).reverse());
        else continue;
        pool.splice(i, 1); grew = true; break;
      }
    }
    if (cur.length > 3 && cur[0] === cur[cur.length - 1]) {
      const pts = cur.map((n) => pos.get(n)).filter(Boolean) as XZ[];
      if (pts.length === cur.length) rings.push(ringOf(pts));
    }
  }
  return rings;
}

export const pointInRing = (p: XZ, ring: XZ[]): boolean => inRing(ring, p[0], p[1]);

/** Signed area in the x/z plane (positive = counter-clockwise when viewed from above, +y). */
export function signedArea(ring: XZ[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return a / 2;
}

export function centroid(ring: XZ[]): XZ {
  let x = 0, z = 0;
  for (const p of ring) { x += p[0]; z += p[1]; }
  return [x / ring.length, z / ring.length];
}
