// Landforms: ground the terrain model doesn't have, raised on purpose for play (pure, tested).
// Paradishöjden in Älmhult is a real hill west of Paradisskolan, but the 30 m terrain model
// smooths it almost flat there; the game wants a proper hill for sledding and mountain bikes.
// So it is added on top of the terrain model, taller than life, as the owner asked.
import type { Dem } from './dem.ts';

export type Landform = {
  name: string;
  /** the top, world x and z */
  x: number;
  z: number;
  /** how far the hill reaches from its top (m): beyond this nothing changes */
  r: number;
  /** how much higher the top stands than the ground under it was (m) */
  h: number;
};

export const LANDFORMS: Landform[] = [
  // across Norra Ringvägen from Paradisskolan; its foot stays 30 m short of the road and the
  // service road to the north-east. Steepest about 17°, so a bicycle can still ride it (18°).
  { name: 'Paradisbacken', x: -1690, z: -985, r: 150, h: 30 },
];

/** How much a landform raises the ground at (x, z): a smooth bump, flat at its foot and top. */
export function lift(f: Landform, x: number, z: number): number {
  const d = Math.hypot(x - f.x, z - f.z);
  if (d >= f.r) return 0;
  return f.h * 0.5 * (1 + Math.cos(Math.PI * d / f.r));
}

/** How much all landforms raise the ground at (x, z). */
export function landformLift(x: number, z: number, forms: Landform[] = LANDFORMS): number {
  let s = 0;
  for (const f of forms) s += lift(f, x, z);
  return s;
}

/** The landforms whose ground reaches into a rectangle. */
export function landformsIn(b: { minX: number; maxX: number; minZ: number; maxZ: number }, forms: Landform[] = LANDFORMS): Landform[] {
  return forms.filter((f) => {
    const dx = Math.max(b.minX - f.x, 0, f.x - b.maxX), dz = Math.max(b.minZ - f.z, 0, f.z - b.maxZ);
    return Math.hypot(dx, dz) < f.r;
  });
}

/** The terrain model with the landforms on it. */
export function withLandforms(dem: Dem, forms: Landform[] = LANDFORMS): Dem {
  if (!forms.length) return dem;
  return { ...dem, height: (x, z) => dem.height(x, z) + landformLift(x, z, forms) };
}
