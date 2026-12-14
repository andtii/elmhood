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
