// The railway: OSM railway=rail ways -> a track graph with a smoothed longitudinal profile
// (town/rail.gen.json), plus a terrain grading function that cuts / fills the ground along the
// track bed so the rails sit on a level formation instead of every DEM bump.
//
// - Each railway=rail way is ONE track (Södra stambanan is mapped as two parallel ways).
// - Graph nodes: way ends, nodes shared by several ways (switches, junctions), tagged switches
//   and buffer stops. Tracks leaving the extent (grid area + EXTENT_PAD) are cut at its border;
//   the cut nodes on main tracks are "portals" where trains enter and leave.
// - Track numbers: the way's name / railway:track_ref when it is a number ("3", "4", "20"...);
//   otherwise an un-numbered track running along a platform with ref P gets number P, unless a
//   track already has that number (Älmhult: the east main track along platform 1 -> "1", the
//   west main track along the island platform 2 -> "2"; tracks 3 and 4 are tagged).
// - Heights (y = top of rail, metres RH2000): ground sampled every 5 m along each track, a
//   lower envelope (the DEM is a surface model: trees and buildings stick up), then a ~300 m
//   smoothing window. Tracks near the longest main track take its profile so parallel tracks,
//   switches and crossovers agree exactly.
import type { OsmData, XZ } from './osm.ts';
import { pointInRing } from './osm.ts';
import type { Dem } from './dem.ts';
import type { Rect } from './clip.ts';

export type RailNode = { id: string; x: number; y: number; z: number; kind?: string; ref?: string };
export type RailEdge = {
  id: string; way: string; from: string; to: string;
  kind: string; track?: string; electrified: boolean; maxspeed?: number; line?: string;
  len: number; pts: [number, number, number][];
};
/** `station`: its name, on the line's graph (line.ts) where several stations share one graph */
export type RailStop = { platform: string; tracks: string[]; a: XZ; b: XZ; station?: string };
export type RailPortal = { node: string; side: 'N' | 'S'; edge: string };
export type RailNet = {
  nodes: RailNode[]; edges: RailEdge[]; stops: RailStop[]; portals: RailPortal[];
  /** Graded terrain height at (x, z), given the natural height h. */
  grade(x: number, z: number, h: number): number;
  /** Distance to the nearest track centreline (Infinity beyond 40 m). */
  distance(x: number, z: number): number;
  /** Rail-top height of the nearest track (NaN beyond 40 m). */
  top(x: number, z: number): number;
};

/** A platform's surface above the rail top (Swedish standard 0.55 m over rail head; 0.5 here,
 *  matching the slab the client drew at bed + 0.75 before platform tops were written). */
export const PLATFORM_TOP = 0.5;

export const EXTENT_PAD = 400;           // metres beyond the grid area that tracks are kept
const RAIL_ABOVE_GROUND = 0.65;          // top of rail above the (enveloped, smoothed) ground
const r2 = (v: number) => Math.round(v * 100) / 100;

type Piece = { way: string; tags: Record<string, string>; ids: string[]; pos: XZ[]; y: number[] };

/** `centreZ`: the z of the town's middle (Älmhult's station: 0); portals north of it lead north.
 *  `named`: the stops say which station they are at (the line's graph, where there are several). */
/** `towns` (the line's graph): the towns whose tracks are built on their own, where the line keeps a
 *  town's smoothing (mainChainHeights). `line` (a town on the line): the line's tracks, whose heights
 *  the town's take, so a train runs on the line and on the town's tracks at the same height. */
