// How the summer course's lanes lie, for the land round them and what is drawn: the shared rules' floors (../sim.ts),
// looked at from above as one lane. And the first putt's strength.
import { edgeDist } from '../../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import type { Hole, P2 } from '../course.ts';
import { setup } from '../putting.ts';
import { carry, deckHeight } from '../sim.ts';

/** The id of a floor of water under a lane: it takes the ball, but is no lane. */
export const DEEP = 'deep';
const lanes = (h: Hole) => h.decks!.filter((d) => d.id !== DEEP);
export const ringsOf = (h: Hole): P2[][] => lanes(h).map((d) => d.ring);
export const zonesOf = (h: Hole) => lanes(h).flatMap((d) => d.zones ?? []);

/** The lane's height (m) over the hole's ground at (x, y); beside it, that of the floor nearest by. */
export function heightOf(h: Hole, x: number, y: number): number {
    const all = lanes(h); let best = all[0]!, near = Infinity;
    if (all.length > 1) for (const d of all) { if (inRing(d.ring, x, y)) { best = d; break; } const far = edgeDist(d.ring, x, y); if (far < near) { near = far; best = d; } }
    return deckHeight(best, x, y);
}

/** How the ball is lined up (../putting.ts); on the tee with strength for four fifths of the way, so there is a little left to add oneself. */
export function address(h: Hole, x: number, y: number, s = 0) {
    const all = setup(h, x, y, s); let { power } = all;
    if (x === h.tee[0] && y === h.tee[1]) { const enough = carry(power) - 0.2 * all.distance; while (power > 0.02 && carry(power) > enough) power -= 0.01; }
    return { ...all, power };
}
