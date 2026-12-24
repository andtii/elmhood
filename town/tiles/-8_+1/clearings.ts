// The hall and its car park stand on a field: nothing of the field's grass grows up through the floor, the paving or the asphalt.
import type { Clearing } from '../../../apps/client/src/world/nature/clearings.ts';

const strip = (x0: number, z0: number, x1: number, z1: number, r: number): Clearing => ({ pts: [[x0, z0], [x1, z1]], r });

export const clearings: Clearing[] = [
    strip(-1986, -318, -1953, -318, 8), strip(-1986, -304, -1953, -304, 8),   // the hall
    strip(-1949.5, -328, -1949.5, -294, 2.5),                                 // the paving before it
    strip(-1944, -330, -1944, -292, 5.7), strip(-1936, -330, -1936, -292, 5.7),   // the car park
    strip(-1932, -298, -1919, -298, 3.8),                                     // the way in from the road
];
