// When there are fireworks: at a race's finish, when the park's contest ends, and at the arch where one is
// safe from the avalanche. Never after an ordinary ride, the village's arch too. More of them for a better medal.
import { COURSES, type Gate, type RaceEvent } from './race.ts';
import { SLIDE_TO, type SlideEvent } from './slide.ts';
import { CONTESTS, medalOf, PARK_TO, type ParkEvent } from './tricks.ts';

/** The rockets for what just happened: how many, and over which finish; null for none. */
export function rocketsFor(e: RaceEvent | ParkEvent | SlideEvent): { n: number; at: Gate } | null {
    if (e.type !== 'finish') return null;
    if ('lead' in e) return { n: 6 + 3 * medalOf(CONTESTS.lavin, e.lead), at: SLIDE_TO };
    return { n: 6 + 3 * e.medal, at: 'course' in e ? COURSES[e.course]!.gates.at(-1)! : PARK_TO };
}
