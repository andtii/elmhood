// Same grid on either side of the worker boundary. Only wet cells need a cut.
import { conform } from '../ground/conform.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { cutQuads, side, type Poly } from '../ground/cut.ts';
import type { Brook } from '../water/streams.ts';

export type GroundGrid = { bedStart?: number; drawn?: number; pos: Float32Array; uv: Float32Array; normals: Float32Array; shore: Float32Array; index: Uint16Array | Uint32Array };

/** Render a separate index so view sorting cannot change the collider or
 * the bed used by walkers. Only omit faces wholly inside the opaque ribbon.
 * Keep the tapered ends where the bed rises through the water. */
export function exposedGround({ index, drawn }: GroundGrid) {
    return drawn == null ? index : index.slice(0, drawn);
}

export function groundGrid(c: { x: number; z: number }, cell: { heights: Float32Array; normals: Float32Array; shore: Float32Array },
    n: number, step: number, colourStep: number, colours: number, brook?: Brook): GroundGrid {
    // A cut on the far side can split an edge right here. Work one square
    // past the cell and keep only the triangles on our side after joining.
    const pad = brook ? 1 : 0, width = n + 2 * pad, count = width * width;
    const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    const normals = brook ? new Float32Array(count * 3) : cell.normals;
    const shore = brook ? new Float32Array(count * 2) : cell.shore;
    if (brook) { normals.set(cell.normals); shore.set(cell.shore); }
    // Keep the original grid first, then the temporary border.
    const ids = brook ? new Uint16Array(count) : null;
    let extra = n * n;
    for (let j = -pad; j < n + pad; j++) for (let i = -pad; i < n + pad; i++) {
        const outside = i < 0 || j < 0 || i >= n || j >= n;
        const k = outside ? extra++ : j * n + i;
        if (ids) ids[(j + pad) * width + i + pad] = k;
        const nearest = outside ? Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i)) : k;
        pos[k * 3] = c.x + i * step; pos[k * 3 + 1] = cell.heights[nearest]!; pos[k * 3 + 2] = c.z + j * step;
        // a texel's middle at every colourStep (lightCell's colours are taken there)
        uv[k * 2] = ((i * step) / colourStep + 0.5) / colours; uv[k * 2 + 1] = ((j * step) / colourStep + 0.5) / colours;
    }
    // the same split as the tiles' terrain (sampleGrid): diagonal from (i, j) to (i+1, j+1)
    const index = new Uint16Array((width - 1) * (width - 1) * 6);
    let o = 0;
    for (let j = 0; j < width - 1; j++) for (let i = 0; i < width - 1; i++) {
        const h = j * width + i;
        const a = ids?.[h] ?? h, b = ids?.[h + 1] ?? a + 1, cc = ids?.[h + width] ?? a + width, d = ids?.[h + width + 1] ?? cc + 1;
        index[o++] = a; index[o++] = cc; index[o++] = d;
        index[o++] = a; index[o++] = d; index[o++] = b;
    }
    if (!brook) return { pos, uv, normals: cell.normals, shore: cell.shore, index };
    const grid = { origin: [c.x - step, c.z - step] as const, n: width, step, heights: cell.heights };
    const { of, idx, added, fillStart } = cutQuads(grid, [{ of: pos, each: 3 }, { of: uv, each: 2 },
        { of: normals, each: 3 }, { of: shore, each: 2 }], index, brook.cuts,
        (piece, i) => layBank(piece, brook, i));
    const vertices = Array.from(pos).concat(added);
    const x1 = c.x + (n - 1) * step, z1 = c.z + (n - 1) * step;
    const wet = of[3]!;
    const mesh = conform(vertices, idx, fillStart, step,
        (x, z) => x >= c.x - 1e-7 && x <= x1 + 1e-7 && z >= c.z - 1e-7 && z <= z1 + 1e-7,
        (v) => wet[v * 2 + 1] === 1 && wet[v * 2]! > vertices[v * 3 + 1]! + .02);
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
