// Where Örkeneds kyrka's churchyard lies (plain data and pure functions):
// its walls, the outline the graves keep inside, the church they keep clear of, the paths they keep off.
// World x and z. OSM maps no churchyard here: the walls follow the roads round it (Tosthultsvägen on the
// north and west, Vilshultsvägen and the path along it on the south-west), the east side the footways.

import { placeChance } from '@elmhood/town-kit';

export type XZ = [number, number];
export type Path = { pts: XZ[]; width: number };

/** The church (buildings/w41841061): its box, a margin round it, and the tower's west door. */
export const CHURCH = { cx: 11325.1, cz: 17157.5, angle: 0.0046, x0: 11296.2, x1: 11354, z0: 17149.7, z1: 17165.3, door: [11296.2, 17157] as XZ };

/** The gate in the west wall, before the tower's door, and the gravel walk from it to the door. */
export const GATE: XZ = [11282.3, 17157];

/** The dry stone wall's runs: west, north, south-west. */
export const WALLS: XZ[][] = [
    [[11281, 17183], [11283, 17148]],
    [[11283, 17148], [11298, 17140], [11322, 17130.5], [11344, 17123], [11366, 17116]],
    [[11281, 17183], [11290, 17196], [11305, 17207], [11322, 17212], [11338, 17218], [11360, 17244]],
];

/** The churchyard's outline: the walls, and on the east the footways' line. */
export const YARD: XZ[] = [
    [11283, 17148], [11298, 17140], [11322, 17130.5], [11344, 17123], [11366, 17116],
    [11424, 17130], [11424, 17190], [11360, 17244],
    [11338, 17218], [11322, 17212], [11305, 17207], [11290, 17196], [11281, 17183],
];

/** Nothing stands nearer a path than this (m). */
export const CLEAR = 1;

export function inYard(x: number, z: number, ring: readonly XZ[] = YARD) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i]!, [xj, zj] = ring[j]!;
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
}

function toSegment(x: number, z: number, [ax, az]: XZ, [bx, bz]: XZ) {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    return Math.hypot(ax + dx * t - x, az + dz * t - z);
}

/** How far (x, z) is from the edge of the nearest path (m; negative on it). */
export function toPath(paths: readonly Path[], x: number, z: number) {
    let best = Infinity;
    for (const r of paths) for (let i = 1; i < r.pts.length; i++) best = Math.min(best, toSegment(x, z, r.pts[i - 1]!, r.pts[i]!) - r.width / 2);
    return best;
}

/** How far (x, z) is from the middle of the nearest wall (m). */
export function toWalls(x: number, z: number) {
    let best = Infinity;
    for (const run of WALLS) for (let i = 1; i < run.length; i++) best = Math.min(best, toSegment(x, z, run[i - 1]!, run[i]!));
    return best;
}

/** Where the gravestones stand: rows 4.2 m apart, a place every 1.8 m, inside the yard, 1.6 m from the
 *  walls, 3 m from the church, CLEAR from the paths (with the stone's bed before it), some places empty. */
export function graves(paths: readonly Path[]): XZ[] {
    const out: XZ[] = [];
    for (let z = 17120.3; z < 17246; z += 4.2) for (let x = 11284.1; x < 11424; x += 1.8) {
        if (!inYard(x, z) || toWalls(x, z) < 1.6) continue;
        if (x > CHURCH.x0 - 3 && x < CHURCH.x1 + 3 && z > CHURCH.z0 - 3 && z < CHURCH.z1 + 3) continue;
        if (toPath(paths, x, z) < CLEAR + 0.5 || toPath(paths, x, z + 1.1) < CLEAR + 0.5) continue;
        if (Math.abs(z - GATE[1]) < 2.5 && x < CHURCH.x0) continue;   // the walk from the gate
        if (placeChance(x, z, 7) < 0.3) continue;   // some places empty
        out.push([x, z]);
    }
    return out;
}
