// Lönsboda's buses' roads (busroads.ts TownRoads), looked at from the map and the aerial picture.
import type { TownRoads } from '../busroads.ts';

export const town: TownRoads = {
    // the bus station is the lane east of the car park, with its platform beside it; the car park's
    // aisle (west of the lane) is no bus's
    avoid: ['w601142429:0'],
    yards: [{ x: 11124, z: 17272, r: 14, what: 'the way into the bus station from the main road, paved far wider than its service road' }],
};
