// The height of a square grid of samples (a tile's terrain, a light cell's ground), between its samples as its mesh
// is drawn: each square is two triangles, split along the diagonal from (i, j) to (i + 1, j + 1). Imported by its path
// too (a worker, the tools), so it stands on its own.

/** The height at (u, v), 0..1 each, in a square with the corners a (0, 0), b (1, 0), c (0, 1) and d (1, 1). */
export function onSplit(a: number, b: number, c: number, d: number, u: number, v: number): number {
    return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
}

/** The height at world (x, z) of the `n` × `n` samples `h` (row by row, the first at (x0, z0), `step` metres apart);
 *  outside the grid its edge's. */
export function gridHeight(h: ArrayLike<number>, n: number, step: number, x0: number, z0: number, x: number, z: number): number {
    const fx = Math.min(Math.max((x - x0) / step, 0), n - 1.0001), fz = Math.min(Math.max((z - z0) / step, 0), n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), k = j * n + i;
    return onSplit(h[k]!, h[k + 1]!, h[k + n]!, h[k + n + 1]!, fx - i, fz - j);
}

/** The same of a grid as a tile's data has it (`terrain[0]`). */
export const sampleGrid = (g: { step: number; n: number; origin: readonly [number, number]; heights: ArrayLike<number> }, x: number, z: number): number =>
    gridHeight(g.heights, g.n, g.step, g.origin[0], g.origin[1], x, z);
