// The bushes set out by hand with town-kit's `shrubs` (yards, streets, a park): the same bush as in the gardens (bush.ts), drawn all together by
// KitBushes.tsx. Kept by their place, as their tile may be drawn again. Pure, tested.
import { kitShrubs, placeChance, type KitShrub } from '@elmhood/town-kit';
import { BUSH, type BushAt } from './bush.ts';

const laid = new Map<string, BushAt>();
/** Counts up when there are others. */
export const kitBushes = { version: 0 };

/** One of the kit's as a garden's bush: as wide as it was given, and as high where that was said, the rest of its look by its place; it flowers only where whoever set it out said so. */
export function bushOf({ x, y, z, r, h, flowers, full }: KitShrub): BushAt {
    return { x, y: y - 0.05, z, yaw: placeChance(x, z, 1) * 6.283, s: (1.15 * r) / BUSH.wide, v: placeChance(x, z, 2) * 0.55, ...(full && { full }), ...(h && { high: 1.1 * h }), ...(flowers && { bloom: [flowers.r, flowers.g, flowers.b] as const }) };
}
kitShrubs.take = (s) => {
    const key = `${s.x} ${s.z}`;
    if (laid.has(key)) return;
    laid.set(key, bushOf(s));
    kitBushes.version++;
};
export const allKitBushes = (): BushAt[] => [...laid.values()];
