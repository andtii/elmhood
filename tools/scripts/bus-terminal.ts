// Älmhult's bus terminal, and the loop at Gemöskolan's car park, for the buses' paths (busroads.ts): where each bay is and how one drives
// between the bays and Knutsgatan. OSM maps the terminal's drives as four plain service roads with
// no direction and none of the bays' lanes, so they are spelled out here, from OSM's bus platforms
// (ways 343276524-7, 343276750, 1428080598-9: the kerbs), its stop positions (A-H) and the islands
// and apron of tools/pipeline/src/area-fixes.ts. busroads.ts rounds every corner; these lines only
// say which way round and past what.
//
// Two aisles, north-south: the west one between the shelter island (H, G) and the islands E/C and
// F/D, the east one between those and the strip with bay B. Buses keep right in both: southbound
// along H and G (west), northbound along F and E (west) and B (east).
import type { XZ } from './busroads.ts';

/** A bay: the spot the front door stops at, 1.6 m out from the kerb, the kerb on the bus's right. */
export type Bay = { x: number; z: number };

export const STATION = 'Älmhult station';

/** The bays by their letter. A is not here: it is an ordinary stop on Knutsgatan. */
export const BAYS: Record<string, Bay> = {
    B: { x: 62.0, z: 14.4 },
    E: { x: 46.9, z: 11.5 },
    F: { x: 39.8, z: 38.5 },
    G: { x: 30.4, z: 49.0 },
    H: { x: 34.4, z: 26.0 },
    Gemöskolan: { x: 645.6, z: -695.8 },
};

/** Stops whose buses turn round on a drive of their own, and the spot they stand at. */
export const TURNS: Record<string, string> = { Gemöskolan: 'Gemöskolan' };

/** OSM's service roads these drives stand in for (OSM way ids). */
export const REPLACED = new Set(['w343272158', 'w347398226', 'w347398227', 'w465677097', 'w260678575', 'w260678576']);

/** Knutsgatan's junctions with the terminal (OSM nodes): the north and the south mouth. */
const N = 'n3501387701', S = 'n3537246601';
const bay = (c: string): XZ => [BAYS[c].x, BAYS[c].z];

/** The north mouth is too narrow to turn between the terminal and Knutsgatan to the south of it. */
export const NO_TURN = { at: N, road: 'w465683721:1' };

/**
 * Bays a bus can't get to as they are drawn, and the one it uses instead: C and D face south on the
 * east aisle, which one only reaches from the north mouth, and their buses come from the south. A is
 * on Knutsgatan's west side: a bus ending there from the south stops in the terminal (busroads.ts).
 */
export const INSTEAD: Record<string, string> = { A: 'G', C: 'H', D: 'H' };

/** Bays one can only leave by the north mouth: a bus from there goes round by the streets, whatever the feed's line says. */
export const ONLY_NORTH = new Set(['E', 'F']);

/** One-way drives, joined at nodes: `to`/`from` are Knutsgatan's nodes or names of ours. */
export const DRIVES: { from: string; to: string; pts: XZ[] }[] = [
    // in from the south, up to the fork; and out the same way
    { from: S, to: 'south-in', pts: [[61.98, 75.5], [50, 71.35], [44, 69.2], [40, 66.5], [37.6, 62.5], [37.2, 59]] },
    { from: 'south-out', to: S, pts: [[37.2, 59], [37.6, 62.5], [40, 66.5], [44, 69.2], [50, 71.35], [61.98, 75.5]] },
    // northbound, east aisle: bay B, along its kerb
    { from: 'south-in', to: 'B', pts: [[37.2, 59], [38.4, 54.5], [41.5, 51.4], [46, 49], [50.5, 46.6], [53.2, 43], [57.4, 30.2], bay('B')] },
    { from: 'B', to: N, pts: [bay('B'), [63, 11], [66.5, 6.5], [71, 4.1], [75.33, 3.58]] },
    { from: 'B', to: 'top', pts: [bay('B'), [62.5, 12.2], [61.4, 8], [58, 5], [53, 4]] },
    // past a bus in bay B
    { from: 'south-in', to: 'top', pts: [[37.2, 59], [38.4, 54.5], [41.5, 51.4], [46, 48.6], [49.9, 43], [54.1, 29.2], [57.6, 17], [56.5, 8], [53, 4]] },
    // northbound, west aisle: bays F and E
    { from: 'south-in', to: 'F', pts: [[37.2, 59], [36.6, 52], [37.8, 45], bay('F')] },
    { from: 'F', to: 'E', pts: [bay('F'), [42.2, 30], [44.3, 20.5], bay('E')] },
    { from: 'E', to: N, pts: [bay('E'), [48, 8.5], [51.5, 5.6], [58, 5], [66, 4.6], [75.33, 3.58]] },
    // in from the north: along the top to the west aisle
    { from: N, to: 'top', pts: [[75.33, 3.58], [69, 4.4], [60, 4.4], [53, 4]] },
    { from: 'top', to: 'west', pts: [[53, 4], [46, 4.2], [42.5, 6], [40.6, 10]] },
    // southbound, west aisle: bay H, bay G, and past them
    { from: 'west', to: 'H', pts: [[40.6, 10], [38, 13.5], bay('H')] },
    { from: 'H', to: 'low', pts: [bay('H'), [34.2, 29.5], [36, 37], [35.4, 44]] },
    { from: 'west', to: 'mid', pts: [[40.6, 10], [39.4, 16], [38.4, 24]] },
    { from: 'mid', to: 'low', pts: [[38.4, 24], [36.6, 36], [35.4, 44]] },
    { from: 'low', to: 'south-out', pts: [[35.4, 44], [34.8, 51], [36, 56], [37.2, 59]] },
    { from: 'mid', to: 'G', pts: [[38.4, 24], [36.6, 29.5], [33, 35.5], [31.7, 41], bay('G')] },
    { from: 'G', to: 'south-out', pts: [bay('G'), [30.2, 52], [33, 57], [37.4, 62.5]] },
    // round island F/D to bay B, for a bus from the north
    { from: 'low', to: 'round', pts: [[35.4, 44], [35.4, 48.5], [38.5, 52.5], [42.3, 52.7], [46.4, 50], [50.5, 46.6]] },
    { from: 'round', to: 'B', pts: [[50.5, 46.6], [53.2, 43], [57.4, 30.2], bay('B')] },
    // Gemöskolan: Silverdalsgatan ends there, so the school bus turns in the car park: in by the
    // north gate, round to the left, out by the south gate
    { from: 'n2661985262', to: 'Gemöskolan', pts: [[669.35, -700.33], [665.0, -698.3], [656.0, -697.0], bay('Gemöskolan')] },
    { from: 'Gemöskolan', to: 'n5032733707', pts: [bay('Gemöskolan'), [639.8, -692.1], [637.5, -686.0], [640.2, -679.1], [647.4, -676.0], [656.0, -676.9], [665.0, -678.2], [673.5, -680.9], [677.55, -682.55]] },
];
