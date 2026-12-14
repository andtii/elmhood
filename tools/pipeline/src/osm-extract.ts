// OpenStreetMap for the pipeline, from one downloaded file: Geofabrik's extract of Sweden. No map server is asked
// anything: the file is there to be downloaded whole, and everything that reads the map takes its part out of it.
//
//   data/raw/osm/sweden.osm.pbf    the file (1.1 GB, git-ignored; OSM_EXTRACT=<path> takes it from elsewhere, and
//                                  a worktree without one takes the main checkout's). pnpm run fetch extract [--fresh]
//   data/raw/osm/cut.json          what of it lies in the region, cut out once (a minute), then read by all
//
// `pick` asks it as the scripts need: the things with some tags in a box, in the form their readers know (one
// list of `elements`: nodes, ways, relations).
import { execFileSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { loadRegion } from './area.ts';
import { Pbf, type Member, type Tags } from './osm-pbf.ts';
import { RAW, ROOT } from './paths.ts';
import { frame, loadGrid } from './proj.ts';
import type { Box } from './region.ts';

export const EXTRACT_URL = 'https://download.geofabrik.de/europe/sweden-latest.osm.pbf';
/** How far outside the region's box the cut goes (m): the far blocks round it, the line's end and the towns' margins. */
const PAD = 8000;

/** Counted up when what is cut changes (`cutPbf`, `relationKept`): an older cut.json is then made again. */
const CUTS = 2;

/** A box of longitudes and latitudes: west, south, east, north. */
export type Degrees = [number, number, number, number];
export type Node = { type: 'node'; id: number; lon: number; lat: number; tags?: Tags };
export type Way = { type: 'way'; id: number; nodes: number[]; tags?: Tags };
export type Relation = { type: 'relation'; id: number; members: Member[]; tags?: Tags };
export type Element = Node | Way | Relation;
/** What of the map lies in a box: the things in it whole, with all they are made of. */
export type Cut = { stamp: string; of: string; nodes: Node[]; ways: Way[]; relations: Relation[] };

/** The box of longitudes and latitudes round a box of the world. */
export function degrees(b: Box): Degrees {
  const f = frame(loadGrid()), c = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]].map(([x, z]) => f.worldToLonLat(x!, z!));
  return [Math.min(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[0])), Math.max(...c.map((p) => p[1]))];
}

const inside = (b: Degrees, lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];

/** Relations that are never asked for, and whose parts reach over half the country: borders above the kommun's, and
 *  the routes of roads, trains and buses. */
const TRAIL = /^(hiking|foot|walking|running|fitness_trail|nordic_walking|piste)$/;
export const relationKept = (t: Tags | undefined) => !!t && !(t.boundary === 'administrative' && t.admin_level !== '7') && !(t.type === 'route' && !TRAIL.test(t.route ?? '')) && !/^(route_master|network|superroute|restriction)$/.test(t.type ?? '');

/** Cuts a box out of a PBF file: its nodes, the ways with a node in it and the relations with a part in it, and then
 *  all nodes and ways those are made of. In passes: the file has nodes first, then ways, then relations. */
export function cutPbf(file: string, box: Degrees, of = ''): Cut {
  const pbf = new Pbf(file), nodes = new Map<number, Node>(), ways = new Map<number, Way>(), relations: Relation[] = [];
  const keepNode = (id: number, lon: number, lat: number, tags: Tags | undefined) => { nodes.set(id, { type: 'node', id, lon, lat, ...(tags ? { tags } : {}) }); };
  const keepWay = (id: number, ns: number[], tags: Tags | undefined) => { ways.set(id, { type: 'way', id, nodes: ns, ...(tags ? { tags } : {}) }); };
  try {
    pbf.pass({ node: (_, lon, lat) => inside(box, lon, lat), kept: keepNode });
    pbf.pass({ way: (id, ns, tags) => { if (ns.some((n) => nodes.has(n))) keepWay(id, ns, tags()); } });
    const lacks = new Set<number>();
    pbf.pass({ relation: (id, members, tags) => {
      const t = tags();
      if (!relationKept(t)) return;
      const ms = members();
      if (!ms.some((m) => (m.type === 'node' && nodes.has(m.ref)) || (m.type === 'way' && ways.has(m.ref)))) return;
      relations.push({ type: 'relation', id, members: ms, tags: t! });
      for (const m of ms) if (m.type === 'way' && !ways.has(m.ref)) lacks.add(m.ref);
    } });
    if (lacks.size) pbf.pass({ way: (id, ns, tags) => { if (lacks.has(id)) keepWay(id, ns, tags()); } });
    const more = new Set<number>();
    for (const w of ways.values()) for (const n of w.nodes) if (!nodes.has(n)) more.add(n);
    if (more.size) pbf.pass({ node: (id) => more.has(id), kept: keepNode });
    const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;
    return { stamp: pbf.stamp(), of, nodes: [...nodes.values()].sort(byId), ways: [...ways.values()].sort(byId), relations: relations.sort(byId) };
  } finally { pbf.close(); }
}

