// OpenStreetMap's houses come from pictures taken at a slant and lie a metre or two beside where they stand, its streets
// hardly at all: so doors open onto the asphalt. How far each lies off was measured by the laser (build-house-offsets.ts, into
// town/house-offsets.gen.json); here is what is made of it, and the moving itself. An outline keeps its shape. Pure but for reading
// that file.
import { existsSync, readFileSync } from 'node:fs';
import { OFFSETS_FILE } from './paths.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { edgeDist, outsideDist, segSegDist } from '../../../packages/protocol/src/segment.ts';
import type { Hit } from './lm-roofs.ts';
import type { OsmData, XZ } from './osm.ts';

/** Where the asphalt lies beside the map's street lines, by the laser (m, ±0.1): the houses go by the streets, not by the laser. */
export const STREETS: XZ = [-0.33, -0.64];
/** Houses nearer than this touch, and move as one (m). */
export const TOUCH = 0.9;
/** A garage or a shed (no larger than this, m²) with no sure fit of its own goes with the house it stands within so many metres of. */
export const SMALL = 70, BY = 2.5;
/** A fit is good when so much of the outline lies under roof, less half the share of roof just outside it. */
export const GOOD = 0.6;
/** Its own fit farther than this from its neighbours' median is an odd one (m): it takes theirs, unless its own is so good that no tree
 *  beside it can have made it: in a street drawn wrong one house may be drawn right. */
export const ODD = 1.5, SURE = 0.75;
/** Neighbours: within this (m), and so many of them. */
export const NEAR = 60, FAR = 150, FEW = 4;
/** Less than this is left alone, and none goes farther than MOST (m). */
export const LEAST = 0.5, MOST = 3;

/** So deep may one of Lantmäteriet's sheds or garages lie in a house (m): it is built onto it (two surveys of walls that touch).
 *  Half its own depth at most, so that a narrow one isn't swallowed. */
const BUILT_ON = 1;
/** How narrow an outline is: the least it measures across, along one of its sides (m). */
const narrow = (r: readonly XZ[]) => Math.min(...r.flatMap(([x, z], i) => {
  const q = r[(i + 1) % r.length]!, l = Math.hypot(q[0] - x, q[1] - z);
  if (l < 0.5) return [];
  const off = r.map((p) => ((p[0] - x) * (q[1] - z) - (p[1] - z) * (q[0] - x)) / l);
  return [Math.max(...off) - Math.min(...off)];
}));

/** One house as measured: `s` how far its roof lies from its outline, `fit` how well it fits there (0..1).
 *  `is`: made by hand, which stays, or Lantmäteriet's own outline, which lies right. */
export type Fit = { id: string; ring: XZ[]; area: number; s: XZ | null; fit: number; is?: 'hand' | 'lm' };
export type Offset = { id: string; d: XZ; by: 'own' | 'near' };

/** Älmhult's, as they were measured. */
export const houseOffsets = (): Offset[] => (existsSync(OFFSETS_FILE) ? JSON.parse(readFileSync(OFFSETS_FILE, 'utf8')).offsets : []);

const r2 = (v: number) => Math.round(v * 100) / 100;
const size = (d: XZ) => Math.hypot(d[0], d[1]);
const mid = (v: number[]) => { const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2; };
const median = (l: XZ[]): XZ => [mid(l.map((d) => d[0])), mid(l.map((d) => d[1]))];
const middle = (r: XZ[]): XZ => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];

type Box = [number, number, number, number];
const boxOf = (r: readonly XZ[]): Box => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
const apart = (a: Box, b: Box, d: number) => a[0] > b[2] + d || b[0] > a[2] + d || a[1] > b[3] + d || b[1] > a[3] + d;

/** So near its wall a drive, a path, a hedge or a fence ends at a house (m). */
const FASTENED = 0.8;
const near = (ring: readonly XZ[], p: XZ) => outsideDist(ring, p[0], p[1]) < FASTENED;

/** The least distance between two outlines, 0 where they overlap. */
export function ringsApart(a: readonly XZ[], b: readonly XZ[]): number {
  if (inRing(b as XZ[], a[0]![0], a[0]![1]) || inRing(a as XZ[], b[0]![0], b[0]![1])) return 0;
  let d = Infinity;
  for (let i = 0; i < a.length && d > 0; i++) for (let j = 0; j < b.length; j++) d = Math.min(d, segSegDist(a[i]!, a[(i + 1) % a.length]!, b[j]!, b[(j + 1) % b.length]!));
  return d;
}

