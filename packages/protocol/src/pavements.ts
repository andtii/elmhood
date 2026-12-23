// The streets' pavements as they are: of what, on which side, or none at all. What somebody has seen (pavementsSeen.ts) is
// written on a tile's roads in the map's own words (`sidewalk`), with what the map has no word for beside it, so whoever
// goes by streetEdges follows: the drawing, the hedges, the bins, the walkers' network, the audit. Whoever reads the tiles'
// or a town's roads does it by this, before the paths and the hedges; the data has the map's. Pure.
import { nearestOnSeg, lineDist } from './segment.ts';
import { STREET, type XZ } from './street.ts';
import { PAVEMENTS_SEEN } from './pavementsSeen.ts';
import { STREETS_NARROW } from './streetsNarrow.ts';

export type Compass = 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';
export type Paving = 'asphalt' | 'slabs' | 'setts';
/** `town`: its key ('almhult', 'dio' …). By its `street`'s name, or the map's `way` for one without. `sides`: where the pavements
 *  are, [] for none (left out: as the map says). `kerb` false: the asphalt just ends where no pavement lies beside it. `width`: how wide the asphalt is (m; it is
 *  only drawn so: the cars go where they went, so not under NARROW where they drive both ways). `near`: only the pieces of it whose middle
 *  is within r m of (x, z); such a line goes before the street's own. `seen`: when. */
export type SeenPavement = { town: string; street?: string; way?: string; sides?: Compass[]; of?: Paving; kerb?: false; width?: number; near?: [x: number, z: number, r: number]; seen: string };

/** A home street is drawn at least so wide where cars meet: they drive 2.5 m out from its middle (packages/traffic). */
export const NARROW = 5.2;
/** Is a street's width only our guess, two lanes of 3.25 m? */
export const GUESSED = Object.assign((r: { kind: string; width: number }) => r.width === GUESSED.width && (r.kind === 'residential' || r.kind === 'unclassified'), { width: 6.5 });

type Road = { kind: string; width: number; pts: XZ[]; edge?: string; id?: string; name?: string; sidewalk?: string; h?: number[]; line?: Line };
/** A whole street's first point, its last and its middle, on a piece of it that would say other of its pavement by itself (tools/scripts/wholeStreets.ts). */
export type Line = readonly [XZ, XZ, XZ];
export type Paved = { kerb?: false; paving?: Paving };

const DIR: Record<Compass, XZ> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1] };

/** Which sides of a line these are, as the map says it: by the way it runs from its one end to the other. */
export function sidewalkOf(pts: readonly XZ[], sides: readonly Compass[]): 'both' | 'left' | 'right' | 'no' {
  const a = pts[0]!, b = pts[pts.length - 1]!, right: XZ = [a[1] - b[1], b[0] - a[0]];
  const on = sides.map((s) => DIR[s][0] * right[0] + DIR[s][1] * right[1] >= 0);
  return !on.length ? 'no' : on.includes(true) ? (on.includes(false) ? 'both' : 'right') : 'left';
}

export function midOf(pts: readonly XZ[]): XZ {
  let left = pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0) / 2;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l >= left && l > 0) return [a[0] + (b[0] - a[0]) * left / l, a[1] + (b[1] - a[1]) * left / l];
    left -= l;
  }
  return pts[0]!;
}

/** A town's roads (`town`: its key, '' for Älmhult) as they have been seen; those nobody has seen are the very same. */
export function pavementsOn<R extends Road>(town: string, roads: readonly R[], drives: ReadonlySet<string>, seen: readonly SeenPavement[] = PAVEMENTS_SEEN): (R & Paved)[] {
  const mine = seen.filter((s) => s.town === (town || 'almhult'));
  const key = town || 'almhult', narrow = (r: R): R => (GUESSED(r) && !r.h && STREETS_NARROW.has(`${key} ${r.name ?? (r.edge ?? r.id ?? '').split(':')[0]}`) ? { ...r, width: NARROW } : r);
  return roads.map((road) => {
    const r = narrow(road);
    if (!drives.has(r.kind) || r.pts.length < 2) return r;
    const way = (r.edge ?? r.id ?? '').split(':')[0], lines = mine.filter((s) => (s.way ? s.way === way : s.street === r.name));
    if (!lines.length) return r;
    const [from, to, mid] = r.line ?? [r.pts[0]!, r.pts[r.pts.length - 1]!, midOf(r.pts)], s = lines.find((l) => l.near && Math.hypot(l.near[0] - mid[0], l.near[1] - mid[1]) <= l.near[2]) ?? lines.find((l) => !l.near);
    if (!s) return r;
    return { ...r, ...(s.sides ? { sidewalk: sidewalkOf([from, to], s.sides) } : {}), ...(s.kerb === false ? { kerb: false as const } : {}), ...(s.of ? { paving: s.of } : {}), ...(s.width ? { width: s.width } : {}) };
  });
}

