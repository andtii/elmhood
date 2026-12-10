import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { TileWall } from './tile-wall.ts';

/** One wall per edge of a ring from footprintUV (each facing out), so a building's walls follow its footprint. */
export function ringWalls(m: MeshBuilder, f: LocalFrame, ring: [number, number][]) {
    return ring.map((p, i) => {
        const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
        return new TileWall(m, f, p[0], p[1], tu, tv, -tv, tu, L);
    });
}