/** The houses in groups that touch, each a list of indices. One of Lantmäteriet's is by itself: it holds no other back. */
export function touching(list: readonly Pick<Fit, 'ring' | 'is'>[]): number[][] {
  const root = list.map((_, i) => i), of = (i: number): number => (root[i] === i ? i : (root[i] = of(root[i]!)));
  const box = list.map((h) => boxOf(h.ring));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (list[i]!.is === 'lm' || list[j]!.is === 'lm' || of(i) === of(j) || apart(box[i]!, box[j]!, TOUCH)) continue;
    if (ringsApart(list[i]!.ring, list[j]!.ring) < TOUCH) root[of(i)] = of(j);
  }
  const out = new Map<number, number[]>();
  list.forEach((_, i) => { const r = of(i); (out.get(r) ?? out.set(r, []).get(r)!).push(i); });
  return [...out.values()];
}

/** Farther apart than this the laser and Lantmäteriet don't speak of the same house (m). */
const SAME = 2;
/**
 * The laser's answer and Lantmäteriet's lie some decimetres apart, the same way for all houses of a street: neither knows better,
 * so a house goes by the middle of the two. One of the two lacks a house: the other's answer, with half of what the two
 * differ by at its neighbours, so that a street stays a street.
 */
export function middled(list: readonly (Fit & { theirs?: XZ | null })[]): Fit[] {
  const at = list.map((h) => middle(h.ring)), isGood = (h: Fit) => h.is !== 'lm' && h.s !== null && h.fit >= GOOD;
  const apartBy = list.map((h): XZ | null => {
    if (!h.theirs || !isGood(h)) return null;
    const d: XZ = [h.theirs[0] + STREETS[0] - h.s![0], h.theirs[1] + STREETS[1] - h.s![1]];
    return size(d) > SAME ? null : d;
  });
  const both = apartBy.flatMap((d, i) => (d ? [i] : []));
  const around = (i: number): XZ => {
    for (const r of [NEAR, FAR]) {
      const l = both.filter((j) => j !== i && Math.hypot(at[j]![0] - at[i]![0], at[j]![1] - at[i]![1]) < r);
      if (l.length >= FEW) return median(l.map((j) => apartBy[j]!));
    }
    return [0, 0];
  };
  return list.map(({ theirs, ...h }, i) => {
    if (h.is === 'lm') return h;
    const own = apartBy[i];
    if (own) return { ...h, s: [h.s![0] + own[0] / 2, h.s![1] + own[1] / 2] };
    if (isGood(h)) { const d = around(i); return { ...h, s: [h.s![0] + d[0] / 2, h.s![1] + d[1] / 2] }; }
    if (theirs) { const d = around(i); return { ...h, s: [theirs[0] + STREETS[0] - d[0] / 2, theirs[1] + STREETS[1] - d[1] / 2], fit: GOOD }; }
    return h;
  });
}

const CELL = 0.5, REACH = 5.5;
/**
 * How far a roof lies from its outline, and how well it fits there. Not `shiftOf` (lm-roofs.ts), which asks where most of the
 * points are inside: that says nothing of a strip of the outline with no roof over it, which is what tells an outline that
 * lies off. Here each half metre is roof (the laser met something 2..14 m up there, and no ground) or not.
 */
export function roofAt(ring: readonly XZ[], hits: readonly Hit[]): { s: XZ; fit: number } | null {
  const [x0, z0, x1, z1] = boxOf(ring), key = (x: number, z: number) => Math.floor(x / CELL) * 1e6 + Math.floor(z / CELL);
  const top = new Map<number, number>(), low = new Set<number>(), ground: number[] = [];
  for (const h of hits) {
    if (h.x < x0 - 8 || h.x > x1 + 8 || h.z < z0 - 8 || h.z > z1 + 8) continue;
    const k = key(h.x, h.z);
    if (h.ground) { low.add(k); ground.push(h.y); }
    top.set(k, Math.max(top.get(k) ?? -Infinity, h.y));
  }
  if (ground.length < 30) return null;
  const g = mid(ground), inside: XZ[] = [], beside: XZ[] = [];
  for (let x = x0 - 2 + CELL / 2; x < x1 + 2; x += CELL) for (let z = z0 - 2 + CELL / 2; z < z1 + 2; z += CELL) {
    if (inRing(ring as XZ[], x, z)) inside.push([x, z]); else if (edgeDist(ring, x, z) < 1.5) beside.push([x, z]);
  }
  if (inside.length * CELL * CELL < 40) return null;
  const share = (l: readonly XZ[], dx: number, dz: number) => {
    let n = 0, on = 0;
    for (const [x, z] of l) { const k = key(x + dx, z + dz), y = top.get(k); if (y === undefined) continue; n++; if (!low.has(k) && y > g + 1.9 && y < g + 14) on++; }
    return n ? on / n : 0;
  };
  const fits = (dx: number, dz: number) => share(inside, dx, dz) - 0.5 * share(beside, dx, dz);
  let best = -Infinity, s: XZ = [0, 0];
  for (let dx = -REACH; dx <= REACH; dx += CELL) for (let dz = -REACH; dz <= REACH; dz += CELL) {
    const f = fits(dx, dz) - 0.004 * Math.hypot(dx, dz);
    if (f > best) { best = f; s = [dx, dz]; }
  }
  return { s, fit: fits(...s) };
}

