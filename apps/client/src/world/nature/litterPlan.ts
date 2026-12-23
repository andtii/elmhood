// Where leaves lie on the ground in autumn: in small patches under the trees that shed them, by each tree's place alone. Pure, no three.js.
import { SIZE, type TreeInst } from './placement.ts';
import { hashXZ, rng } from './rand.ts';

/** How far (m) a patch of leaves reaches from its middle. */
export const PATCH = 1.3;
/** At most so many lie under a tree. */
export const MOST = 14;
export type Litter = { x: number; z: number; yaw: number; s: number };

/** How much of it lies there, 0..1: the first leaves fall as they turn, most when the trees are bare; they wither
 *  through the winter and are gone when the new ones have come. */
export const lying = (leaves: number, autumn: number, dull: number) => Math.max(0, Math.min(1, autumn > 0 ? (0.35 * autumn + 0.65 * (1 - leaves)) * (1 - 0.47 * dull) : 0.6 * dull * (1 - leaves)));

/** The patches under `trees` when `share` (0..1) of the leaves lie: the same ones each time, and more of them the more have fallen. */
export function litterOf(trees: readonly TreeInst[], share: number): Litter[] {
    const out: Litter[] = [];
    if (share <= 0) return out;
    for (const t of trees) {
        if (t.sp === 'spruce' || t.sp === 'pine') continue;
        const r = rng(hashXZ(t.x, t.z, 71)), wide = SIZE[t.sp].crown * t.s * 1.2, most = Math.min(MOST, Math.max(2, Math.round((wide / PATCH) ** 2 * 0.95)));
        for (let k = 0; k < most; k++) {
            const a = k * 2.4 + r() * 0.8, d = wide * Math.sqrt((k + 0.3 + r() * 0.5) / most), yaw = r() * 6.28, s = 0.8 + r() * 0.5;
            // (which of a tree's patches come first is by chance: not those by its trunk)
            if (r() < share * 1.05) out.push({ x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, yaw, s });
        }
    }
    return out;
}
