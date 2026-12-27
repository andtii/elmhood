// The kommun's lit tracks (elljusspår), laid on OpenStreetMap's paths (pure, tested in lit.test.ts).
// No open source maps them as tracks, so each is written here as a few points round it in world
// metres (from where it starts and which way it goes round); the track itself is the shortest way
// over OSM's paths from each point to the next, so its line is OpenStreetMap's (ODbL).
import type { XZ } from './osm.ts';

export type LitDef = { id: string; name: string; via: XZ[] };

/** Klöxhultsrundan: 2.4 km on gravel from OK Älme's clubhouse by Fågelvägen, lit. It goes south
 *  first, round the south loop, then out west and round the hill back to the clubhouse. */
export const LIT_TRACKS: LitDef[] = [
  {
    id: 'klöxhultsrundan', name: 'Klöxhultsrundan',
    via: [[-1724, 1091], [-1766, 989], [-1599, 915], [-1550, 839], [-1670, 657], [-1791, 822], [-1852, 897],
      [-1906, 1050], [-2049, 1109], [-2198, 1242], [-2194, 1386], [-2062, 1432], [-1938, 1340], [-1900, 1220], [-1759, 1131]],
  },
];

/** Skånerundan: Klöxhultsrundan and, where that turns, a loop without lamps down to the boundary stone between Småland
 *  and Skåne (Älmhults kommun: about 4.4 km in all). The kommun's own line isn't open data, so it is OpenStreetMap's
 *  paths like the lit track's: they are all there, only not under the trail's name. Not lit: the map's alone. */
export const SKANERUNDAN: LitDef = {
  id: 'skånerundan', name: 'Skånerundan',
  via: [[-1724, 1091], [-1766, 989], [-1599, 915], [-1550, 839], [-1670, 657], [-1791, 822], [-1852, 897],
    [-1906, 1050], [-2049, 1109], [-2198, 1242], [-2194, 1386], [-2062, 1402], [-2091, 1565], [-2000, 1708], [-2115, 1945], [-2096, 2226],
    [-2030, 2036], [-1888, 1985], [-1874, 1650], [-1895, 1401], [-1983, 1399], [-1938, 1340], [-1900, 1220], [-1759, 1131]],
};

export type LitTrack = { id: string; name: string; len: number; lit: true; pts: number[] };
export type LitFile = { note: string; sources: string[]; tracks: LitTrack[] };

type Way = { type: string; id: number; tags?: Record<string, string>; nodes?: number[]; geometry?: { lat: number; lon: number }[] };
type Graph = { pos: Map<number, XZ>; adj: Map<number, { to: number; len: number; pts: XZ[] }[]> };

const PATHS = /^(path|track|footway|cycleway|bridleway|service)$/;

/** OSM's paths (every way with its nodes and geometry) as a graph between their nodes. */
export function pathGraph(raw: { elements: Way[] }, toWorld: (lon: number, lat: number) => XZ): Graph {
  const pos = new Map<number, XZ>(), adj: Graph['adj'] = new Map();
  const link = (a: number, b: number, pts: XZ[]) => {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, len, pts });
    adj.get(b)!.push({ to: a, len, pts: [...pts].reverse() });
  };
  for (const e of raw.elements) {
    if (e.type !== 'way' || !e.nodes || !e.geometry || e.nodes.length !== e.geometry.length) continue;
    if (!PATHS.test(e.tags?.highway ?? '')) continue;
    const g = e.geometry.map((p) => toWorld(p.lon, p.lat));
    e.nodes.forEach((n, i) => pos.set(n, g[i]));
    for (let i = 1; i < e.nodes.length; i++) link(e.nodes[i - 1], e.nodes[i], [g[i - 1], g[i]]);
  }
  return { pos, adj };
}

function nearestNode(g: Graph, p: XZ): number {
  let best = -1, bd = Infinity;
  for (const [n, q] of g.pos) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd && g.adj.has(n)) { bd = d; best = n; } }
  if (bd > 60) throw new Error(`no path within 60 m of ${p[0]}, ${p[1]} (nearest ${bd.toFixed(0)} m)`);
  return best;
}

/** The shortest way over the paths from node a to node b, as points (Dijkstra). */
function shortest(g: Graph, a: number, b: number): XZ[] {
  const dist = new Map<number, number>([[a, 0]]), prev = new Map<number, { from: number; pts: XZ[] }>();
  const open = new Set<number>([a]);
  while (open.size) {
    let u = -1, ud = Infinity;
    for (const n of open) { const d = dist.get(n)!; if (d < ud) { ud = d; u = n; } }
    open.delete(u);
    if (u === b) break;
    for (const e of g.adj.get(u) ?? []) {
      const d = ud + e.len;
      if (d < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, d); prev.set(e.to, { from: u, pts: e.pts }); open.add(e.to); }
    }
  }
  if (!dist.has(b)) throw new Error('the paths don\'t join');
  const out: XZ[] = [];
  for (let n = b; n !== a;) { const p = prev.get(n)!; out.unshift(...p.pts.slice(1)); n = p.from; }
  out.unshift(g.pos.get(a)!);
  return out;
}

/** A track as one closed line over the paths through its points in turn (last point = first). */
export function routeLoop(g: Graph, via: XZ[]): XZ[] {
  const nodes = via.map((p) => nearestNode(g, p));
  const out: XZ[] = [g.pos.get(nodes[0])!];
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i], b = nodes[(i + 1) % nodes.length];
    if (a !== b) out.push(...shortest(g, a, b).slice(1));
  }
  return out;
}

const lenOf = (pts: XZ[]) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };

/** Every lit track, its points to a decimetre. */
export function buildLit(g: Graph, defs = LIT_TRACKS): LitTrack[] {
  return defs.map((d) => {
    const pts = routeLoop(g, d.via);
    return { id: d.id, name: d.name, len: Math.round(lenOf(pts) / 10) * 10, lit: true as const, pts: pts.flatMap(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]) };
  });
}
