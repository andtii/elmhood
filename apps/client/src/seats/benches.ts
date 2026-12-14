// The street's benches as seats (seats/): every bench in the tiles' props (OpenStreetMap's, drawn by
// world/props/furniture.ts) has three places along it, each named 'room/bench-<prop id>/<n>'.
// Pure, tested.
import type { NamedSeat } from './types.ts';

type Prop = { id: string; kind: string; p: [number, number]; a?: number; y?: number; top?: number };

/** The bench's seat top above the ground (furniture.ts draws it so), its places along it (m). */
export const BENCH_H = 0.46, BENCH_PLACES = [-0.55, 0, 0.55];

/** The seats of the benches among `props` within `reach` of (x, z); `ground` gives a bench's foot where it stands on the terrain. */
export function benchSeats(props: readonly Prop[], x: number, z: number, reach: number, ground: (x: number, z: number) => number | null): NamedSeat[] {
    const out: NamedSeat[] = [];
    for (const p of props) {
        if (p.kind !== 'bench' || Math.hypot(p.p[0] - x, p.p[1] - z) > reach) continue;
        // on a bridge, on a pavement (world/ground/tops.ts), or on the ground
        const a = p.a ?? 0, y = p.y ?? p.top ?? ground(p.p[0], p.p[1]);
        if (y == null) continue;
        // the bench's front looks along its local +z: (sin a, cos a) in the world
        const c = Math.cos(a), s = Math.sin(a);
        BENCH_PLACES.forEach((u, i) => {
            out.push({ key: `room/bench-${p.id}/${i}`, x: p.p[0] + u * c + 0.02 * s, z: p.p[1] - u * s + 0.02 * c, y, h: BENCH_H, yaw: a + Math.PI });
        });
    }
    return out;
}
