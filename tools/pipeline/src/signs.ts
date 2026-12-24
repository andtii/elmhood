// The road signs along the town's streets. OSM maps almost none here, so they follow from what it
// does map: where cars give way (streets.ts), roundabouts, speed limits, one-way and living
// streets, foot and cycle paths, car parks, the town's limits, and the streets' names.
// Pure (no I/O): build-streets.ts writes them into town/tiles/<id>/streets.gen.json.
import { StreetGround } from '@elmhood/protocol';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { TURNING_CIRCLES } from './area-fixes.ts';
import type { OsmArea, OsmPoint, OsmWay, XZ } from './osm.ts';
import type { RoadEdge, RoadGraph } from './roads.ts';
import { along, lengthOf, project, yawOf, type Bays, type Hold } from './streets.ts';
import { RANK } from '../../../apps/client/src/world/ground/giveWay.ts';

/** One pole: p = where it stands, a = the yaw its signs face, s = its signs from the top down
 *  (SignKind, speed30...), or the street names on a corner, each with the yaw of its plate. */
export type Sign = { p: XZ; a: number; s: SignKind[] } | { p: XZ; names: { n: string; a: number }[] };
export type SignKind = 'yield' | 'stop' | 'roundabout' | 'shared' | 'divided' | 'parking' | 'oneway' | 'noentry' | 'living' | 'town' | 'keepright'
  | 'railway' | 'speed30' | 'speed40' | 'speed50' | 'speed60' | 'speed70' | 'speed80' | 'speed100';

const SPEEDS = new Set([30, 40, 50, 60, 70, 80, 100]);
const r2 = (v: number) => Math.round(v * 100) / 100;

export type SignInput = {
  roads: RoadGraph; ways: OsmWay[]; points: OsmPoint[]; holds: Hold[];
  lots: { area: OsmArea; bays: number }[];
  /** no sign in the middle of a parking bay */
  bays?: Bays[];
  ground: StreetGround;
  /** what stands in the street already (lamps, benches, trees): signs keep 0.8 m from it */
  standing: XZ[];
};