/** What the map has of a street, a path or a drive. */
export type Way = { pts: readonly XZ[]; width: number; name?: string };

/** How deep an outline lies in another, or in a way (m; 0: clear of it). */
export function deepIn(ring: readonly XZ[], o: readonly XZ[]): number {
  let d = 0;
  for (const [p, q] of [[ring, o], [o, ring]] as const) for (const [x, z] of p) if (inRing(q as XZ[], x, z)) d = Math.max(d, edgeDist(q as XZ[], x, z));
  return d || (ringsApart(ring, o) === 0 ? 0.1 : 0);
}
export function deepInWay(ring: readonly XZ[], w: Way): number {
  let d = Infinity;
  for (let i = 1; i < w.pts.length; i++) {
    if (inRing(ring as XZ[], w.pts[i]![0], w.pts[i]![1]) || inRing(ring as XZ[], w.pts[i - 1]![0], w.pts[i - 1]![1])) return w.width / 2;
    for (let k = 0; k < ring.length; k++) d = Math.min(d, segSegDist(w.pts[i - 1]!, w.pts[i]!, ring[k]!, ring[(k + 1) % ring.length]!));
  }
  return Math.max(0, w.width / 2 - d);
}

/** How far each house goes. One of a group with a fixed house (made by hand) stays, with the whole group.
 *  `ways`: what no house may land in; one that ends at a house follows it (`moveHouses`), and is left out here for that one. */
export function offsets(list: readonly Fit[], ways: readonly Way[]): { moves: Offset[]; listed: string[] } {
  const at = list.map((h) => middle(h.ring)), groups = touching(list), group = new Map<number, number>();
  groups.forEach((g, k) => g.forEach((i) => group.set(i, k)));
  const good = list.map((h, i) => (h.is !== 'lm' && h.s && h.fit >= GOOD ? i : -1)).filter((i) => i >= 0);
  const around = (i: number): XZ | null => {
    for (const r of [NEAR, FAR]) {
      const l = good.filter((j) => group.get(j) !== group.get(i) && Math.hypot(at[j]![0] - at[i]![0], at[j]![1] - at[i]![1]) < r);
      if (l.length >= FEW) return median(l.map((j) => list[j]!.s!));
    }
    return null;
  };
  const want: { g: number[]; d: XZ; by: Offset['by'] }[] = [], listed: string[] = [], goes = new Map<number, XZ>();
  // (the houses first: the small ones ask how far theirs goes)
  const large = (g: number[]) => Math.max(...g.map((i) => list[i]!.area)), lone = (g: number[]) => large(g) <= SMALL;
  const house = (g: number[]): XZ | null => {
    if (!lone(g)) return null;
    let best = BY, s: XZ | null = null;
    for (const [j, to] of goes) if (!apart(boxOf(list[g[0]!]!.ring), boxOf(list[j]!.ring), BY)) { const d = ringsApart(list[g[0]!]!.ring, list[j]!.ring); if (d < best) { best = d; s = to; } }
    return s;
  };
  for (const g of [...groups.filter((q) => !lone(q)), ...groups.filter(lone)]) {
    if (g.some((i) => list[i]!.is)) continue;
    // the group's largest house speaks for it: the best measured, and what the others hang on
    const own = g.filter((i) => good.includes(i)).sort((a, b) => list[b]!.area - list[a]!.area)[0];
    const theirs = house(g) ?? around(g[0]!), mine = own === undefined ? null : list[own]!.s!;
    const far = mine && theirs && Math.hypot(mine[0] - theirs[0], mine[1] - theirs[1]), odd = far !== null && far > ODD && list[own!]!.fit < SURE;
    const s = mine && !odd ? mine : theirs;
    if (!s) { listed.push(`${list[g[0]!]!.id}: ${mine ? 'an odd fit' : 'no fit'} and too few neighbours, stays`); continue; }
    if (odd) listed.push(`${list[own!]!.id}: its own fit ${mine![0]},${mine![1]} is far from its neighbours' ${theirs![0]},${theirs![1]}: theirs`);
    if (!lone(g)) for (const i of g) if (list[i]!.area > SMALL) goes.set(i, s);
    let d: XZ = [s[0] - STREETS[0], s[1] - STREETS[1]];
    const l = size(d);
    if (l < LEAST) continue;
    if (l > MOST) { listed.push(`${list[g[0]!]!.id}: ${l.toFixed(1)} m, held at ${MOST}`); d = [(d[0] * MOST) / l, (d[1] * MOST) / l]; }
    want.push({ g, d, by: mine && !odd ? 'own' : 'near' });
  }
  // where each is to stand: the others are looked for there, not where the map has them
  const to = new Map<number, XZ>(want.flatMap(({ g, d }) => g.map((i) => [i, d] as const)));
  const by = (ring: readonly XZ[], d: XZ): XZ[] => ring.map(([x, z]) => [x + d[0], z + d[1]]);
  const box = list.map((h) => boxOf(h.ring)), wayBox = ways.map((w) => boxOf(w.pts));
  const moves: Offset[] = [];
  for (const { g, d, by: from } of want) {
    // how deep each of them lies in each thing it could meet, `k` of the way there
    const met = g.flatMap((i) => [
      ...list.flatMap((o, j) => (g.includes(j) || apart(box[i]!, box[j]!, 3 * MOST) ? [] : [{ what: o.id, may: o.is === 'lm' ? Math.min(BUILT_ON, narrow(o.ring) / 2) : 0, deep: (k: number) => deepIn(by(list[i]!.ring, [d[0] * k, d[1] * k]), by(o.ring, k ? to.get(j) ?? [0, 0] : [0, 0])) }])),
      ...ways.flatMap((w, j) => (apart(box[i]!, wayBox[j]!, 3 * MOST) || [w.pts[0]!, w.pts.at(-1)!].some((p) => near(list[i]!.ring, p)) ? [] : [{ what: w.name ?? 'a way', may: 0, deep: (k: number) => deepInWay(by(list[i]!.ring, [d[0] * k, d[1] * k]), w) }])),
    ]);
    const was = met.map((m) => m.deep(0));
    // no deeper in a street, a path or another house than the map has it: a shorter way, or none
    const k = [1, 0.75, 0.5, 0.25].find((q) => met.every((m, i) => m.deep(q) <= Math.max(m.may, was[i]! + 0.05)));
    const name = list[g[0]!]!.id, why = met.filter((m, i) => m.deep(1) > Math.max(m.may, was[i]! + 0.05)).map((m) => m.what).join(', ');
    if (k !== 1) listed.push(k ? `${name}: room for ${k * 100} % of ${size(d).toFixed(1)} m (${why})` : `${name}: no room to move ${size(d).toFixed(1)} m (${why}), stays`);
    for (const i of g) { if (k) to.set(i, [d[0] * k, d[1] * k]); else to.delete(i); }
    if (k) for (const i of g) moves.push({ id: list[i]!.id, d: [r2(d[0] * k), r2(d[1] * k)], by: from });
  }
  return { moves: moves.sort((a, b) => (a.id < b.id ? -1 : 1)), listed: listed.sort() };
}


