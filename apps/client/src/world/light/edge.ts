// The edge of the ground there is: where nothing is loaded yet (a cell or tile on its way), at the
// region's end, where no far block is. A player on the ground doesn't step off it there: they wait
// at the edge until the ground ahead comes, and never fall through. Pure.

/** How far ahead (m) the ground must be there before a step is taken. */
export const EDGE_LOOK = 1.2;

/** May a player standing where the ground is `here` (null: none) move to where it is `ahead`? Not from
 *  ground onto none; anywhere when there is none underfoot (falling, flying, a jump landing). */
export const mayStep = (here: number | null, ahead: number | null) => here == null || ahead != null;

/** Is the ground EDGE_LOOK ahead of (x, z) along (vx, vz) missing, or `closed` (a lake), while there is ground
 *  underfoot? Then the step isn't taken. */
export function atEdge(heightAt: (x: number, z: number) => number | null, x: number, z: number, vx: number, vz: number,
    closed: (x: number, z: number) => boolean = () => false): boolean {
    const l = Math.hypot(vx, vz);
    if (l < 1e-6) return false;
    const ax = x + (vx / l) * EDGE_LOOK, az = z + (vz / l) * EDGE_LOOK, here = heightAt(x, z);
    // already in it (a jump landed there): walking out is never stopped
    if (closed(x, z)) return false;
    return !mayStep(here, closed(ax, az) ? null : heightAt(ax, az));
}