export function buildRailNet(osm: OsmData, dem: Dem, area: Rect, centreZ = 0, named = false, towns: Rect[] = [], line: [number, number, number][][] = []): RailNet {
  const E: Rect = { minX: area.minX - EXTENT_PAD, maxX: area.maxX + EXTENT_PAD, minZ: area.minZ - EXTENT_PAD, maxZ: area.maxZ + EXTENT_PAD };
  const inside = (p: XZ) => p[0] >= E.minX && p[0] <= E.maxX && p[1] >= E.minZ && p[1] <= E.maxZ;
  const ways = osm.ways.filter((w) => w.tags.railway === 'rail').sort((a, b) => (a.id < b.id ? -1 : 1));

  // 1. pieces of ways inside the extent, cut at its border
  const pieces: Piece[] = [];
  for (const w of ways) {
    const ids = w.nodes.filter((n) => osm.nodePos.has(n));
    let cur: { ids: string[]; pos: XZ[] } | null = null;
    let cut = 0;
    const flush = () => { if (cur && cur.ids.length > 1) pieces.push({ way: w.id, tags: w.tags, ids: cur.ids, pos: cur.pos, y: [] }); cur = null; };
    for (let i = 0; i < ids.length; i++) {
      const p = osm.nodePos.get(ids[i])!;
      const prev = i > 0 ? osm.nodePos.get(ids[i - 1])! : null;
      if (inside(p)) {
        if (!cur) {
          cur = { ids: [], pos: [] };
          if (prev) { cur.ids.push(`b${w.id.slice(1)}_${cut++}`); cur.pos.push(borderPoint(prev, p, E)); }
        }
        cur.ids.push(`n${ids[i]}`); cur.pos.push(p);
      } else if (cur) {
        cur.ids.push(`b${w.id.slice(1)}_${cut++}`); cur.pos.push(borderPoint(cur.pos[cur.pos.length - 1], p, E));
        flush();
      }
    }
    flush();
  }

  // 2. heights per piece: enveloped + smoothed ground, then pulled to the reference main track
  const own = pieces.map((pc) => ownProfile(pc.pos, dem, named ? TOWN_WINDOW : undefined));
  const mainLen = (pc: Piece) => (isMain(pc) ? polyLen(pc.pos) : 0);
  const index = new SegIndex([]);
  if (!named) for (const l of line) index.addLine(l);
  if (named) mainChainHeights(pieces, dem, towns);
  else if (line.length) {
    pieces.forEach((pc, k) => {
      pc.y = pc.pos.map((p, i) => {
        const n = index.nearest(p[0], p[1], 70);
        if (!n) return own[k][i];
        const w = smoothstep((n.d - 25) / 40);
        return n.y * (1 - w) + own[k][i] * w;
      });
    });
  } else if (pieces.length) {
    // a town off the line (Virestad) has no track at all: nothing to pull to
    const refIdx = pieces.reduce((best, pc, i) => (mainLen(pc) > mainLen(pieces[best]) ? i : best), 0);
    const ref = pieces[refIdx], refY = own[refIdx];
    const refIndex = new SegIndex(ref.pos.map((p, i) => [p[0], refY[i], p[1]] as [number, number, number]));
    pieces.forEach((pc, k) => {
      pc.y = pc.pos.map((p, i) => {
        if (k === refIdx) return refY[i];
        const n = refIndex.nearest(p[0], p[1], 70);
        if (!n) return own[k][i];
        const w = smoothstep((n.d - 25) / 40);
        return n.y * (1 - w) + own[k][i] * w;
      });
    });
  }
  agree(pieces);

  // 3. graph: split pieces at junctions / switches / buffer stops
  const tagged = new Map<string, { kind: string; ref?: string }>();
  for (const p of osm.points) {
    const k = p.tags.railway;
    if (k === 'switch' || k === 'buffer_stop' || k === 'railway_crossing') tagged.set(p.id, { kind: k, ref: p.tags.ref });
  }
  const uses = new Map<string, number>();
  for (const pc of pieces) pc.ids.forEach((id, i) => uses.set(id, (uses.get(id) ?? 0) + (i === 0 || i === pc.ids.length - 1 ? 2 : 1)));
  const nodes = new Map<string, RailNode>();
  const edges: RailEdge[] = [];
  const nodeAt = (pc: Piece, i: number) => {
    const id = pc.ids[i];
    if (!nodes.has(id)) {
      const n: RailNode = { id, x: r2(pc.pos[i][0]), y: r2(pc.y[i]), z: r2(pc.pos[i][1]) };
      const t = tagged.get(id);
      if (t) { n.kind = t.kind; if (t.ref) n.ref = t.ref; } else if (id.startsWith('b')) n.kind = 'border';
      nodes.set(id, n);
    }
    return nodes.get(id)!;
  };
  for (const pc of pieces) {
    let start = 0, k = 0;
    for (let i = 1; i < pc.ids.length; i++) {
      const id = pc.ids[i];
      if (i < pc.ids.length - 1 && (uses.get(id) ?? 0) < 2 && !tagged.has(id)) continue;
      const a = nodeAt(pc, start), b = nodeAt(pc, i);
      const pts = densify(pc.pos.slice(start, i + 1), pc.y.slice(start, i + 1), 12);
      // beside the line's tracks its height at every point, not only at OpenStreetMap's own: on measured ground
      // the line follows its bed, up to 0.36 m off a straight line between two of those
      for (let j = 1; j < pts.length - 1; j++) {
        const n = index.nearest(pts[j][0], pts[j][2], 25);
        if (n) pts[j][1] = r2(n.y);
      }
      const t = pc.tags;
      const kind = t.service ?? (t.usage === 'industrial' ? 'industrial' : t.usage === 'branch' ? 'branch' : t.usage === 'main' ? 'main' : 'other');
      const e: RailEdge = {
        id: `${pc.way}:${k++}`, way: pc.way, from: a.id, to: b.id, kind,
        electrified: t.electrified === 'contact_line' || (!t.electrified && !!t.voltage),
        len: r2(polyLen(pts.map((p) => [p[0], p[2]] as XZ))), pts,
      };
      const num = trackNumber(t);
      if (num) e.track = num;
      const ms = parseFloat(t.maxspeed ?? '');
      if (Number.isFinite(ms)) e.maxspeed = ms;
      if (t.name && !num) e.line = t.name;
      edges.push(e);
      start = i;
    }
  }
  edges.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // 4. platforms: stops and track numbers for un-numbered tracks along them
  const stations = osm.points.filter((p) => (p.tags.railway === 'station' || p.tags.railway === 'halt') && p.tags.name).map((p) => ({ name: p.tags.name!, p: p.p }));
  const platforms = numberedPlatforms(osm.areas.filter((a) => a.tags.railway === 'platform'), edges, stations);
  const stops: RailStop[] = [];
  for (const { pl, ref, station } of platforms) {
    const ring = pl.outer;
    const along = edges.filter((e) => edgeAlongRing(e, ring));
    // track numbers are a station's own: those taken near it (all of them in one town's extent)
    const st = stations.find((s) => s.name === station);
    const taken = new Set(edges.filter((e) => !st || e.pts.some((q) => Math.hypot(q[0] - st.p[0], q[2] - st.p[1]) < STATION_REACH)).map((e) => e.track).filter(Boolean));
    const unnumbered = along.filter((e) => !e.track);
    if (unnumbered.length && !taken.has(ref)) for (const e of unnumbered) e.track = ref;
    const tracks = [...new Set(along.map((e) => e.track).filter((t): t is string => !!t))].sort();
    if (!tracks.length) continue;
    const [a, b] = platformEnds(ring);
    stops.push({ platform: ref, tracks, a: [r2(a[0]), r2(a[1])], b: [r2(b[0]), r2(b[1])], ...(named && station ? { station } : {}) });
  }

  // 5. portals: border nodes on main tracks
  const portals: RailPortal[] = [];
  for (const e of edges) {
    if (e.kind !== 'main') continue;
    for (const id of [e.from, e.to]) {
      const n = nodes.get(id)!;
      if (n.kind !== 'border') continue;
      portals.push({ node: id, side: n.z < centreZ ? 'N' : 'S', edge: e.id });
    }
  }

  // 6. terrain grading
  const all = new SegIndex([]);
  for (const e of edges) all.addLine(e.pts);
  const crossings = osm.points.filter((p) => p.tags.railway === 'level_crossing' || p.tags.railway === 'crossing').map((p) => p.p);
  // every platform, numbered or not (`platforms` holds stops since #362, not areas)
  const platRings = osm.areas.filter((a) => a.tags.railway === 'platform').map((a) => a.outer);
  const grade = (x: number, z: number, h: number) => {
    const n = all.nearest(x, z, 70);
    if (!n) return h;
    const g = bed(n, x, z, h);
    // level crossings: the road surface meets the rail head
    for (const c of crossings) {
      const dc = Math.hypot(c[0] - x, c[1] - z);
      if (dc < 10) return (n.y - 0.03) * (1 - smoothstep((dc - 5) / 5)) + g * smoothstep((dc - 5) / 5);
    }
    return g;
  };
  const bed = (n: { d: number; y: number }, x: number, z: number, h: number) => {
    const R = n.y;
    // platforms stand on the bed; the land beside a side platform meets its top without a step
    let dr = Infinity;
    for (const r of platRings) {
      if (pointInRing([x, z], r)) { if (n.d < 16) return R - 0.25; dr = 0; break; }
      dr = Math.min(dr, ringDist([x, z], r));
    }
    if (dr < 1.5 && n.d < dr + 3) return R - 0.25;          // between the platform edge and its track
    if (dr < 30 && n.d > dr + 3) {
      // the land side of a side platform (the platform lies between here and the track): level with
      // the platform top for 4 m, then easing (1:8 or gentler) to the ground
      const top = R + PLATFORM_TOP - 0.02;
      const L = Math.min(26, Math.max(6, Math.abs(h - top) * 8));
      if (dr <= 4) return top;
      if (dr < 4 + L) { const u = smoothstep((dr - 4) / L); return top * (1 - u) + h * u; }
      return h;
    }
    if (n.d > 40) return h;
    if (n.d <= 2.2) return R - 0.25;
    if (n.d <= 3.2) return R - 0.25 - 0.55 * ((n.d - 2.2) / 1.0);
    const foot = R - 0.8;
    const L = Math.min(25, Math.max(4, Math.abs(h - foot) * 2));
    if (n.d >= 3.2 + L) return h;
    const u = smoothstep((n.d - 3.2) / L);
    return foot * (1 - u) + h * u;
  };
  const distance = (x: number, z: number) => all.nearest(x, z, 40)?.d ?? Infinity;
  const top = (x: number, z: number) => all.nearest(x, z, 40)?.y ?? NaN;

  const nodeList = [...nodes.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { nodes: nodeList, edges, stops, portals, grade, distance, top };
}

function trackNumber(t: Record<string, string>): string | undefined {
  const v = t['railway:track_ref'] ?? t.ref ?? t.name;
  return v && /^\d{1,3}[a-z]?$/.test(v) ? v : undefined;
}

/** A platform belongs to the station within this many metres of it; a station's track numbers are
 *  those of the tracks within STATION_REACH of it. */
const PLATFORM_REACH = 600, STATION_REACH = 3000;

/** The platforms that make stops, with their numbers and station: OSM's `ref`; or, at a station
 *  where no platform has one (Diö), those along a track numbered 1, 2 … from the east
 *  across the tracks (Diö's lie 30 m apart along a slanting line), as Älmhult's are. Platforms near no station keep to OSM's refs, unless the data knows no station
 *  at all (a town's own: then they are one). */
export function numberedPlatforms<A extends { outer: XZ[]; tags: Record<string, string> }>(all: A[], edges: RailEdge[], stations: { name: string; p: XZ }[] = []): { pl: A; ref: string; station?: string }[] {
  const mid = (r: XZ[]): XZ => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  const stationOf = (a: A) => {
    const [x, z] = mid(a.outer);
    let best: string | undefined, d = PLATFORM_REACH;
    for (const s of stations) { const e = Math.hypot(s.p[0] - x, s.p[1] - z); if (e < d) { d = e; best = s.name; } }
    return best;
  };
  const groups = new Map<string, A[]>();
  for (const a of all) { const k = stationOf(a) ?? ''; const g = groups.get(k); if (g) g.push(a); else groups.set(k, [a]); }
  const out: { pl: A; ref: string; station?: string }[] = [];
  for (const k of [...groups.keys()].sort()) {
    const g = groups.get(k)!, station = k || undefined;
    const reffed = g.filter((a) => a.tags.ref);
    // near no station: OSM's refs only, unless the data knows no station at all (one town's: one station)
    if (reffed.length || (!station && stations.length)) {
      out.push(...reffed.sort((a, b) => (a.tags.ref < b.tags.ref ? -1 : 1)).map((pl) => ({ pl, ref: pl.tags.ref!, station })));
      continue;
    }
    const along = g.filter((a) => edges.some((e) => edgeAlongRing(e, a.outer)));
    if (!along.length) continue;
    // how far to the right of the line, going north as the longest of them does
    const [s, n] = along.map((a) => platformEnds(a.outer)).reduce((p, q) => (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) ? q : p));
    const right = (a: A) => { const [x, z] = mid(a.outer); return x * (s[1] - n[1]) + z * (n[0] - s[0]); };
    out.push(...along
      .sort((a, b) => right(b) - right(a) || (a.outer[0]![1] - b.outer[0]![1]))
      .map((pl, i) => ({ pl, ref: String(i + 1), station })));
  }
  return out;
}

