// The paving from a street's pavement to the wall (frontage.ts) taken off before the villas: the map calls most of them just
// a building, so the pipeline paved up to them as to a shop. There it is garden, with the path and the drive the garden makes
// itself. The centre's streets (laid with slabs, pavements.ts), shops, works and flats keep their paving. Whoever reads a
// tile's areas does it by this, after pavementsOf; the data has the strips whole. Pure.
import { inRing } from './ring.ts';
import type { XZ } from './street.ts';

type Ring = { ring: XZ[]; holes?: XZ[][] };
type Area = Ring & { id?: string; kind: string; level?: string; road?: string };
type Tile<B> = { roads: { edge: string; name?: string; paving?: string }[]; areas: Area[]; buildings: B[] };
/** Land where a house is a shop, an office or a works sooner than a home. */
const TRADE = new Set(['commercial', 'retail', 'industrial']);

/** A strip's line by the pavement and its line by the wall, a point across from a point. Where the tile's edge cut it aslant one
 *  of them came out longer: the other's last point there stands for those it lacks. Undefined: too little is left of it to tell. */
export function stripLines(ring: readonly XZ[]): { kerb: XZ[]; wall: XZ[] } | undefined {
  const n = ring.length, half = n >> 1;
  if (n % 2 === 0) return { kerb: ring.slice(0, half), wall: ring.slice(half).reverse() };
  if (n < 7) return undefined;
  let best: { kerb: XZ[]; wall: XZ[] } | undefined, least = 0.35;
  for (let s = Math.max(2, half - 3); s <= Math.min(n - 2, half + 4); s++) for (const atEnd of [true, false]) {
    const kerb = ring.slice(0, s), wall = ring.slice(s).reverse(), short = kerb.length < wall.length ? kerb : wall, long = short === kerb ? wall : kerb;
    while (short.length < long.length) if (atEnd) short.push(short[short.length - 1]!); else short.unshift(short[0]!);
    // how far off straight across the pairs are, along the pavement
    let off = 0, many = 0;
    for (let i = 0; i + 1 < kerb.length; i++) {
      const k = kerb[i]!, q = kerb[i + 1]!, w = wall[i]!, l = Math.hypot(q[0] - k[0], q[1] - k[1]);
      if (!l) continue;
      many++; off += Math.abs((w[0] - k[0]) * (q[0] - k[0]) + (w[1] - k[1]) * (q[1] - k[1])) / l;
    }
    off /= many;
    if (off < least) { least = off; best = { kerb, wall }; }
  }
  return best;
}

/** The tile, its strips cut where they lead to a building that is `villa`. A strip's ring is its line by the pavement and then
 *  the line by the wall back again, a point to a point. A house over the tile's edge isn't known here: `over` is asked
 *  what a strip has there (its id, the point's place along the wall, the point); where that isn't known either it is as along the rest
 *  of the strip, or as at most of the street's houses that are. */
export function villaFronts<T extends Tile<{ footprint: XZ[] }>>(t: T, villa: (b: T['buildings'][number]) => boolean, over?: (id: string, i: number, p: XZ) => boolean | undefined): T {
  const roads = new Map(t.roads.map((r) => [r.edge, r])), trade = t.areas.filter((a) => TRADE.has(a.kind)), inside = (l: Ring, [x, z]: XZ) => inRing(l.ring, x, z) && !l.holes?.some((o) => inRing(o, x, z));
  const mine = t.areas.filter((a) => a.kind === 'paved' && a.road && (!a.level || a.level === 'road') && !a.holes && roads.get(a.road)?.paving !== 'slabs')
    // (a leftover paved as what lies beside it, gaps.ts, is no strip: with an odd number of points it can't be taken for one)
    .filter((a) => a.ring.length % 2 === 0 || /:[lr]\d+$/.test(a.id ?? '')).map((a) => { const lines = stripLines(a.ring); return { a, lines, wall: lines?.wall ?? a.ring }; });
  if (!mine.length) return t;
  const houses = t.buildings.map((b) => {
    const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
    return { b, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
  });
  const streetOf = (a: Area) => roads.get(a.road!)?.name ?? a.road!.split(':')[0]!, votes = new Map<string, number>();
  /** Whether each point's house has a garden before it; undefined: no house here. */
  const known = new Map(mine.map(({ a, wall }) => [a, wall.map((p, i) => {
    if (trade.some((l) => inside(l, p))) return false;
    const h = houses.find((o) => p[0] >= o.x0 && p[0] <= o.x1 && p[1] >= o.z0 && p[1] <= o.z1 && inRing(o.b.footprint, p[0], p[1]));
    return h ? villa(h.b) : over?.(a.id ?? '', i, p);
  })]));
  for (const [a, ks] of known) for (const k of ks) if (k !== undefined) votes.set(streetOf(a), (votes.get(streetOf(a)) ?? 0) + (k ? 1 : -1));
  const linesOf = new Map(mine.map((m) => [m.a, m]));
  let same = true;
  const areas = t.areas.flatMap((a) => {
    const ks = known.get(a);
    if (!ks) return [a];
    const n = ks.length, garden = ks.map((k, i) => {
      for (let d = 0; d < n; d++) { const o = ks[i - d] ?? ks[i + d]; if (o !== undefined) return o; }
      return (votes.get(streetOf(a)) ?? 0) >= 0;
    });
    const { lines } = linesOf.get(a)!;
    // (too little left of it to cut: it goes with what stands there, or stays)
    if (!garden.includes(true) || (!lines && garden.includes(false))) return [a];
    same = false;
    if (!lines) return [];
    const { kerb, wall } = lines;
    const out: Area[] = [];
    for (let i = 0; i < n; i++) {
      if (garden[i]) continue;
      const from = i;
      while (i + 1 < n && !garden[i + 1]) i++;
      if (i > from) out.push({ ...a, id: `${a.id}:${from}`, ring: [...kerb.slice(from, i + 1), ...wall.slice(from, i + 1).reverse()] });
    }
    return out;
  });
  return same ? t : { ...t, areas };
}
