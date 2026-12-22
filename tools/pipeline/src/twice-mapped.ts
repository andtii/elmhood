// A building OpenStreetMap has twice: two outlines one on the other, drawn at different times. Both would stand there,
// roof in roof. One is left out. Pure, tested.
import { signedArea, type XZ } from './osm.ts';
import { Rings, shared } from './lm-houses.ts';

/** So much of the larger one (0..1) lies in both: one building. */
export const SAME = 0.85;

/** The ids of those left out: of two alike the first by id stays, but never one drawn by hand (`hand`). A roof may well stand over a house. */
export function twiceMapped(list: readonly { id: string; kind: string; footprint: XZ[] }[], hand: (id: string) => boolean = () => false): Set<string> {
  const out = new Set<string>(), solid = list.filter((b) => b.kind !== 'roof' && b.kind !== 'carport').sort((p, q) => Number(hand(q.id)) - Number(hand(p.id)) || (p.id < q.id ? -1 : 1));
  const of = new Map(solid.map((b, i) => [b.footprint, i])), rings = new Rings(solid.map((b) => b.footprint)), area = (r: XZ[]) => Math.abs(signedArea(r));
  solid.forEach((b, i) => {
    if (out.has(b.id)) return;
    for (const r of rings.near(b.footprint)) {
      const j = of.get(r)!;
      if (j > i && !hand(solid[j].id) && shared(b.footprint, r) > SAME * Math.max(area(b.footprint), area(r))) out.add(solid[j].id);
    }
  });
  return out;
}