/** True when the track runs along the platform edge for at least 30 m. */
function edgeAlongRing(e: RailEdge, ring: XZ[]): boolean {
  let run = 0;
  const P = densify(e.pts.map((p) => [p[0], p[2]] as XZ), e.pts.map((p) => p[1]), 3);
  for (let i = 1; i < P.length; i++) {
    const p: XZ = [P[i][0], P[i][2]];
    const d = ringDist(p, ring);
    if (d < 3.6 && !pointInRing(p, ring)) run += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]);
  }
  return run >= 30;
}

/** The two ends of an elongated platform polygon (the farthest pair of its vertices). */
function platformEnds(ring: XZ[]): [XZ, XZ] {
  let best: [XZ, XZ] = [ring[0], ring[0]], bd = -1;
  for (let i = 0; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++) {
    const d = Math.hypot(ring[i][0] - ring[j][0], ring[i][1] - ring[j][1]);
    if (d > bd) { bd = d; best = [ring[i], ring[j]]; }
  }
  // south end first (larger z)
  return best[0][1] >= best[1][1] ? best : [best[1], best[0]];
}

function ringDist(p: XZ, ring: XZ[]): number {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) best = Math.min(best, segDist(p, ring[j], ring[i]).d);
  return best;
}

function segDist(p: XZ, a: XZ, c: XZ) {
  const dx = c[0] - a[0], dz = c[1] - a[1], L = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L));
  return { d: Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz), u };
}

