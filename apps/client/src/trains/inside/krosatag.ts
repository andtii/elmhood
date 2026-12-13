// A Krösatåg's inside (X11): red seats two and two, some rows about a table, a small saloon by the
// cab, a large one between the doors with a wall across its middle, a third by the gangway. From
// photos (cars/refs.md); which rows look which way is partly guessed.
import { DOORS, REAR, WINS, at } from '../cars/krosatag.ts';
import { row, type Box, type Inside, type Seat } from './plan.ts';

const FLOOR = 1.08, HALF = 1.45, Z: [number, number] = [1.19, 0.7];

/** Rows by how far behind the front they are (as the windows and doors), and which way they look. */
const ROWS: [number, 'fwd' | 'back'][] = [
    [2.86, 'back'], [3.68, 'back'], [5.2, 'fwd'],
    [7.72, 'back'], [9.24, 'fwd'], [10.06, 'fwd'], [10.88, 'fwd'], [11.62, 'back'], [13.14, 'fwd'],
    [14.4, 'back'], [15.92, 'fwd'], [16.74, 'fwd'], [17.56, 'fwd'],
    [20.98, 'back'], [22.5, 'fwd'], [23.32, 'fwd'],
];
/** Tables between two rows that look at each other. */
const TABLES = [4.44, 8.48, 12.38, 15.16, 21.74];
/** Walls across, open at the aisle: beside each entrance, and in the middle of the large saloon. */
const WALLS = [5.62, 7.18, 13.77, 18.82, 20.38];

const tables = TABLES.flatMap((d) => [1, -1].map((s): Box => ({ what: 'table', x0: at(d) - 0.36, x1: at(d) + 0.36, z0: s > 0 ? 0.52 : -HALF, z1: s > 0 ? HALF : -0.52, y0: FLOOR + 0.66, y1: FLOOR + 0.71 })));
const walls = WALLS.flatMap((d) => [1, -1].map((s): Box => ({ what: 'wall', x0: at(d) - 0.03, x1: at(d) + 0.03, z0: s > 0 ? 0.47 : -HALF, z1: s > 0 ? HALF : -0.47, y0: FLOOR, y1: 3.5 })));
const seats: Seat[] = ROWS.flatMap(([d, face]) => row(at(d), face, Z, FLOOR));

export const krosatagInside: Inside = {
    half: HALF, ceil: 3.52, x0: REAR, x1: at(2.4),
    gangway: 0.42, ends: { front: false, rear: true },
    floors: [{ x0: REAR, x1: at(2.4), y: FLOOR }],
    doors: DOORS, wins: WINS, seats, boxes: [...tables, ...walls],
};
