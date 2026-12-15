// Häradsbäck's buses' roads (busroads.ts TownRoads), from the map.
import type { TownRoads } from '../busroads.ts';

export const town: TownRoads = {
    // line 130 turns from Vashultsvägen into Sockenvägen towards the school stop, at an acute corner: the bus turns
    // there on under 8 m, so the corner is paved wider than the two roads' 6.5 m (from the map; not yet seen)
    yards: [{ x: 19900, z: 2418, r: 12, what: 'the acute corner of Vashultsvägen and Sockenvägen, where line 130 turns to the school' }],
};
