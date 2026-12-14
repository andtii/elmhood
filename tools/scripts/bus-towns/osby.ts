// Osby's buses' roads (busroads.ts TownRoads), looked at from the map and the aerial picture.
import type { TownRoads } from '../busroads.ts';

export const town: TownRoads = {
    // Planteringsgatan (one way, from the station) onto Östra Storgatan back west is a hairpin no bus
    // makes: line 920's shape in the feed cuts out there and back; from the station it goes down
    // the station's street instead
    noTurns: ['w68121130:1>w356932590:0'],
    // where the industrial estate's road meets Radiatorvägen
    mouths: ['Osby Radiatorvägen A'],
};