type Area = { id?: string; kind: string; ring: XZ[]; level?: string; road?: string; surface?: string };
/** A bus stop without a pavement keeps so much of one to wait on (m along the street, m across). */
const WAIT = { long: 10, deep: 1.8, reach: 6 };

/** A tile with its streets' pavements as they have been seen. Where one goes, the paved strip between it and the houses goes
 *  too, but a bus stop keeps a place to wait. */
export function pavementsOf<T extends { roads: Road[]; areas: Area[]; props: readonly { id: string; kind: string; p: XZ }[] }>(town: string, t: T, drives: ReadonlySet<string>, seen?: readonly SeenPavement[]): T {
  const roads = pavementsOn(town, t.roads, drives, seen);
  const bare = roads.filter((r, i) => r.sidewalk !== t.roads[i]!.sidewalk && r.sidewalk !== 'both'), by = new Map(bare.map((r) => [r.edge!, r]));
  if (!bare.length) return { ...t, roads };
  const sideOf = (r: Road, x: number, z: number): 'left' | 'right' => {
    let d = Infinity, side: 'left' | 'right' = 'right';
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1]!, r.pts[i]!], n = nearestOnSeg(x, z, a, b);
      if (n.d < d) { d = n.d; side = (b[0] - a[0]) * (z - n.q[1]) - (b[1] - a[1]) * (x - n.q[0]) > 0 ? 'right' : 'left'; }
    }
    return side;
  };
  const gone = (r: Road, x: number, z: number) => r.sidewalk !== sideOf(r, x, z);
  const areas = t.areas.filter((a) => {
    const r = a.kind === 'paved' && !a.level && a.road ? by.get(a.road) : undefined;
    if (!r) return true;
    const n = a.ring.length, x = a.ring.reduce((s, p) => s + p[0], 0) / n, z = a.ring.reduce((s, p) => s + p[1], 0) / n;
    return !gone(r, x, z);
  });
  for (const p of t.props) {
    if (p.kind !== 'bus_stop') continue;
    const [x, z] = p.p;
    const r = bare.filter((o) => !o.h).map((o) => ({ o, d: lineDist(o.pts, x, z) })).sort((a, b) => a.d - b.d)[0];
    if (!r || r.d > r.o.width / 2 + WAIT.reach || !gone(r.o, x, z)) continue;
    let d = Infinity, q: XZ = [x, z], way: XZ = [1, 0];
    for (let i = 1; i < r.o.pts.length; i++) {
      const [a, b] = [r.o.pts[i - 1]!, r.o.pts[i]!], n = nearestOnSeg(x, z, a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (n.d < d && l > 0) { d = n.d; q = n.q; way = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
    }
    const s = sideOf(r.o, x, z) === 'right' ? 1 : -1, out: XZ = [-way[1] * s, way[0] * s], from = r.o.width / 2 + STREET.kerb, h = WAIT.long / 2;
    const at = (u: number, v: number): XZ => [q[0] + way[0] * u + out[0] * v, q[1] + way[1] * u + out[1] * v];
    areas.push({ id: `${p.id}:wait`, kind: 'paved', road: r.o.edge, ring: [at(-h, from), at(h, from), at(h, from + WAIT.deep), at(-h, from + WAIT.deep)] } as Area);
  }
  return { ...t, roads, areas };
}