function borderPoint(a: XZ, b: XZ, E: Rect): XZ {
  // a is inside, b outside (or the other way round): the crossing on the rectangle
  let t = 1;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const ins = (p: XZ) => p[0] >= E.minX && p[0] <= E.maxX && p[1] >= E.minZ && p[1] <= E.maxZ;
  const [p, ddx, ddz] = ins(a) ? [a, dx, dz] : [b, -dx, -dz];
  if (ddx > 0) t = Math.min(t, (E.maxX - p[0]) / ddx);
  if (ddx < 0) t = Math.min(t, (E.minX - p[0]) / ddx);
  if (ddz > 0) t = Math.min(t, (E.maxZ - p[1]) / ddz);
  if (ddz < 0) t = Math.min(t, (E.minZ - p[1]) / ddz);
  return [r2(p[0] + ddx * t), r2(p[1] + ddz * t)];
}

/** Makes the nodes that pieces share agree: their mean, then each piece ramped onto it over 150 m. */
function agree(pieces: Piece[]) {
  const nodeY = new Map<string, number[]>();
  for (const pc of pieces) pc.ids.forEach((id, i) => { if (!nodeY.has(id)) nodeY.set(id, []); nodeY.get(id)!.push(pc.y[i]); });
  const avg = new Map([...nodeY].map(([id, v]) => [id, v.reduce((a, b) => a + b, 0) / v.length]));
  for (const pc of pieces) {
    const cum = cumLen(pc.pos);
    const fixes = pc.ids.map((id, i) => ({ i, d: (nodeY.get(id)!.length > 1 ? avg.get(id)! - pc.y[i] : 0) })).filter((f) => Math.abs(f.d) > 1e-6);
    for (const f of fixes) for (let i = 0; i < pc.y.length; i++) {
      const dist = Math.abs(cum[i] - cum[f.i]);
      if (dist < 150) pc.y[i] += f.d * (1 - smoothstep(dist / 150));
    }
    pc.ids.forEach((id, i) => { if (nodeY.get(id)!.length > 1) pc.y[i] = avg.get(id)!; });
  }
}

