// The bathing places with a jetty to jump in from, where they are in life: the jetties' lines are OpenStreetMap's (the maps
// of 2026-12-21 and 2026-12-26, man_made=pier, way ids below; © OpenStreetMap contributors, ODbL), begun on the game's shore. How wide
// and high they are, and the ladder, are guesses. Everywhere else one swims from the shore.
import { decksOf, type Jetty } from './jetty.ts';
import type { Stone } from './stone.ts';

export type Bath = { id: string; name: string; /** every straight deck; the first begins on land */ decks: Jetty[] };
type Line = [number, number][];
const bath = (id: string, name: string, wid: number, ...lines: Line[]): Bath => ({ id, name, decks: lines.flatMap((l) => decksOf(l, wid)) });

export const BATHS: readonly Bath[] = [
    // 178669236, 179320070
    bath('bokhult', 'Bökhults badplats', 2.4, [[-425.7, -1986.4], [-435.1, -2000.9], [-440.4, -2008.7], [-432.5, -2029.8], [-443.3, -2035]]),
    // 178669235, 178669234
    bath('mockeln', 'Möckelns badplats', 2.4, [[1052.8, -3273.6], [1020.6, -3294.5], [1000, -3307]], [[1020.6, -3294.5], [1026, -3302.4]]),
    // 1311445277
    bath('dio', 'Diö badplats', 2.4, [[5246.6, -10610.5], [5197.5, -10623.3], [5199.9, -10635.9]]),
    // 1343865795, 1343865796
    bath('valje', 'Välje badplats', 2.4, [[11690.7, -5993.9], [11638, -5971.3], [11628.8, -5967.4]], [[11638, -5971.3], [11631.1, -5988.5], [11624.6, -5985.9]]),
    // 1311935924, moved 3.4 m out along itself: the lake is shallower here in the game
    bath('sandoren', 'Sandörens badplats', 2.4, [[20619.1, 6839.4], [20608.4, 6856.3]]),
    // 362778286, begun 7 m further in, on the game's shore
    bath('vagla', 'Vägla badplats', 2.4, [[-19966.2, 7577.3], [-19976.4, 7595.8], [-19990.1, 7584.4]]),
    // Ramnäs and Delary have a beach in the map and no jetty of theirs (1117917006 by Ramnäs is a cottage's, access=no).
];

/** Big stones out in the water where people bathe without a jetty. */
export const STONES: readonly Stone[] = [
    // the little beach (w503726733) by Strandvägen, where a player who knows the place marked it in a picture; its size and shape are guesses
    { x: 444.4, z: -2736.6, r: 1.9, h: 1.75, to: -0.77 },
];
