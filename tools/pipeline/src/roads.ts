// The town-wide road graph: OSM highways split at junctions into edges between nodes.
// It drives road meshes now and car navigation / AI traffic later, so lane, direction and
// speed data is kept even though the walking game does not need it yet.
import { offHouses } from './off-houses.ts';
import type { OsmData, Tags, XZ } from './osm.ts';
import { STREET_FIXES } from './street-fixes.ts';

export type RoadNode = { id: string; x: number; z: number; deg: number; control?: string };
export type RoadEdge = {
  id: string; way: string; from: string; to: string;
  kind: string; drivable: boolean; name?: string;
  lanes: number; oneway: boolean; maxspeed: number; width: number;
  surface?: string; layer?: number; bridge?: boolean; tunnel?: boolean; roundabout?: boolean;
  sidewalk?: string;
  /** the sides without the pavement we would guess (guessed-pavements.ts) */
  noPave?: string;
  /** kerbside parking lanes inside the carriageway width: sides with parked cars */
  parking?: 'both' | 'left' | 'right';
  /** lane_markings=no: no painted lines at all */
  unmarked?: boolean;
  pts: XZ[];
};
export type RoadGraph = { nodes: RoadNode[]; edges: RoadEdge[] };

const DRIVABLE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
  'residential', 'living_street', 'service', 'track', 'road',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const WALKABLE = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway']);

// Swedish defaults: 50 km/h in towns unless signed; living streets are walking pace.
const SPEED: Record<string, number> = { motorway: 110, trunk: 80, primary: 50, secondary: 50,
  tertiary: 50, unclassified: 50, residential: 40, living_street: 7, service: 20, track: 20, road: 50 };
const WIDTH: Record<string, number> = { footway: 2, path: 1.5, cycleway: 2.5, pedestrian: 5,
  steps: 2, bridleway: 2, track: 3, service: 3.5, living_street: 5 };
const LANE_W = 3.25;
/** Kerbside parking lane widths by orientation (parallel / diagonal / perpendicular), metres. */
const PARK_W: Record<string, number> = { parallel: 2.0, diagonal: 4.5, perpendicular: 5.0 };

/** Parking lanes on the carriageway from the OSM parking:* tags (both the new parking:<side>
 *  scheme and the older parking:lane:<side>): [left width, right width]. On-kerb, separate,
 *  street-side and no parking take no carriageway. */
function parkingLanes(t: Tags): [number, number] {
  const side = (s: 'left' | 'right') => {
    const v = t[`parking:${s}`] ?? t['parking:both'];
    const o = t[`parking:${s}:orientation`] ?? t['parking:both:orientation'];
    if (v === 'lane') return PARK_W[o ?? 'parallel'] ?? PARK_W.parallel;
    const old = t[`parking:lane:${s}`] ?? t['parking:lane:both'];
    if (old && old in PARK_W) {
      const pos = t[`parking:lane:${s}:${old}`] ?? t[`parking:lane:both:${old}`];
      return pos === 'on_kerb' || pos === 'street_side' || pos === 'separate' ? 0 : PARK_W[old];
    }
    return 0;
  };
  return [side('left'), side('right')];
}

const num = (v?: string) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? n : undefined; };