/**
 * The line with its heights made anew from `dem`: every track, node, stop and portal stays where it is. So the
 * committed line (town/line.gen.json) can get another ground without whatever else OpenStreetMap has changed
 * since. An eased ground (dem.ts) is profiled whole on each of its two, then one goes over into the other;
 * where it is all the old one, the heights stay to the centimetre.
 */
export function regroundLine<F extends { nodes: RailNode[]; edges: RailEdge[] }>(line: F, dem: Dem, towns: Rect[]): F {
  // the pieces as buildRailNet had them: a way's edges one after another, whole, the ways by their id
  const pieces: Piece[] = [], part = new Map<RailEdge, { k: number; from: number }>();
  const nth = (e: RailEdge) => Number(e.id.slice(e.id.lastIndexOf(':') + 1));
  for (const e of [...line.edges].sort((a, b) => (a.way < b.way ? -1 : a.way > b.way ? 1 : nth(a) - nth(b)))) {
    const ids = e.pts.map((_, i) => (i === 0 ? e.from : i === e.pts.length - 1 ? e.to : `${e.id} ${i}`)), pos = e.pts.map((p): XZ => [p[0], p[2]]);
    const was = e.pts.map((p) => p[1]), last = pieces[pieces.length - 1];
    if (last?.way === e.way && last.ids[last.ids.length - 1] === e.from) {
      part.set(e, { k: pieces.length - 1, from: last.ids.length - 1 });
      last.ids.push(...ids.slice(1)); last.pos.push(...pos.slice(1)); last.y.push(...was.slice(1));
    } else {
      pieces.push({ way: e.way, tags: e.kind === 'main' ? { usage: 'main' } : {}, ids, pos, y: was });
      part.set(e, { k: pieces.length - 1, from: 0 });
    }
  }
  const one = (d: Dem): number[][] => {
    // a surface model's profile is taken at OpenStreetMap's own points and is straight between them, as
    // buildRailNet has it; measured ground at every point there is
    const sparse = d.source !== 'lantmateriet', nodes = new Set(line.nodes.map((n) => n.id));
    const kept = pieces.map((pc) => pc.ids.map((_, i) => i).filter((i) => !sparse || i === 0 || i === pc.ids.length - 1 || nodes.has(pc.ids[i]) || !between(pc.pos, i)));
    const ps = pieces.map((pc, k): Piece => ({ ...pc, ids: kept[k].map((i) => pc.ids[i]), pos: kept[k].map((i) => pc.pos[i]), y: [] }));
    mainChainHeights(ps, d, towns);
    agree(ps);
    return pieces.map((pc, k) => {
      const c = cumLen(pc.pos), y: number[] = [];
      for (let i = 0, j = 0; i < c.length; i++) {
        while (j < kept[k].length - 2 && kept[k][j + 1] <= i) j++;
        const a = kept[k][j], b = kept[k][j + 1], u = (c[i] - c[a]) / (c[b] - c[a] || 1);
        y.push(ps[k].y[j] * (1 - u) + ps[k].y[j + 1] * u);
      }
      return y;
    });
  };
  const e = dem.eased, a = one(e?.from ?? dem), b = e && one(e.to);
  const ys = a.map((y, k) => y.map((h, i) => { const w = e ? e.share(...pieces[k].pos[i]) : 1; return r2(!b ? h : w >= 1 ? pieces[k].y[i] : h * w + b[k][i] * (1 - w)); }));
  const at = new Map(pieces.flatMap((pc, k) => pc.ids.map((id, i) => [id, ys[k][i]] as const)));
  return {
    ...line, nodes: line.nodes.map((n) => ({ ...n, y: at.get(n.id) ?? n.y })),
    edges: line.edges.map((e) => { const { k, from } = part.get(e)!; return { ...e, pts: e.pts.map((p, i): [number, number, number] => [p[0], ys[k][from + i], p[2]]) }; }),
  };
}
/** One of the points densify put in: just between its neighbours (to the file's centimetre). */
const between = (P: XZ[], i: number) => [0, 1].every((a) => Math.abs(P[i][a] * 2 - P[i - 1][a] - P[i + 1][a]) < 0.025);

