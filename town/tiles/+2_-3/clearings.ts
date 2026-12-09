// Where the pipeline's filler trees must not stand in this tile: the 9-hole Älmhult Discgolfpark's
// fairways, tees and baskets (discgolf9.ts) and the course map board. Tiles +2_-4 and +1_-4 use the
// same list for their own trees. Only scattered trees go; trees mapped in OSM stay (AGENTS.md 6).
import type { Clearing } from '../../../apps/client/src/world/nature/clearings.ts';
import { NINE_BOARD, NINE_HOLES } from './discgolf9.ts';

/** Half-widths in metres: a 6 m lane along each fairway, room round the tee pad (3 × 1.5 m) and its
 *  sign, and round the basket. Real fairways here are cut through the wood about this wide. */
const FAIRWAY = 3, TEE = 4.5, BASKET = 4, BOARD = 3;

export const clearings: Clearing[] = [
    ...NINE_HOLES.flatMap((h) => [
        { pts: h.fairway, r: FAIRWAY },
        { pts: [h.fairway[0]!], r: TEE },
        { pts: [h.fairway[h.fairway.length - 1]!], r: BASKET },
    ]),
    { pts: [NINE_BOARD], r: BOARD },
];
