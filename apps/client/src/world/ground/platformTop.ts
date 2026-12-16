// Where a railway platform's surface is: the pipeline writes each platform's top at its ring
// corners (rail top + 0.5, tools/pipeline rail.ts); pure, used by the commuters and tested.
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';

/** The platform surface height at (x, z) in tile t, from the pipeline's corner tops (interpolated
 *  along the nearest ring edge), or null outside its platforms / for tiles without tops. */
export function platformTopIn(t: GenTile, x: number, z: number): number | null {
    for (const a of t.areas) {
        if (a.kind !== 'platform' || !a.top || a.top.length !== a.ring.length || !inRing(a.ring, x, z)) continue;
        let best = Infinity, y = a.top[0];
        for (let k = 0; k < a.ring.length; k++) {
            const k1 = (k + 1) % a.ring.length, p = a.ring[k], q = a.ring[k1];
            const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz || 1e-9;
            const u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L2));
            const d = Math.hypot(p[0] + dx * u - x, p[1] + dz * u - z);
            if (d < best) { best = d; y = a.top[k] + (a.top[k1] - a.top[k]) * u; }
        }
        return y;
    }
    return null;
}
