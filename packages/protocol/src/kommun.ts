// Älmhults kommun's border (town/kommun.gen.json, made by tools/pipeline/src/build-kommun.ts): what the
// file holds, and whether a place lies inside. Pure, tested (kommun.test.ts).

export type Kommun = {
    note: string;
    sources: string[];
    name: string;
    /** what the rings reach, in world metres */
    minX: number; minZ: number; maxX: number; maxZ: number;
    /** closed rings [x, z, x, z, …] in whole world metres, the first point not repeated at the end;
     *  a place is inside when it is inside an odd number of them (a hole is a ring in a ring) */
    rings: number[][];
};

/** Is the place (x, z), in world metres, in the kommun? */
export function inKommun(k: Pick<Kommun, 'rings'>, x: number, z: number): boolean {
    let inside = false;
    for (const r of k.rings) {
        for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
            const xi = r[i]!, zi = r[i + 1]!, xj = r[j]!, zj = r[j + 1]!;
            if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
    }
    return inside;
}

/** How far the place (x, z) lies outside the kommun (m to its border); 0 inside it. */
export function outsideBy(k: Pick<Kommun, 'rings'>, x: number, z: number): number {
    if (inKommun(k, x, z)) return 0;
    let best = Infinity;
    for (const r of k.rings) {
        for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
            const ax = r[j]!, az = r[j + 1]!, dx = r[i]! - ax, dz = r[i + 1]! - az, l = dx * dx + dz * dz;
            const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
            const ex = ax + t * dx - x, ez = az + t * dz - z, d = ex * ex + ez * ez;
            if (d < best) best = d;
        }
    }
    return Math.sqrt(best);
}

/** The game's world is the kommun. What is drawn past its border is scenery, and ends this far (m) beyond it:
 *  the ground near by with its roads, the houses on it, and the railway (trains run out of sight there). */
export const BEYOND = { ground: 500, roads: 600, houses: 300, line: 3000 } as const;
