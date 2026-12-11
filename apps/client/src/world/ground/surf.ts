// What the ground's surfaces are made of: the `surf` attribute's first number, which the ground's
// material (materials.ts) goes by.
export const SURF = { asphalt: 0, slabs: 1, gravel: 2, plain: 3, paint: 4, granite: 5, grass: 6, setts: 7, sedum: 8 } as const;

/** A corridor (segment and half width) where the terrain isn't drawn (a trench, an underpass). */
export type Cut = { a: [number, number]; b: [number, number]; hw: number };