const isMain = (pc: Piece) => pc.tags.usage === 'main' && !pc.tags.service;

/**
 * The line's heights (`named`: town/line.gen.json): its main tracks joined end to end into chains
 * (OpenStreetMap cuts a main line into many ways, some only 20 m long, at every bridge, switch and
 * change of speed), each chain profiled as one, so the smoothing runs along the whole line and not
 * within each way, where a short way took the ground's every bump (up to 6 %). Then the other
 * tracks (sidings, yards, branches) the same way, joined among themselves. The longest chain first;
 * a chain or a track beside one already done takes its heights, as tracks take the reference
 * track's in a town, so tracks that meet at a switch already agree there. Writes `pc.y` of every piece.
 */
function mainChainHeights(pieces: Piece[], dem: Dem, towns: Rect[]) {
  const done = new SegIndex([]);
  // between the towns the line is smoothed over LINE_WINDOW, as a main line is laid (about 1 %); in
  // a town whose tracks are built on their own (town/rail.gen.json, town/areas/<key>/) over a town's
  // TOWN_WINDOW, so the two graphs agree there, eased from one to the other over EASE metres
  const away = (x: number, z: number) => Math.min(...towns.map((t) => Math.hypot(Math.max(0, t.minX - x, x - t.maxX), Math.max(0, t.minZ - z, z - t.maxZ))));
  const profile = (pos: XZ[]) => {
    const near = ownProfile(pos, dem, TOWN_WINDOW), far = ownProfile(pos, dem, LINE_WINDOW);
    return pos.map((p, i) => { const w = towns.length ? smoothstep(away(p[0], p[1]) / EASE) : 1; return near[i] * (1 - w) + far[i] * w; });
  };
  for (const main of [true, false]) chainHeights(pieces, (pc) => isMain(pc) === main, profile, done);
}
const TOWN_WINDOW = 150, LINE_WINDOW = 400, EASE = 500;

