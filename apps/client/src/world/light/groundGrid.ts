// Same grid on either side of the worker boundary. Only wet cells need a cut.
import { cutQuads } from '../ground/cut.ts';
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
    const grid = { origin: [c.x, c.z] as XZ, n, step, heights: cell.heights };
    const { of, idx } = cutQuads(grid, [{ of: pos, each: 3 }, { of: uv, each: 2 },
        { of: cell.normals, each: 3 }, { of: cell.shore, each: 2 }], index, brook.cuts);
    // Continue the very same map and grain down the slope. The last few
    // centimetres meet the same wet sand and gravel as a lake's shore.
    const { banks } = brook, base = of[0]!.length / 3, bedStart = idx.length;
    const join = (a: Float32Array, b: number[]) => {
        const both = new Float32Array(a.length + b.length);
        both.set(a); both.set(b, a.length);
        return both;
    };
    const coords: number[] = [];
    for (let k = 0; k < banks.pos.length; k += 3) {
        coords.push(((banks.pos[k]! - c.x) / colourStep + .5) / colours, ((banks.pos[k + 2]! - c.z) / colourStep + .5) / colours);
    }
    for (const i of banks.idx) idx.push(base + i);
    return { pos: join(of[0]!, banks.pos), uv: join(of[1]!, coords), normals: join(of[2]!, banks.nor),
        shore: join(of[3]!, banks.shore), index: Uint32Array.from(idx), bedStart };
}
