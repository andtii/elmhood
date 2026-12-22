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

/** The tile, its strips cut where they lead to a building that is `villa`. A strip's ring is its line by the pavement and then
 *  the line by the wall back again, a point to a point. A house over the tile's edge isn't known here: there it is as along
 *  the rest of the strip, or as at most of the street's houses that are. */
export function villaFronts<T extends Tile<{ footprint: XZ[] }>>(t: T, villa: (b: T['buildings'][number]) => boolean): T {
  const roads = new Map(t.roads.map((r) => [r.edge, r])), trade = t.areas.filter((a) => TRADE.has(a.kind)), inside = (l: Ring, [x, z]: XZ) => inRing(l.ring, x, z) && !l.holes?.some((o) => inRing(o, x, z));
  const mine = t.areas.filter((a) => a.kind === 'paved' && a.road && (!a.level || a.level === 'road') && !a.holes && a.ring.length % 2 === 0 && roads.get(a.road)?.paving !== 'slabs');
  if (!mine.length) return t;
  const houses = t.buildings.map((b) => {
    const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
    return { b, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
  });
  const streetOf = (a: Area) => roads.get(a.road!)?.name ?? a.road!.split(':')[0]!, votes = new Map<string, number>();
  /** Whether each point's house has a garden before it; undefined: no house here. */
  const known = new Map(mine.map((a) => [a, a.ring.slice(a.ring.length / 2).reverse().map((p) => {
    if (trade.some((l) => inside(l, p))) return false;
    const h = houses.find((o) => p[0] >= o.x0 && p[0] <= o.x1 && p[1] >= o.z0 && p[1] <= o.z1 && inRing(o.b.footprint, p[0], p[1]));
    return h && villa(h.b);
  })]));
  for (const [a, ks] of known) for (const k of ks) if (k !== undefined) votes.set(streetOf(a), (votes.get(streetOf(a)) ?? 0) + (k ? 1 : -1));
  let same = true;
  const areas = t.areas.flatMap((a) => {
    const ks = known.get(a);
    if (!ks) return [a];
    const n = ks.length, garden = ks.map((k, i) => {
      for (let d = 0; d < n; d++) { const o = ks[i - d] ?? ks[i + d]; if (o !== undefined) return o; }
      return (votes.get(streetOf(a)) ?? 0) >= 0;
    });
    if (!garden.includes(true)) return [a];
    same = false;
    const out: Area[] = [];
    for (let i = 0; i < n; i++) {
      if (garden[i]) continue;
      const from = i;
      while (i + 1 < n && !garden[i + 1]) i++;
      if (i > from) out.push({ ...a, id: `${a.id}:${from}`, ring: [...a.ring.slice(from, i + 1), ...a.ring.slice(2 * n - 1 - i, 2 * n - from)] });
    }
    return out;
  });
  return same ? t : { ...t, areas };
}