function chainHeights(pieces: Piece[], take: (pc: Piece) => boolean, profile: (pos: XZ[]) => number[], done: SegIndex) {
  const ends = new Map<string, number[]>();
  pieces.forEach((pc, k) => {
    if (!take(pc)) return;
    for (const id of [pc.ids[0], pc.ids[pc.ids.length - 1]]) { if (!ends.has(id)) ends.set(id, []); ends.get(id)!.push(k); }
  });
  const dirAt = (pc: Piece, atStart: boolean): XZ => {
    // the way's direction leaving its end, over its first 30 m
    const P = atStart ? pc.pos : [...pc.pos].reverse();
    let j = 1;
    while (j < P.length - 1 && Math.hypot(P[j][0] - P[0][0], P[j][1] - P[0][1]) < 30) j++;
    const dx = P[j][0] - P[0][0], dz = P[j][1] - P[0][1], L = Math.hypot(dx, dz) || 1;
    return [dx / L, dz / L];
  };
  const used = new Set<number>();
  type Part = { k: number; fwd: boolean };
  const chains: Part[][] = [];
  const order = pieces.map((_, k) => k).filter((k) => take(pieces[k])).sort((a, b) => polyLen(pieces[b].pos) - polyLen(pieces[a].pos) || (pieces[a].way < pieces[b].way ? -1 : 1));
  for (const k0 of order) {
    if (used.has(k0)) continue;
    used.add(k0);
    const chain: Part[] = [{ k: k0, fwd: true }];
    // grow at the far end of the last part, then at the near end of the first
    for (const atEnd of [true, false]) {
      for (;;) {
        const edge = atEnd ? chain[chain.length - 1] : chain[0];
        const pc = pieces[edge.k];
        const tail = atEnd === edge.fwd;                      // the chain goes on from this piece's last node
        const id = tail ? pc.ids[pc.ids.length - 1] : pc.ids[0];
        const out = dirAt(pc, !tail);                          // pointing into the piece from that node
        let best: Part | null = null, bestCos = Math.cos(Math.PI / 6);
        for (const k of ends.get(id) ?? []) {
          if (used.has(k)) continue;
          const q = pieces[k], startsHere = q.ids[0] === id;
          const d = dirAt(q, startsHere);
          const c = -(d[0] * out[0] + d[1] * out[1]);          // straight on: the two point apart
          if (c > bestCos) { bestCos = c; best = { k, fwd: atEnd ? startsHere : !startsHere }; }
        }
        if (!best) break;
        used.add(best.k);
        if (atEnd) chain.push(best); else chain.unshift(best);
      }
    }
    chains.push(chain);
  }
  for (const chain of chains) {
    // the chain's polyline, each part in the chain's direction, shared nodes once
    const pos: XZ[] = [], at: { k: number; i: number }[] = [];
    for (const { k, fwd } of chain) {
      const pc = pieces[k], idx = pc.pos.map((_, i) => i);
      if (!fwd) idx.reverse();
      for (const i of idx) {
        if (at.length && pc.ids[i] === pieces[at[at.length - 1].k].ids[at[at.length - 1].i]) { at.push({ k, i }); continue; }
        pos.push(pc.pos[i]); at.push({ k, i });
      }
    }
    const y = relaxed(pos, profile(pos), done);
    let v = 0;
    const line: [number, number, number][] = [];
    for (let a = 0; a < at.length; a++) {
      const { k, i } = at[a];
      const shared = a > 0 && pieces[k].ids[i] === pieces[at[a - 1].k].ids[at[a - 1].i];
      if (!shared && a > 0) v++;
      const p = pos[v];
      const h = y[v];
      pieces[k].y[i] = h;
      if (!shared) line.push([p[0], h, p[1]]);
    }
    done.addLine(line);
  }
}

/**
 * A chain's heights pulled to the tracks already done (beside one, a track takes its height; 25 to
 * 65 m off it eases back to its own), then relaxed along the chain: every 5 m, three passes of a
 * mean over 60 m each way, the points beside a done track held. So a siding that leaves the main
 * line 2 m above its own ground goes down to it over a few hundred metres, not over the 40 m of
 * the pull (5 % on Älmhult's industrial branch). Heights at the chain's vertices.
 */
function relaxed(pos: XZ[], own: number[], done: SegIndex): number[] {
  const cum = cumLen(pos), total = cum[cum.length - 1] ?? 0;
  const n = Math.max(2, Math.ceil(total / 5) + 1), ds = total / (n - 1 || 1);
  const ys: number[] = [], held: boolean[] = [];
  for (let k = 0, i = 0; k < n; k++) {
    const s = k * ds;
    while (i < pos.length - 2 && cum[i + 1] < s) i++;
    const f = (s - cum[i]) / (cum[i + 1] - cum[i] || 1);
    const x = pos[i][0] + (pos[i + 1][0] - pos[i][0]) * f, z = pos[i][1] + (pos[i + 1][1] - pos[i][1]) * f;
    const y = own[i] + (own[i + 1] - own[i]) * f;
    const nb = done.nearest(x, z, 70);
    const w = nb ? smoothstep((nb.d - 25) / 40) : 1;
    ys.push(nb ? nb.y * (1 - w) + y * w : y);
    held.push(!!nb && nb.d <= 25);
  }
  if (held.some(Boolean)) {
    const r = Math.max(1, Math.round(60 / ds));
    let cur = ys;
    for (let pass = 0; pass < 3; pass++) cur = boxMean(cur, r).map((v, k) => (held[k] ? ys[k] : v));
    ys.splice(0, ys.length, ...cur);
  }
  return cum.map((c) => {
    const f = (c / (total || 1)) * (n - 1), k = Math.min(n - 2, Math.floor(f)), t = f - k;
    return ys[k] * (1 - t) + ys[k + 1] * t;
  });
}

const smoothstep = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

function cumLen(P: XZ[]) {
  const c = [0];
  for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return c;
}
const polyLen = (P: XZ[]) => cumLen(P)[P.length - 1] ?? 0;

/** Rail-top profile along a polyline, at its vertices: smoothed over `window` metres however short
 *  the polyline (the line's graph: a 30 m siding is laid flat, not on every bump under it); without
 *  one over 150 m or a third of its length, as a town's tracks always were. */
function ownProfile(P: XZ[], dem: Dem, window?: number): number[] {
  if (dem.source === 'lantmateriet') return bedProfile(P, dem);
  const { g, ds, total, back } = sampled(P, dem);
  let s = rolling(g, Math.round(20 / ds), Math.min);
  const w = Math.max(1, Math.round((window ?? Math.min(150, total / 3)) / ds));
  for (let pass = 0; pass < 3; pass++) s = boxMean(s, w);
  return back(s).map((y) => y + RAIL_ABOVE_GROUND);
}

