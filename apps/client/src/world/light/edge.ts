// The edge of the ground there is: where nothing is loaded yet (a cell or tile on its way), at the
// region's end, where no far block is. A player on the ground doesn't step off it there: they wait
// at the edge until the ground ahead comes, and never fall through. Pure.

/** How far ahead (m) the ground must be there before a step is taken. */
export const EDGE_LOOK = 1.2;

/** May a player standing where the ground is `here` (null: none) move to where it is `ahead`? Not from
 *  ground onto none; anywhere when there is none underfoot (falling, flying, a jump landing). */
export const mayStep = (here: number | null, ahead: number | null) => here == null || ahead != null;

/** `v` (x, z) unless the ground EDGE_LOOK ahead of (x, z) along it is missing: then nothing. */
export function atEdge(heightAt: (x: number, z: number) => number | null, x: number, z: number, vx: number, vz: number): boolean {
    const l = Math.hypot(vx, vz);
    if (l < 1e-6) return false;
    return !mayStep(heightAt(x, z), heightAt(x + (vx / l) * EDGE_LOOK, z + (vz / l) * EDGE_LOOK));
}
