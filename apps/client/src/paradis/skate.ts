// Paradisbacken's BMX rack (skateboard/parks.ts finds it by path): six BMXes across the way
// in from the bicycle hoops at the lift's foot, on a pad of packed dirt. Borrowed and ridden as the town's boards
// are (section 53); the jumps are on the red trail (mtb/Mtb.tsx).
import type { Park } from '../skateboard/park.ts';
import { BMX_RACK } from './places.ts';

const { x, z, yaw } = BMX_RACK;
/** The pad round the rack: 7 × 4 m, its long side along the rack. */
const ring = (): [number, number][] => {
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const c = (a: number, f: number): [number, number] => [x + rx * a + fx * f, z + rz * a + fz * f];
    return [c(-3.5, -1.5), c(3.5, -1.5), c(3.5, 2.5), c(-3.5, 2.5)];
};

export const park: Park = {
    id: 'bmx-paradisbacken',
    name: 'BMX i Paradisbacken',
    slab: ring(),
    surface: 'dirt',
    mark: false,
    quarters: [], funboxes: [], kickers: [], rails: [],
    rack: { x, z, yaw, kinds: ['bmx', 'bmx', 'bmx', 'bmx', 'bmx', 'bmx'] },
    lamps: [],
};