/** Top of rail over the bed as Lantmäteriet's ground model has it in the middle of the track: what the roads in the
 *  Olofström branch's level crossings stand over the bed beside them (ground-report.ts: 0.17 to 0.27 m). */
export const RAIL_ABOVE_BED = 0.21;
/** A bridge on the line is a pit in a model of the ground: one shorter than this (m) is filled, as no line has one. */
const PIT = 60, BED_WINDOW = 40;

/** Rail-top profile on measured ground: the bed itself is in it, so the rail follows it. Pits are filled (the
 *  highest within half a PIT, then the lowest of those), the rest only smoothed over the model's own roughness:
 *  a wider window would lift the rail off the bed where the line bends over a hill. */
function bedProfile(P: XZ[], dem: Dem): number[] {
  const { g, ds, back } = sampled(P, dem), r = Math.round(PIT / 2 / ds);
  let s = rolling(rolling(g, r, Math.max), r, Math.min);
  for (let pass = 0; pass < 3; pass++) s = boxMean(s, Math.max(1, Math.round(BED_WINDOW / ds)));
  return back(s).map((y) => y + RAIL_ABOVE_BED);
}

/** The ground every 5 m along a polyline, and back to its vertices. */
function sampled(P: XZ[], dem: Dem) {
  const cum = cumLen(P), total = cum[cum.length - 1];
  const step = 5, n = Math.max(2, Math.ceil(total / step) + 1);
  const at = (s: number): XZ => {
    let i = 0;
    while (i < P.length - 2 && cum[i + 1] < s) i++;
    const f = (s - cum[i]) / (cum[i + 1] - cum[i] || 1);
    return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f];
  };
  const g: number[] = [];
  for (let k = 0; k < n; k++) { const p = at((k / (n - 1)) * total); g.push(dem.height(p[0], p[1])); }
  const back = (s: number[]) => cum.map((c) => {
    const f = (c / (total || 1)) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i;
    return s[i] * (1 - t) + s[i + 1] * t;
  });
  return { g, ds: total / (n - 1 || 1), total, back };
}

function rolling(a: number[], r: number, fn: (...v: number[]) => number) {
  return a.map((_, i) => fn(...a.slice(Math.max(0, i - r), Math.min(a.length, i + r + 1))));
}
function boxMean(a: number[], r: number) {
  const out: number[] = [];
  for (let i = 0; i < a.length; i++) {
    let s = 0, n = 0;
    for (let k = Math.max(0, i - r); k <= Math.min(a.length - 1, i + r); k++) { s += a[k]; n++; }
    out.push(s / n);
  }
  return out;
}

/** Inserts points so no segment is longer than `max` metres (straight lines, heights linear). */
function densify(P: XZ[], Y: number[], max: number): [number, number, number][] {
  const out: [number, number, number][] = [[r2(P[0][0]), r2(Y[0]), r2(P[0][1])]];
  for (let i = 1; i < P.length; i++) {
    const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const n = Math.max(1, Math.ceil(L / max));
    for (let k = 1; k <= n; k++) {
      const f = k / n;
      out.push([r2(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f), r2(Y[i - 1] + (Y[i] - Y[i - 1]) * f), r2(P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f)]);
    }
  }
  return out;
}

/** Segments [x, y, z] in a 32 m hash grid: nearest point (distance + interpolated y). */
class SegIndex {
  private cells = new Map<string, [number, number, number, number, number, number][]>();
  constructor(line: [number, number, number][]) { if (line.length > 1) this.addLine(line); }
  addLine(line: [number, number, number][]) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1];
      const s: [number, number, number, number, number, number] = [a[0], a[1], a[2], b[0], b[1], b[2]];
      const x0 = Math.floor(Math.min(a[0], b[0]) / 32), x1 = Math.floor(Math.max(a[0], b[0]) / 32);
      const z0 = Math.floor(Math.min(a[2], b[2]) / 32), z1 = Math.floor(Math.max(a[2], b[2]) / 32);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const k = `${x},${z}`;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k)!.push(s);
      }
    }
  }
  nearest(x: number, z: number, max: number): { d: number; y: number } | null {
    let best: { d: number; y: number } | null = null;
    const r = Math.ceil(max / 32), cx = Math.floor(x / 32), cz = Math.floor(z / 32);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      for (const s of this.cells.get(`${cx + i},${cz + j}`) ?? []) {
        const { d, u } = segDist([x, z], [s[0], s[2]], [s[3], s[5]]);
        if (d <= max && (!best || d < best.d)) best = { d, y: s[1] + (s[4] - s[1]) * u };
      }
    }
    return best;
  }
}
