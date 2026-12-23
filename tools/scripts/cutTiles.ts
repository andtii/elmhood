// What is laid out for the whole town, cut at the tiles' edges: a line in its pieces, a ring in what lies in each tile. Pure.
import { clipU } from '../../packages/town-kit/src/parts/clip-u.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';

type XZ = [number, number];

/** Where a line crosses the tiles' edges, as its pieces with the tile each lies in. */
export function piecesOf(a: XZ, b: XZ): { a: XZ; b: XZ; tile: string }[] {
    const at = ([0, 1] as const).flatMap((k) => { const [p, q] = [a[k], b[k]].sort((m, n) => m - n) as XZ; return Array.from({ length: Math.max(0, Math.floor(q / 250) - Math.ceil(p / 250) + 1) }, (_, i) => ((Math.ceil(p / 250) + i) * 250 - a[k]) / (b[k] - a[k] || 1)); }).filter((u) => u > 1e-4 && u < 1 - 1e-4).sort((m, n) => m - n);
    const on = (u: number): XZ => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    return [0, ...at].map((u, i) => { const e = at[i] ?? 1, [x, z] = on((u + e) / 2); return { a: u ? on(u) : a, b: e < 1 ? on(e) : b, tile: tileId(Math.floor(x / 250), Math.floor(-z / 250)) }; });
}

/** What of a ring lies in each tile it reaches. */
export function ringsOf(ring: readonly XZ[]): { ring: XZ[]; tile: string }[] {
    const cells = (k: 0 | 1) => { const l = ring.map((p) => p[k]), from = Math.floor(Math.min(...l) / 250); return Array.from({ length: Math.ceil(Math.max(...l) / 250) - from }, (_, i) => from + i); }, turned = (r: XZ[]): XZ[] => r.map(([x, z]) => [z, x]);
    return cells(0).flatMap((i) => cells(1).flatMap((j) => { const r = turned(clipU(turned(clipU([...ring], i * 250, (i + 1) * 250)), j * 250, (j + 1) * 250)); return r.length > 2 ? [{ ring: r, tile: tileId(i, -(j + 1)) }] : []; }));
}