export function signs(input: SignInput): Sign[] {
  const { roads, ground } = input;
  const out: Sign[] = [];
  const taken = new Map<string, XZ[]>();
  const cell = (p: XZ) => `${Math.floor(p[0] / 4)},${Math.floor(p[1] / 4)}`;
  const note = (p: XZ) => { const l = taken.get(cell(p)); if (l) l.push(p); else taken.set(cell(p), [p]); };
  input.standing.forEach(note);
  const inBay = (p: XZ) => (input.bays ?? []).some((r) => r.at.some(([x, z, a]) => {
    const dx = p[0] - x, dz = p[1] - z, u = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)), v = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
    return Math.abs(dx) < 6 && Math.abs(dz) < 6 && (r.kind === 'parallel' ? u < r.l / 2 && v < r.w / 2 + 0.2 : u < r.l / 2 + 0.1 && v < r.w / 2);
  }));
  const crowded = (p: XZ) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const q of taken.get(cell([p[0] + i * 4, p[1] + j * 4])) ?? []) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.8) return true;
    return false;
  };
  /** Where a pole meant for `want` stands: there, or a step further back along (bx, bz). */
  const stand = (want: XZ, bx: number, bz: number): XZ | null => {
    for (const d of [0, 1, 2, 3, 4]) {
      const p = ground.place([r2(want[0] + bx * d), r2(want[1] + bz * d)], { crossingOk: true });
      if (p && !crowded(p) && !inBay(p) && Math.hypot(p[0] - want[0], p[1] - want[1]) < 5) { note(p); return p; }
    }
    return null;
  };
  /** Right of a road at q, read by those who come along (tx, tz). */
  const post = (s: SignKind[], q: XZ, tx: number, tz: number, width: number) => {
    const off = width / 2 + 0.75;
    const p = stand([q[0] - tz * off, q[1] + tx * off], -tx, -tz);
    if (p) out.push({ p, a: yawOf(-tx, -tz), s });
    return !!p;
  };

  const streets = roads.edges.filter((e) => e.kind in RANK && e.drivable && !e.tunnel);
  const at = new Map<string, RoadEdge[]>(), paths = new Map<string, RoadEdge[]>();
  const put = (m: Map<string, RoadEdge[]>, n: string, e: RoadEdge) => { const l = m.get(n); if (l) l.push(e); else m.set(n, [e]); };
  for (const e of streets) { put(at, e.from, e); put(at, e.to, e); }
  for (const e of roads.edges) if (!e.drivable) { put(paths, e.from, e); put(paths, e.to, e); }
  const tags = new Map(input.ways.map((w) => [w.id, w.tags]));
  const outward = (e: RoadEdge, n: string) => (e.from === n ? e.pts : e.pts.slice().reverse());

  // giving way and stopping; into a roundabout also the round blue one below
  for (const h of input.holds) {
    const tx = Math.sin(h.a), tz = Math.cos(h.a);
    let round = false;
    for (const e of streets) if (e.roundabout) for (let i = 0; i + 1 < e.pts.length && !round; i++) round = project(h.p, e.pts[i], e.pts[i + 1]).d < 11;
    post(round && h.k === 'yield' ? ['yield', 'roundabout'] : [h.k], [h.p[0] - tx * 0.8, h.p[1] - tz * 0.8], tx, tz, h.w + 0.4);
  }

  // at junctions: where a limit changes, a one-way street begins or ends, a living street begins
  for (const n of roads.nodes) {
    const list = at.get(n.id);
    if (!list || list.length < 2) continue;
    for (const e of list) {
      const pts = outward(e, n.id), L = lengthOf(pts), leaving = e.from === n.id || !e.oneway;
      if (L < 18 || e.roundabout || e.bridge) continue;
      const back = Math.max(...list.filter((o) => o !== e).map((o) => o.width / 2)) + 4, q = along(pts, Math.min(back, L / 2));
      const others = list.filter((o) => o !== e);
      const s: SignKind[] = [];
      if (leaving) {
        const limited = tags.get(e.way)?.maxspeed && SPEEDS.has(e.maxspeed);
        const before = others.filter((o) => o.to === n.id || !o.oneway);
        if (limited && L > 35 && before.some((o) => o.maxspeed !== e.maxspeed && !o.roundabout)) s.push(`speed${e.maxspeed}` as SignKind);
        if (e.kind === 'living_street' && !others.some((o) => o.kind === 'living_street')) s.unshift('living');
      }
      const small = (o: RoadEdge) => RANK[o.kind] <= RANK.residential;
      if (e.oneway && small(e) && !others.some((o) => o.oneway && o.name === e.name)) {
        if (e.from === n.id) s.unshift('oneway');
        else post(['noentry'], q.p, q.tx, q.tz, e.width);
      }
      if (s.length) post(s, q.p, q.tx, q.tz, e.width);
    }
  }

  // foot and cycle paths, where they leave a street
  for (const [n, list] of paths) {
    const road = at.get(n);
    if (!road) continue;
    for (const e of list) {
      const t = tags.get(e.way), L = lengthOf(e.pts);
      if (!t || L < 25 || !(t.highway === 'cycleway' || t.bicycle === 'designated')) continue;
      // (from a turning circle: where the path leaves it)
      const way = outward(e, n), round = TURNING_CIRCLES.find((a) => inRing(a.ring, way[0][0], way[0][1]));
      let from = Math.max(...road.map((o) => o.width / 2));
      while (round && from < L - 4 && inRing(round.ring, ...along(way, from).p)) from += 0.5;
      const q = along(way, from + 2.6), off = e.width / 2 + 0.5;
      const p = stand([q.p[0] - q.tz * off, q.p[1] + q.tx * off], q.tx, q.tz);
      if (p) out.push({ p, a: yawOf(-q.tx, -q.tz), s: [t.segregated === 'yes' ? 'divided' : 'shared'] });
    }
  }

  // car parks anyone may use, facing the nearest street
  for (const { area, bays } of input.lots) {
    if (bays < 8 || area.tags.access === 'private') continue;
    let best: { c: XZ; pr: ReturnType<typeof project> } | null = null;
    for (const c of area.outer) for (const e of streets) for (let i = 0; i + 1 < e.pts.length; i++) {
      const pr = project(c, e.pts[i], e.pts[i + 1]);
      if (pr.d < 40 && (!best || pr.d < best.pr.d - 1e-6)) best = { c, pr };
    }
    if (!best) continue;
    const dx = best.pr.q[0] - best.c[0], dz = best.pr.q[1] - best.c[1];
    // the sign looks along the street, at those who drive on the car park's side of it
    const side = dx * best.pr.tz - dz * best.pr.tx >= 0 ? 1 : -1;
    const p = stand(best.c, -best.pr.tx * side, -best.pr.tz * side);
    if (p) out.push({ p, a: yawOf(-best.pr.tx * side, -best.pr.tz * side), s: ['parking'] });
  }

  // where the town begins, for those who come in
  for (const pt of input.points) {
    if (pt.tags.traffic_sign !== 'city_limit') continue;
    let best: { e: RoadEdge; pr: ReturnType<typeof project> } | null = null;
    for (const e of streets) for (let i = 0; i + 1 < e.pts.length; i++) {
      const pr = project(pt.p, e.pts[i], e.pts[i + 1]);
      if (pr.d < 15 && (!best || pr.d < best.pr.d)) best = { e, pr };
    }
    if (!best) continue;
    const { q, tx, tz } = best.pr, f = q[0] * tx + q[1] * tz > 0 ? -1 : 1; // into town: towards the station at 0, 0
    if (best.e.oneway && f < 0) continue;
    post(['town'], q, tx * f, tz * f, best.e.width);
  }

  // street names, on a corner of every junction of two named streets
  const named = new Map<string, XZ[]>();
  for (const n of roads.nodes) {
    const list = (at.get(n.id) ?? []).filter((e) => e.name);
    if (new Set(list.map((e) => e.name)).size < 2) continue;
    const arms = list.map((e) => ({ e, ...along(outward(e, n.id), Math.min(6, lengthOf(e.pts) / 2)) }))
      .map((a) => { const d = Math.hypot(a.p[0] - n.x, a.p[1] - n.z) || 1; return { e: a.e, dx: (a.p[0] - n.x) / d, dz: (a.p[1] - n.z) / d }; });
    let best: { score: number; i: number; j: number } | null = null;
    for (let i = 0; i < arms.length; i++) for (let j = 0; j < arms.length; j++) {
      if (arms[i].e.name === arms[j].e.name) continue;
      const cross = arms[i].dx * arms[j].dz - arms[i].dz * arms[j].dx; // > 0: j is clockwise of i (seen from above)
      if (cross > 0.5 && (!best || cross > best.score + 1e-6)) best = { score: cross, i, j };
    }
    if (!best) continue;
    const A = arms[best.i], B = arms[best.j], key = [A.e.name!, B.e.name!].sort().join('|');
    if (named.get(key)?.some((q) => Math.hypot(q[0] - n.x, q[1] - n.z) < 40)) continue;
    const a = (B.e.width / 2 + 2.4) / best.score, b = (A.e.width / 2 + 2.4) / best.score;
    const p = stand([r2(n.x + A.dx * a + B.dx * b), r2(n.z + A.dz * a + B.dz * b)], (A.dx + B.dx) / 1.5, (A.dz + B.dz) / 1.5);
    if (!p) continue;
    named.set(key, [...(named.get(key) ?? []), [n.x, n.z]]);
    // each plate along its street: it faces across it
    out.push({ p, names: [A, B].map((x) => ({ n: x.e.name!, a: yawOf(-x.dz, x.dx) })) });
  }
  return out;
}