type P = { lon: number; lat: number };
type Bounds = { minlat: number; minlon: number; maxlat: number; maxlon: number };
/** An element as it is asked for: `body`, with everything it is made of beside it; `geom`, with its line in it (a
 *  relation's in its members); `bounds`, only its box and its middle. */
export type Form = 'body' | 'geom' | 'bounds';

/** Does the segment a-b touch the box? */
function crosses(b: Degrees, p: P, q: P): boolean {
  let t0 = 0, t1 = 1;
  for (const [a, d, lo, hi] of [[p.lon, q.lon - p.lon, b[0], b[2]], [p.lat, q.lat - p.lat, b[1], b[3]]] as const) {
    if (d === 0) { if (a < lo || a > hi) return false; continue; }
    const u = (lo - a) / d, v = (hi - a) / d;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 <= t1;
}

/** The map in hand, to ask for parts of. */
export class Extract {
  readonly cut: Cut;
  private node: Map<number, Node>; private way: Map<number, Way>;
  constructor(cut: Cut) { this.cut = cut; this.node = new Map(cut.nodes.map((n) => [n.id, n])); this.way = new Map(cut.ways.map((w) => [w.id, w])); }

  private line = (w: Way | undefined): P[] => (w?.nodes ?? []).flatMap((n) => { const p = this.node.get(n); return p ? [{ lat: p.lat, lon: p.lon }] : []; });
  /** The points of an element (a relation's: all its members'). */
  points(e: Element): P[] {
    if (e.type === 'node') return [{ lat: e.lat, lon: e.lon }];
    if (e.type === 'way') return this.line(e);
    return e.members.flatMap((m) => (m.type === 'way' ? this.line(this.way.get(m.ref)) : m.type === 'node' && this.node.has(m.ref) ? [this.node.get(m.ref)!] : []));
  }
  private lineIn(l: P[], b: Degrees) { return l.some((p, i) => inside(b, p.lon, p.lat) || (i > 0 && crosses(b, l[i - 1]!, p))); }
  /** Does it lie in the box, some of it? */
  in(e: Element, b: Degrees): boolean {
    if (e.type !== 'relation') return e.type === 'node' ? inside(b, e.lon, e.lat) : this.lineIn(this.line(e), b);
    return e.members.some((m) => (m.type === 'way' ? this.lineIn(this.line(this.way.get(m.ref)), b) : m.type === 'node' && !!this.node.get(m.ref) && this.in(this.node.get(m.ref)!, b)));
  }

  /** The tagged things `want` takes (in `box`, when there is one), as a file of elements: nodes, ways, relations by their numbers. */
  pick(box: Degrees | null, want: (type: Element['type'], tags: Tags, e: Element) => boolean, form: Form = 'body'): string {
    const { nodes, ways, relations, stamp } = this.cut;
    const got = [...nodes, ...ways, ...relations].filter((e) => e.tags && want(e.type, e.tags, e) && (!box || this.in(e, box)));
    const out = form === 'body' ? this.whole(got) : got.map((e) => {
      if (e.type === 'node') return e;
      const ps = this.points(e), lat = ps.map((p) => p.lat), lon = ps.map((p) => p.lon), least = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity), most = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity);
      const bounds: Bounds = { minlat: least(lat), minlon: least(lon), maxlat: most(lat), maxlon: most(lon) };
      if (form === 'bounds') return { type: e.type, id: e.id, bounds, tags: e.tags };
      if (e.type === 'way') return { ...e, bounds, geometry: ps };
      return { ...e, bounds, members: e.members.map((m) => (m.type === 'way' ? { ...m, geometry: this.line(this.way.get(m.ref)) } : m)) };
    });
    return `{"osm3s":{"timestamp_osm_base":${JSON.stringify(stamp)},"copyright":"© OpenStreetMap contributors, ODbL 1.0"},"elements":[\n${out.map((e) => JSON.stringify(e)).join(',\n')}\n]}\n`;
  }

  /** Those and everything they are made of, each once. */
  private whole(got: Element[]): Element[] {
    const ns = new Map<number, Node>(), ws = new Map<number, Way>(), rs: Relation[] = [];
    const takeWay = (w: Way) => { ws.set(w.id, w); for (const n of w.nodes) { const p = this.node.get(n); if (p) ns.set(n, p); } };
    for (const e of got) {
      if (e.type === 'node') ns.set(e.id, e);
      else if (e.type === 'way') takeWay(e);
      else { rs.push(e); for (const m of e.members) { if (m.type === 'way' && this.way.has(m.ref)) takeWay(this.way.get(m.ref)!); else if (m.type === 'node' && this.node.has(m.ref)) ns.set(m.ref, this.node.get(m.ref)!); } }
    }
    const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;
    return [...[...ns.values()].sort(byId), ...[...ws.values()].sort(byId), ...rs];
  }
}

