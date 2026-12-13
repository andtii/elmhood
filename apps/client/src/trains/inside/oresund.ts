// The insides of an Öresundståg (X31K / X32K): black seats two and two, high over the bogies, and down
// three steps at the doors; between the middle car's doors a low floor with folding seats along the
// walls and a rack for bags and bicycles. The first and the last car are alike. From photos (refs.md);
// the rows are partly guessed.
import { END_DOORS, END_WINS, MID_DOORS, MID_WINS, REAR_END, REAR_MID, at } from '../cars/oresund.ts';
import { row, type Box, type Floor, type Inside, type Seat } from './plan.ts';

const FLOOR = 0.78, UP = 1.18, HALF = 1.4, CEIL = 3.55, Z: [number, number] = [1.15, 0.67];
/** The steps from the entrance at x up to the saloon, going `dir`. */
const steps = (x: number, dir: 1 | -1): Floor[] => [1, 2].map((i) => { const a = x + dir * 0.3 * (i - 1), b = x + dir * 0.3 * i; return { x0: Math.min(a, b), x1: Math.max(a, b), y: FLOOR + (UP - FLOOR) * i / 3 }; });
/** A wall across at x, open at the aisle. */
const wall = (x: number): Box[] => [1, -1].map((s) => ({ what: 'wall', x0: x - 0.03, x1: x + 0.03, z0: s > 0 ? 0.47 : -HALF, z1: s > 0 ? HALF : -0.47, y0: FLOOR, y1: CEIL }));
const table = (x: number): Box[] => [1, -1].map((s) => ({ what: 'table', x0: x - 0.33, x1: x + 0.33, z0: s > 0 ? 0.5 : -HALF, z1: s > 0 ? HALF : -0.5, y0: UP + 0.66, y1: UP + 0.7 }));
const shared = { half: HALF, ceil: CEIL, gangway: 0.42 };

// how far behind the front; the ones by the cab look at the picture of the castle
const ROWS: [number, 'fwd' | 'back'][] = [
    [3.96, 'back'], [5.5, 'fwd'], [6.34, 'fwd'], [7.18, 'fwd'], [8.02, 'fwd'],
    [12.04, 'back'], [12.88, 'back'], [13.72, 'back'], [14.56, 'back'], [15.4, 'back'], [16.24, 'back'],
    [17.78, 'fwd'], [18.62, 'fwd'], [19.46, 'fwd'], [20.3, 'fwd'], [21.14, 'fwd'], [21.98, 'fwd'], [22.82, 'fwd'], [23.66, 'fwd'], [24.5, 'fwd'], [25.34, 'fwd'],
];
const front = at(9.25), behind = at(10.95);
export const endInside: Inside = {
    ...shared, x0: REAR_END, x1: at(3.56), ends: { front: false, rear: true },
    floors: [{ x0: front + 0.6, x1: at(3.56), y: UP }, ...steps(front, 1), { x0: behind, x1: front, y: FLOOR }, ...steps(behind, -1), { x0: REAR_END, x1: behind - 0.6, y: UP }],
    doors: END_DOORS, wins: END_WINS,
    seats: ROWS.flatMap(([d, f]) => row(at(d), f, Z, UP)),
    boxes: [...table(at(4.73)), ...table(at(17.01)), ...wall(front + 0.64), ...wall(behind - 0.64)],
};

const M = -REAR_MID, STEP = 5.45;
const folding = (x: number, s: 1 | -1): Seat => ({ x, z: s * 1.04, y: FLOOR, face: s > 0 ? 'left' : 'right', folds: true });
export const midInside: Inside = {
    ...shared, x0: -M, x1: M, ends: { front: true, rear: true },
    floors: [{ x0: -M, x1: -STEP - 0.6, y: UP }, ...steps(-STEP, -1), { x0: -STEP, x1: STEP, y: FLOOR }, ...steps(STEP, 1), { x0: STEP + 0.6, x1: M, y: UP }],
    doors: MID_DOORS, wins: MID_WINS,
    seats: [
        ...([[6.5, 'fwd'], [8.04, 'back'], [8.88, 'back'], [9.72, 'back'], [10.56, 'back'], [11.4, 'back']] as const).flatMap(([x, f]) => [...row(x, f, Z, UP), ...row(-x, f === 'fwd' ? 'back' : 'fwd', Z, UP)]),
        ...[-3.2, -2.65, -2.1, -1.55].flatMap((x) => [folding(x, 1), folding(x, -1), folding(-x, 1)]),
    ],
    boxes: [...table(7.27), ...table(-7.27), ...wall(STEP + 0.64), ...wall(-STEP - 0.64), { what: 'rack', x0: 1.1, x1: 2.9, z0: -HALF, z1: -0.72, y0: FLOOR, y1: FLOOR + 1.6 }],
};
