// What the ground's surfaces are made of: the `surf` attribute's first number, which the ground's
// material (materials.ts) goes by.
export const SURF = { asphalt: 0, slabs: 1, gravel: 2, plain: 3, paint: 4, granite: 5, grass: 6, setts: 7, sedum: 8, ballast: 9,
    /** granite too, in stones a metre long by the first of its `tuv` */ kerb: 5.3 } as const;

/** Added to asphalt's number where the road is salted in winter (asphalt.ts isSalted): bare and wet between edges of snow (plough.ts). A part of
 *  one, so that it is asphalt all the same and eases into a street that isn't. */
export const SALTED = 0.3;

/** A corridor (segment and half width) where the terrain isn't drawn (a trench, an underpass). Its ends are round, so
 *  that those which follow each other meet in a bend, but for those that are `square`: where the trench itself ends. */
export type Cut = { a: [number, number]; b: [number, number]; hw: number; square?: { a?: boolean; b?: boolean } };

/** How far (x, z) is outside a cut (m; less than 0: in it). The terrain's shader (materials.ts) says the same. */
export function cutDist(c: Cut, x: number, z: number): number {
    const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = Math.hypot(dx, dz) || 1e-3;
    const s = ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / L, t = Math.max(0, Math.min(1, s / L));
    const d = Math.hypot(x - c.a[0] - dx * t, z - c.a[1] - dz * t) - c.hw;
    return Math.max(d, c.square?.a ? -s : d, c.square?.b ? s - L : d);
}
