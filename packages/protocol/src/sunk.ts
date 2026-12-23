// Where the ground is dug out: a drive that goes down to a garage in a house's cellar. The samples of a tile's ground lie 5 m apart, too far for that, so
// what is dug is said beside them, and whoever asks how high the ground is (pastEdge.ts `sampleGrid`) gets the height down there. Pure; the tile worker uses it too.

type XZ = [number, number];
/** One drive down: from the middle of its lower end, before the door, to where it comes up to the ground by the street; `w` metres wide, level at `foot` for its
 *  first `level` metres, then evenly up to the ground at `b`, `top`: at its right corner and its left one, as seen from below. */
export type Sunk = { a: XZ; b: XZ; w: number; foot: number; level: number; top: readonly [number, number] };

/** Where (x, z) is in it: metres up along it, and across it from its middle (over 0: to its left as seen from below), and how long it is. */
export function inSunk(d: Pick<Sunk, 'a' | 'b'>, x: number, z: number): { s: number; t: number; L: number } {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], L = Math.sqrt(dx * dx + dz * dz) || 1, px = x - d.a[0], pz = z - d.a[1];
    return { s: (px * dx + pz * dz) / L, t: (px * dz - pz * dx) / L, L };
}
/** The place `s` metres up along it and `t` across. */
export function onSunk(d: Pick<Sunk, 'a' | 'b'>, s: number, t: number): XZ {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], L = Math.sqrt(dx * dx + dz * dz) || 1;
    return [d.a[0] + (dx * s + dz * t) / L, d.a[1] + (dz * s - dx * t) / L];
}
/** How high its floor lies there. */
export function floorAt(d: Sunk, s: number, t: number, L: number): number {
    const k = Math.min(1, Math.max(0, (s - d.level) / (L - d.level))), left = Math.min(1, Math.max(0, t / d.w + 0.5));
    return d.foot + (d.top[0] + (d.top[1] - d.top[0]) * left - d.foot) * k;
}
/** The height at (x, z) down in one of them; undefined beside them all. */
export function sunkAt(list: readonly Sunk[], x: number, z: number): number | undefined {
    for (const d of list) {
        const { s, t, L } = inSunk(d, x, z);
        if (s >= 0 && s <= L && t >= -d.w / 2 && t <= d.w / 2) return floorAt(d, s, t, L);
    }
    return undefined;
}
