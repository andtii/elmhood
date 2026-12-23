// Same grid on either side of the worker boundary. Only wet cells need a cut.
import { conform } from '../ground/conform.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { cutQuads, side, type Poly } from '../ground/cut.ts';
import type { Brook } from '../water/streams.ts';

export type GroundGrid = { bedStart?: number; pos: Float32Array; uv: Float32Array; normals: Float32Array; shore: Float32Array; index: Uint16Array | Uint32Array };

export function groundGrid(c: { x: number; z: number }, cell: { heights: Float32Array; normals: Float32Array; shore: Float32Array },
    n: number, step: number, colourStep: number, colours: number, brook?: Brook): GroundGrid {
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pos[k * 3] = c.x + i * step; pos[k * 3 + 1] = cell.heights[k]!; pos[k * 3 + 2] = c.z + j * step;
        // a texel's middle at every colourStep (lightCell's colours are taken there)
        uv[k * 2] = ((i * step) / colourStep + 0.5) / colours; uv[k * 2 + 1] = ((j * step) / colourStep + 0.5) / colours;
    }
    // the same split as the tiles' terrain (sampleGrid): diagonal from (i, j) to (i+1, j+1)
    const index = new Uint16Array((n - 1) * (n - 1) * 6);
    let o = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, b = a + 1, cc = a + n, d = cc + 1;
        index[o++] = a; index[o++] = cc; index[o++] = d;
        index[o++] = a; index[o++] = d; index[o++] = b;
    }
    if (!brook) return { pos, uv, normals: cell.normals, shore: cell.shore, index };
    const grid = { origin: [c.x, c.z] as const, n, step, heights: cell.heights };
    const { of, idx, added, fillStart } = cutQuads(grid, [{ of: pos, each: 3 }, { of: uv, each: 2 },
        { of: cell.normals, each: 3 }, { of: cell.shore, each: 2 }], index, brook.cuts,
        (piece, i) => layBank(piece, brook, i));
    const vertices = Array.from(pos).concat(added);
    const mesh = conform(vertices, idx, fillStart);
    return { pos: Float32Array.from(vertices), uv: of[1]!, normals: of[2]!, shore: of[3]!, ...mesh };
}

// Return exactly the polygon removed from this triangle, in three strips.
// Keep the original UVs and lighting at the rim. Use distance to either edge
// for the drop, independent of how the adjacent triangle clipped its corners.
function layBank(piece: Poly, brook: Brook, i: number): Poly[] {
    const rim = brook.cuts[i]!, { bed, start, end } = brook.banks[i]!;
    const parts: Poly[] = [];
    let middle = piece;
    for (const k of [0, 2]) {
        const a = bed[k]!, b = bed[k + 1]!;
        parts.push(side(middle, a, b, 1));
        middle = side(middle, a, b, -1);
    }
    parts.push(middle);
    return parts.map((part, j) => part.map((p) => {
        const [x, y, z] = p as [number, number, number];
        const from = segDist(x, z, rim[0]!, rim[3]!), to = segDist(x, z, rim[1]!, rim[2]!);
        const t = from / Math.max(1e-8, from + to), depth = start + t * (end - start);
        const v = p.slice();
        let amount = 1;
        if (j < 2) {
            const k = 2 * j, a = rim[k]!, b = rim[k + 1]!;
            const outer = segDist(x, z, a, b), inner = segDist(x, z, bed[k]!, bed[k + 1]!);
            const width = Math.max(.01, outer + inner);
            amount = outer / width;
            const dx = b[0] - a[0], dz = b[1] - a[1];
            const tilt = 1.39 * depth * amount / (width * Math.max(.01, Math.hypot(dx, dz)));
            v[5] = v[5]! + dz * tilt; v[7] = v[7]! - dx * tilt;
        }
        v[1] = y - depth * 1.39 * amount;
        v[8] = (y - depth) * amount; v[9] = amount;
        return v;
    }));
}