// ---------- the file ----------

const OWN = join(RAW, 'osm/sweden.osm.pbf'), CUT = join(RAW, 'osm/cut.json');

/** Where the file is: OSM_EXTRACT, this checkout's, else the main checkout's. */
function extractFile(): string | null {
  const own = [process.env.OSM_EXTRACT ?? '', OWN];
  try { own.push(join(dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()), 'data/raw/osm/sweden.osm.pbf')); } catch { /* not a checkout */ }
  return own.find((f) => f && existsSync(f)) ?? null;
}

/** Downloads the extract (once; again with `fresh`). */
export async function fetchExtract(fresh = false) {
  const has = extractFile();
  if (has && !fresh) return console.log(`extract: cached ${has} (--fresh takes today's)`);
  mkdirSync(dirname(OWN), { recursive: true });
  console.log(`extract: ${EXTRACT_URL}`);
  const res = await fetch(EXTRACT_URL, { headers: { 'User-Agent': 'elmhood-pipeline/0.1' } });
  if (!res.ok || !res.body) throw new Error(`extract: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(`${OWN}.part`));
  const size = Number(res.headers.get('content-length'));
  if (size && statSync(`${OWN}.part`).size !== size) throw new Error('extract: it came only in part; run it again');
  renameSync(`${OWN}.part`, OWN);
  console.log(`extract: ok, ${(statSync(OWN).size / 1e6).toFixed(0)} MB -> ${OWN}`);
}

let held: Extract | null = null;
/** The region's part of the extract: cut out of the file the first time, and again when the file or the region is another. */
export function loadExtract(): Extract {
  if (held) return held;
  const file = extractFile();
  if (!file) throw new Error('no extract of OpenStreetMap: pnpm run fetch extract (1.1 GB, once)');
  const r = loadRegion(), box = degrees({ minX: r.minX - PAD, maxX: r.maxX + PAD, minZ: r.minZ - PAD, maxZ: r.maxZ + PAD }), s = statSync(file);
  const of = `${box.map((v) => v.toFixed(4)).join(',')} of ${s.size} bytes, ${Math.round(s.mtimeMs)}, ${CUTS}`;
  if (existsSync(CUT)) { const c = JSON.parse(readFileSync(CUT, 'utf8')) as Cut; if (c.of === of) return (held = new Extract(c)); }
  console.log('extract: cutting out the region (a minute or so, once)');
  const c = cutPbf(file, box, of);
  mkdirSync(dirname(CUT), { recursive: true });
  const list = (k: string, l: unknown[]) => `"${k}":[\n${l.map((e) => JSON.stringify(e)).join(',\n')}\n]`;
  writeFileSync(`${CUT}.part`, `{"stamp":${JSON.stringify(c.stamp)},"of":${JSON.stringify(of)},${list('nodes', c.nodes)},${list('ways', c.ways)},${list('relations', c.relations)}}\n`);
  renameSync(`${CUT}.part`, CUT);
  console.log(`extract: ${c.nodes.length} nodes, ${c.ways.length} ways, ${c.relations.length} relations, the map of ${c.stamp}`);
  return (held = new Extract(c));
}
