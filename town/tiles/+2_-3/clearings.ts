// Where the pipeline's filler trees must not stand in this tile: the 9-hole Älmhult Discgolfpark's
// fairways, tees and baskets (discgolf9.ts) and the course map board. Tiles +2_-4 and +1_-4 use the
// same list for their own trees. Only scattered trees go; trees mapped in OSM stay (AGENTS.md 6).
import type { Clearing } from '../../../apps/client/src/world/nature/clearings.ts';
import { NINE_BOARD, NINE_HOLES } from './discgolf9.ts';

/** Half-widths in metres, measured on the trees the pipeline scatters here: its spruces' lowest
 *  branches reach 4 m and more from the trunk, so an 11 m lane keeps a clear way about 3 m wide
 *  down the middle of each fairway, and room round the tee pad and its sign and round the basket.
 *  On a dogleg a narrower cut straight from the tee to the basket lets you see the basket from the
 *  tee (all but hole 7's, behind one big spruce) while the bend still has its corner of wood. */
const FAIRWAY = 5.5, TEE = 6.5, BASKET = 6, SIGHT = 4, BOARD = 3;

export const clearings: Clearing[] = [
    ...NINE_HOLES.flatMap((h) => {
        const tee = h.fairway[0]!, basket = h.fairway[h.fairway.length - 1]!;
        return [
            { pts: h.fairway, r: FAIRWAY },
            { pts: [tee], r: TEE },
            { pts: [basket], r: BASKET },
            ...(h.fairway.length > 2 ? [{ pts: [tee, basket], r: SIGHT }] : []),
        ];
    }),
    { pts: [NINE_BOARD], r: BOARD },
];
