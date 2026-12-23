// The kit's round shrubs (yard.ts `shrubs`). In the game they are the same bushes as the gardens', which turn with the year and carry
// snow, so the client draws them itself (apps/client/src/world/nature/kitBushes.ts): while `take` is set, each is handed to it
// instead of drawn, as the trampolines hand over their mats.
import type { Color } from 'three';

/** Its foot (`y`: height above the sea), how far out it goes and how high it is (m; without `h` as such a bush is), and the colour of its flowers in their time, if it has any. */
export type KitShrub = { x: number; y: number; z: number; r: number; h?: number; flowers: Color | null; /** it is mostly flowers: a plant in a bed or a bowl */ full?: boolean };

export const kitShrubs: { take: ((s: KitShrub) => void) | null } = { take: null };
