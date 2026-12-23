// Where a field meets a wood between the towns: no straight line of tall trees, but young birches, spruces and bushes that come out
// of it here and there, in thickets with gaps between; and out in some fields the stones that were cleared off them, in a heap with a
// young tree by it, as farms in Småland have. The map knows neither: a guess, by the place alone, so every client and every cell agrees. Pure.
import { hash01 } from './lightWork.ts';

/** One is tried so often (m); they come so far out from the wood; and a thicket or a gap is about so long. */
const STEP = 4, OUT = 9, THICKET = 27;
/** How thick it grows there, 0..1: evenly from one thicket to the next gap. */
function thick(x: number, z: number): number {
    const i = Math.floor(x / THICKET), j = Math.floor(z / THICKET), u = x / THICKET - i, v = z / THICKET - j, n = (a: number, b: number) => hash01(i + a, j + b, 71);
    return (n(0, 0) * (1 - u) + n(1, 0) * u) * (1 - v) + (n(0, 1) * (1 - u) + n(1, 1) * u) * v;
}

/** The young trees and bushes in the square of `size` m from (x0, z0): where, and how large (1: a grown one). `wood`: is it wood there;
 *  `free`: may one stand there, on open ground. */
export function woodEdge(x0: number, z0: number, size: number, wood: (x: number, z: number) => boolean, free: (x: number, z: number) => boolean): [x: number, z: number, scale: number][] {
    const out: [number, number, number][] = [];
    // (by whole steps of the world, so a cell's edge makes no difference)
    for (let j = Math.floor(z0 / STEP); j * STEP < z0 + size; j++) for (let i = Math.floor(x0 / STEP); i * STEP < x0 + size; i++) {
        const x = (i + 0.1 + 0.8 * hash01(i, j, 72)) * STEP, z = (j + 0.1 + 0.8 * hash01(i, j, 73)) * STEP;
        if (x < x0 || x >= x0 + size || z < z0 || z >= z0 + size) continue;
        const grows = (thick(x, z) - 0.32) * 2.2;
        if (grows <= 0 || hash01(i, j, 74) > grows || wood(x, z)) continue;
        // how far from the wood: the farther out the fewer and the smaller
        const d = [2.5, 5, 7, OUT].find((r) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => wood(x + r * Math.cos((k * Math.PI) / 4), z + r * Math.sin((k * Math.PI) / 4))));
        if (d === undefined || hash01(i, j, 75) > 1.25 - d / OUT || !free(x, z)) continue;
        out.push([x, z, (0.2 + 0.3 * hash01(i, j, 76)) * (1.15 - (0.5 * d) / OUT)]);
    }
    return out;
}

/** A heap of stones in a field: its middle, how far out it reaches (m), and how high it is. */
export type Cairn = { x: number; z: number; r: number; h: number };
/** One at most in a square with this side (m), in so many of them, and so far in from its edges, so a cell has all of its own. */
const FIELD = 125, CAIRNS = 0.3, IN = 9;
/** Those in the square of `size` m from (x0, z0). `free`: is it open field there. */
export function cairns(x0: number, z0: number, size: number, free: (x: number, z: number) => boolean): Cairn[] {
    const out: Cairn[] = [];
    for (let j = Math.round(z0 / FIELD); j * FIELD < z0 + size; j++) for (let i = Math.round(x0 / FIELD); i * FIELD < x0 + size; i++) {
        if (hash01(i, j, 77) > CAIRNS) continue;
        const r = 1.6 + 1.7 * hash01(i, j, 78), x = i * FIELD + IN + (FIELD - 2 * IN) * hash01(i, j, 79), z = j * FIELD + IN + (FIELD - 2 * IN) * hash01(i, j, 80);
        if ([0, 1, 2, 3, 4, 5, 6, 7].every((k) => free(x + (r + 2.5) * Math.cos((k * Math.PI) / 4), z + (r + 2.5) * Math.sin((k * Math.PI) / 4)))) out.push({ x, z, r, h: 0.55 + 0.16 * r + 0.25 * hash01(i, j, 81) });
    }
    return out;
}
/** The young trees by a heap: none, one or two, close by its foot where no plough comes. */
export function byCairn({ x, z, r }: Cairn): [x: number, z: number, scale: number][] {
    return [0, 1].filter((k) => hash01(x, z, 90 + k) < 0.55 - 0.25 * k).map((k) => { const a = 6.28 * hash01(x, z, 92 + k), o = r + 0.5; return [x + o * Math.cos(a), z + o * Math.sin(a), 0.24 + 0.24 * hash01(x, z, 94 + k)]; });
}