/** Moves the outlines, and with each the ends of the drives, paths, hedges, fences and walls that meet it, and its doors. Those
 *  points are moved in place: the road graph goes by the nodes (`nodePos`), which share them with the ways. */
export function moveHouses(osm: OsmData, moves: readonly { id: string; d: XZ }[]): number {
  const by = new Map(moves.map((m) => [m.id, m.d]));
  const moved = osm.areas.filter((a) => a.tags.building && by.has(a.id)).map((a) => {
    const d = by.get(a.id)!, to = (r: XZ[]) => r.map(([x, z]): XZ => [r2(x + d[0]), r2(z + d[1])]);
    return { a, d, was: a.outer.map(([x, z]): XZ => [x, z]), box: boxOf(a.outer), outer: to(a.outer), holes: a.holes.map(to) };
  });
  for (const { a, outer, holes } of moved) { a.outer = outer; a.holes = holes; }
  const gone = new Set<XZ>();
  const follow = (p: XZ) => {
    if (gone.has(p)) return;
    let best = FASTENED, d: XZ | null = null;
    for (const m of moved) {
      if (apart([p[0], p[1], p[0], p[1]], m.box, FASTENED)) continue;
      const q = outsideDist(m.was, p[0], p[1]);
      if (q < best) { best = q; d = m.d; }
    }
    if (!d) return;
    gone.add(p);
    p[0] = r2(p[0] + d[0]); p[1] = r2(p[1] + d[1]);
  };
  // a node that several streets or paths share is a junction, and stays, also under a fence that ends there
  const uses = new Map<number, number>();
  for (const w of osm.ways) if (w.tags.highway) for (const n of new Set(w.nodes)) uses.set(n, (uses.get(n) ?? 0) + 1);
  for (const w of osm.ways) {
    if (w.closed || !(w.tags.highway || w.tags.barrier) || w.pts.length < 2) continue;
    for (const i of [0, w.pts.length - 1]) if ((uses.get(w.nodes[i]!) ?? 0) <= (w.tags.highway ? 1 : 0)) follow(w.pts[i]!);
  }
  for (const p of osm.points) if (p.tags.entrance || p.tags.door) follow(p.p);
  return moved.length;
}
