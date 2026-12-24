// A bicycle stand by a wall: the map gives its middle and which way it faces, not that the bicycles in it are 1.7 m long. Where one of
// them would stand in a wall, a fence, a hedge or a house the stand is moved aside, no farther than it takes. Pure (tools/scripts/loadtown.ts reads it too).
import { inRing, segSegDist } from '@elmhood/protocol';
import { halfThick } from '../../../../packages/protocol/src/barriersOff.ts';
import type { GenTile, XZ } from '@elmhood/town-kit';
import type { Slot } from './store.ts';

/** From a bicycle's middle to the end of its wheel and a little more, and how far its handlebars reach out to a side (m). */
export const BIKE_HALF = 0.91, BARS = 0.28;
/** How far a stand is moved at the most, and in what steps (m). Farther than that it is some other stand's place. */
const MOST = 3, STEP = 0.1;

type Solid = Pick<GenTile, 'buildings' | 'barriers'>;

/** Whether a bicycle at (x, z) facing `a` stands clear of what is solid. */
export function standsClear(t: Solid, x: number, z: number, a: number): boolean {
    const l = BIKE_HALF - BARS, dx = Math.sin(a) * l, dz = Math.cos(a) * l, p: XZ = [x - dx, z - dz], q: XZ = [x + dx, z + dz];
    const near = (pts: readonly XZ[], ring: boolean, d: number) => pts.some((c, i) => (ring || i + 1 < pts.length) && segSegDist(p, q, c, pts[(i + 1) % pts.length]!) < d);
    return !(t.barriers ?? []).some((b) => near(b.pts, false, BARS + halfThick(b)))
        // (a roof on posts is what a stand may well be under)
        && !t.buildings.some((b) => b.kind !== 'roof' && (inRing(b.footprint, x, z) || near(b.footprint, true, BARS)));
}

/** Where a stand at `p` facing `a` goes so that all its places are clear: the nearest such place before or behind it, then along it. `slots`: its places. */
export function movedAside(t: Solid, p: XZ, a: number, slots: (p: XZ, a: number) => Slot[]): XZ {
    const free = (q: XZ) => slots(q, a).every((s) => standsClear(t, s.x, s.z, a));
    if (free(p)) return p;
    for (let d = STEP; d <= MOST; d += STEP) for (const [across, along] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
        const q: XZ = [p[0] + Math.sin(a) * across + Math.cos(a) * along, p[1] + Math.cos(a) * across - Math.sin(a) * along];
        if (free(q)) return q;
    }
    return p;
}
