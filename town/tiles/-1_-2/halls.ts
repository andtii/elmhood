// Rooms you can walk into on this tile (read by the client's hall layer, apps/client/src/hall/):
// Lokstallarna, the old roundhouse, one hall per stall (each a convex quadrilateral inside the
// walls; the stalls are open to each other, so walking round the ring stays inside). First person
// inside, no rain, and a light under each stall's roof.
import type { GenTile } from '@elmhood/town-kit';
import { ring, inStall, stallFrame, STALLS, WALL_T, CEILING } from './buildings/w50059521/ring.ts';

export function halls(tile: GenTile) {
    const g = tile.buildings?.find((b) => b.id === 'w50059521');
    if (!g) return [];
    const r = ring(g);
    // before the middle one of its open doors (as arcade.ts has it): where a jump into the house ends up
    const way = stallFrame(r, 7), [x, z] = way.at(-6, 0), out = { x, z, yaw: way.yawOf(way.out[0], way.out[1]) };
    return Array.from({ length: STALLS }, (_, k) => {
        const f = stallFrame(r, k), t0 = WALL_T / f.depth, t1 = 1 - WALL_T / f.depth;
        return {
            id: `lokstallarna-${k + 1}`,
            name: 'Lokstallarna',
            floor: [inStall(r, k, 0, t0), inStall(r, k, 1, t0), inStall(r, k, 1, t1), inStall(r, k, 0, t1)],
            floorY: r.y0,
            ceilingY: r.y0 + CEILING,
            boards: [],
            doors: [],
            out,
        };
    });
}
