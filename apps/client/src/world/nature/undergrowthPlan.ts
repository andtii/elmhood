// Where a wood's undergrowth stands (undergrowth.ts draws it): round the forest's trees, blueberry where the ground is
// painted with it (town-kit's open-ground.ts), and here and there a young spruce, a stump or a fallen trunk. By the place alone. Pure, no three.js.
import { berriesAt, noise } from '../../../../../packages/town-kit/src/open-ground.ts';
import { hashXZ, rng } from './rand.ts';

/** Metres from a trunk's middle: beyond where mushrooms stand. */
const FROM = 2.3, OVER = 2.6;

/** What stands where: blueberry; stones with moss and a fern; a tuft of sedge, which no wood has: whoever lays a bank by water puts it there;
 *  a young spruce; the stump of a felled tree; a fallen trunk, its middle at (x, z), lying along its yaw. */
export type Growth = { kind: 'berries' | 'rough' | 'sedge' | 'young' | 'stump' | 'log' | 'pebble'; x: number; z: number; y?: number; yaw: number; s: number };

/** What may stand between a wood's `trees`, within `b`. */
export function undergrowthOf(trees: Iterable<readonly [x: number, z: number]>, b: { minX: number; maxX: number; minZ: number; maxZ: number }): Growth[] {
    const out: Growth[] = [], all = [...trees], near = nearTo(all);
    const inside = (x: number, z: number) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
    for (const [tx, tz] of all) {
        const r = rng(hashXZ(tx, tz, 77)), turn = r() * 6.28;
        for (let k = 0; k < 3; k++) {
            const a = turn + (k + r() * 0.7) * 2.09, d = FROM + r() * OVER, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d, pick = r(), yaw = r() * 6.28, s = 0.75 + r() * 0.5;
            const kind = pick < 0.12 + 0.88 * berriesAt(x, z) ? 'berries' : pick > 0.8 ? 'rough' : null;
            if (kind && inside(x, z)) out.push({ kind, x, z, yaw, s });
        }
        // and here and there something that takes its room: clear of all trunks, and so of the mushrooms round them. Young spruces stand several together, in
        // thickets where the wood lets light down, and hardly any elsewhere
        const q = rng(hashXZ(tx, tz, 78)), pick = q(), thick = noise(tx, tz, 21, 31) > THICKET, side = q() * 6.28, young = thick ? 1 + Math.floor(q() * 2.4) : q() < 0.05 ? 1 : 0;
        const some = [...Array.from({ length: young }, () => 'young' as const), ...(pick < STUMP ? ['stump' as const] : pick < LOG ? ['log' as const] : [])];
        for (const kind of some) for (let k = 0; k < 4; k++) {
            const a = kind === 'young' ? side + (q() - 0.5) * 2.4 : q() * 6.28, d = FROM + 0.3 + q() * 2.6, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d, yaw = q() * 6.28, s = kind === 'young' ? 0.055 + 0.085 * q() ** 1.4 : kind === 'stump' ? 1 + q() * 0.6 : 0.85 + q() * 0.45;
            const free = kind === 'log' ? logAlong({ x, z, yaw, s }).every(([lx, lz]) => inside(lx, lz) && near(lx, lz) > 1) : inside(x, z) && near(x, z) > FROM;
            if (free) { out.push({ kind, x, z, yaw, s }); break; }
        }
    }
    return out;
}

/** Where the noise is over this there is a thicket: about a tenth of a wood. Of every tree, the share with a stump by it, and (from there on) a fallen trunk. */
const THICKET = 0.75, STUMP = 0.1, LOG = 0.14;
/** A fallen trunk is so long, and so thick at its middle (m, times its `s`). */
export const LOG_LONG = 4.6, LOG_R = 0.175;
/** Five places along a fallen trunk, end to end. */
export const logAlong = (g: { x: number; z: number; yaw: number; s: number }): [number, number][] => [-2, -1, 0, 1, 2].map((k) => [g.x + Math.cos(g.yaw) * k * LOG_LONG * g.s / 4, g.z - Math.sin(g.yaw) * k * LOG_LONG * g.s / 4]);

/** What is solid of it: the fallen trunks, low enough to step over (physics/trunks.ts: x, foot, z, radius, height of each piece). */
export function logColliders(list: readonly Growth[], y: (x: number, z: number) => number): Float32Array {
    return Float32Array.from(list.flatMap((g) => (g.kind === 'log' ? logAlong(g).flatMap(([x, z]) => [x, y(x, z) - 0.2, z, LOG_R * g.s, 0.2 + 1.7 * LOG_R * g.s]) : [])));
}

/** How far (m) it is from a place to the nearest of `trees`, or more than 4. */
function nearTo(trees: readonly (readonly [number, number])[]) {
    const cells = new Map<string, (readonly [number, number])[]>(), of = (v: number) => Math.floor(v / 4);
    for (const t of trees) { const k = `${of(t[0])} ${of(t[1])}`; const c = cells.get(k); if (c) c.push(t); else cells.set(k, [t]); }
    return (x: number, z: number) => {
        let best = 4.01;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [tx, tz] of cells.get(`${of(x) + i} ${of(z) + j}`) ?? []) best = Math.min(best, Math.hypot(tx - x, tz - z));
        return best;
    };
}
