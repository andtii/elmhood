// Where a wood's undergrowth stands (undergrowth.ts draws it): round the forest's trees, blueberry where the ground is
// painted with it (town-kit's open-ground.ts). By the place alone. Pure, no three.js.
import { berriesAt } from '../../../../../packages/town-kit/src/open-ground.ts';
import { hashXZ, rng } from './rand.ts';

/** Metres from a trunk's middle: beyond where mushrooms stand. */
const FROM = 2.3, OVER = 2.6;

/** What stands where: blueberry; stones with moss and a fern; a tuft of sedge, which no wood has: whoever lays a bank by water puts it there. */
export type Growth = { kind: 'berries' | 'rough' | 'sedge' | 'pebble'; x: number; z: number; /** A cut bank below the regular grid. */ y?: number; yaw: number; s: number };

/** What may stand between a wood's `trees`, within `b`. */
export function undergrowthOf(trees: Iterable<readonly [x: number, z: number]>, b: { minX: number; maxX: number; minZ: number; maxZ: number }): Growth[] {
    const out: Growth[] = [];
    for (const [tx, tz] of trees) {
        const r = rng(hashXZ(tx, tz, 77)), turn = r() * 6.28;
        for (let k = 0; k < 3; k++) {
            const a = turn + (k + r() * 0.7) * 2.09, d = FROM + r() * OVER, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d, pick = r(), yaw = r() * 6.28, s = 0.75 + r() * 0.5;
            const kind = pick < 0.12 + 0.88 * berriesAt(x, z) ? 'berries' : pick > 0.8 ? 'rough' : null;
            if (kind && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) out.push({ kind, x, z, yaw, s });
        }
    }
    return out;
}
