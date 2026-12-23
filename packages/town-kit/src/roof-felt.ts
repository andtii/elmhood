// A flat roof's felt: laid in strips a metre wide along the building's longest wall, each lapping the one beside it, pale where water
// has stood. The material draws it (FacadeStyle.Felt); here is only how it lies on an outline. Pure.
import type { Color } from 'three';
import { FacadeStyle } from './facade.ts';
import type { FacadeVertex } from './mesh-builder.ts';

/** Smaller than this (m²) it is no roof with strips: a canopy, a landing. */
const LEAST = 14;

/** Where a corner (x, z) of `ring` lies on its felt, or null: too small, or of a colour felt hasn't (copper, a painted deck). */
export function feltOn(ring: readonly (readonly [number, number])[], colour: Color): ((x: number, z: number) => FacadeVertex) | null {
  const most = Math.max(colour.r, colour.g, colour.b);
  if (most - Math.min(colour.r, colour.g, colour.b) > 0.35 * most) return null;
  let area = 0, long = 0, dx = 1, dz = 0, ox = 0, oz = 0;
  ring.forEach(([x, z], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!, L = Math.hypot(bx - x, bz - z);
    area += (x * bz - bx * z) / 2;
    if (L > long + 0.01) { long = L; dx = (bx - x) / L; dz = (bz - z) / L; ox = x; oz = z; }
  });
  if (Math.abs(area) < LEAST) return null;
  // (a number of its own, from where it is: no two roofs begin alike)
  const seed = Math.abs(Math.round(ox * 3.1 + oz * 5.7)) % 89;
  return (x, z) => [(x - ox) * dx + (z - oz) * dz, (z - oz) * dx - (x - ox) * dz, 0, 0, FacadeStyle.Felt, 0, 0, seed];
}
