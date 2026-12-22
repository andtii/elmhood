// How the summer course's lanes lie, for the land round them and what is drawn: the shared rules' floors (../sim.ts),
// looked at from above as one lane. And how hard to strike on them.
import { edgeDist } from '../../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import type { Hole, P2 } from '../course.ts';
import { setup } from '../putting.ts';
import { carry, climb, cupHeight, deckHeight, lieHeight } from '../sim.ts';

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

/** How the ball is lined up (../putting.ts), but after the first putt no harder than the way to the cup and the climb up to it: here what goes
 *  over a crest comes down again, and strength for the crest too would send the ball back off the walls. (Not on the volcano: its way is three times as long as it is to the cup.) */
export function address(h: Hole, x: number, y: number, s = 0) {
    const all = setup(h, x, y, s); let { power } = all; if ((x === h.tee[0] && y === h.tee[1]) || h.theme === 'volcano') return all;
    const enough = Math.max(0.25, all.distance + climb(cupHeight(h) - lieHeight(h, x, y, s)));
    while (power > 0.02 && carry(power - 0.01) >= enough) power -= 0.01;
    return { ...all, power };
}