function attrs(osmTags: Tags, way: string, edge = ''): Omit<RoadEdge, 'id' | 'way' | 'from' | 'to' | 'pts'> {
  const t: Tags = { ...osmTags, ...STREET_FIXES[way]?.tags, ...STREET_FIXES[edge]?.tags };
  const kind = t.highway;
  const drivable = DRIVABLE.has(kind);
  const oneway = t.oneway === 'yes' || t.oneway === '1' || t.oneway === '-1' || t.junction === 'roundabout' || kind === 'motorway';
  const lanes = num(t.lanes) ?? (drivable ? (oneway || kind === 'service' || kind === 'track' ? 1 : 2) : 0);
  const [pl, pr] = drivable ? parkingLanes(t) : [0, 0];
  // A mapped width is the whole carriageway. Otherwise the lanes plus any parking lanes; on an
  // unmarked residential street the parked cars share the carriageway with the traffic, which
  // passes in one lane between them (Street View: Handverksgatan 21, parking:both=lane, ~7 m).
  const base = WIDTH[kind] ?? Math.max(lanes, 1) * LANE_W;
  const shared = (kind === 'residential' || t.lane_markings === 'no') && (pl || pr);
  const width = num(t.width) ?? (shared ? Math.max(base, LANE_W + pl + pr) : base + pl + pr);
  const maxspeed = num(t.maxspeed) ?? SPEED[kind] ?? 0;
  const e: Omit<RoadEdge, 'id' | 'way' | 'from' | 'to' | 'pts'> = { kind, drivable, lanes, oneway, maxspeed, width };
  if (t.name) e.name = t.name;
  if (t.surface) e.surface = t.surface;
  if (t.layer) e.layer = num(t.layer);
  if (t.bridge && t.bridge !== 'no') e.bridge = true;
  // a way through a house (building_passage) lies on the ground like any other: nothing goes down to it
  if (t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'building_passage') e.tunnel = true;
  if (t.junction === 'roundabout') e.roundabout = true;
  if (t.sidewalk) e.sidewalk = t.sidewalk;
  if (pl || pr) e.parking = pl && pr ? 'both' : pl ? 'left' : 'right';
  if (t.lane_markings === 'no') e.unmarked = true;
  return e;
}

export function buildRoadGraph(osm: OsmData): RoadGraph {
  const ways = osm.ways.filter((w) => w.tags.highway && (DRIVABLE.has(w.tags.highway) || WALKABLE.has(w.tags.highway)) && w.tags.area !== 'yes');
  const uses = new Map<number, number>();
  for (const w of ways) w.nodes.forEach((n, i) => {
    const end = i === 0 || i === w.nodes.length - 1;
    uses.set(n, (uses.get(n) ?? 0) + (end ? 2 : 1)); // endpoints are always graph nodes
  });
  const controls = new Map<number, string>();
  for (const p of osm.points) {
    const h = p.tags.highway;
    if (h === 'traffic_signals' || h === 'stop' || h === 'give_way' || h === 'crossing') controls.set(Number(p.id.slice(1)), h);
  }
  const nodes = new Map<number, RoadNode>();
  const edges: RoadEdge[] = [];
  const nodeFor = (n: number) => {
    let rn = nodes.get(n);
    if (!rn) {
      const [x, z] = osm.nodePos.get(n)!;
      rn = { id: `n${n}`, x, z, deg: 0 };
      const c = controls.get(n); if (c) rn.control = c;
      nodes.set(n, rn);
    }
    return rn;
  };
  for (const w of ways) {
    let ids = w.nodes.filter((n) => osm.nodePos.has(n));
    if (w.tags.oneway === '-1') ids = ids.slice().reverse(); // store edges in driving direction
    let start = 0, k = 0;
    for (let i = 1; i < ids.length; i++) {
      if (i === ids.length - 1 || (uses.get(ids[i]) ?? 0) > 1) {
        const seg = ids.slice(start, i + 1);
        const from = nodeFor(seg[0]), to = nodeFor(seg[seg.length - 1]);
        from.deg++; to.deg++;
        const id = `${w.id}:${k++}`;
        edges.push({ id, way: w.id, from: from.id, to: to.id, ...attrs(w.tags, w.id, id),
          pts: seg.map((n) => osm.nodePos.get(n)!) });
        start = i;
      }
    }
  }
  const houses = osm.areas.filter((a) => a.tags.building && !/^(no|roof|carport)$/.test(a.tags.building)).map((a) => a.outer);
  for (const e of edges) e.pts = offHouses(e, houses);
  return { nodes: [...nodes.values()].sort((p, q) => (p.id < q.id ? -1 : 1)), edges };
}
