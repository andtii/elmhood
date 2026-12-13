// The insides of a Pågatåg (X61): blue seats with grey sides, orange round the doors, glass screens
// beside them and bent steel poles; by the cab one steps up over the bogie, at the joints the seats
// stand on podiums beside the aisle. In the car with one door a side with folding seats, for bicycles
// and prams; in the one with two doors the toilet. From photos (cars/refs.md); the rows are partly guessed.
import { END_DOORS, END_WINS, LOW_DOORS, LOW_WINS, MID_DOORS, MID_WINS, NOSE, REAR_END, REAR_MID } from '../cars/pagatag.ts';
import type { Door } from '../cars/shapes.ts';
import { row, type Box, type Floor, type Inside, type Seat } from './plan.ts';

const FLOOR = 0.78, HALF = 1.54, CEIL = 3.4, Z: [number, number] = [1.27, 0.77], AISLE = 0.5;
/** Over the bogie by the cab, and what the seats at the joints stand on. */
const UP = 1.18, PODIUM = FLOOR + 0.26;
const at = (d: number) => NOSE - d;

const screen = (x: number, s: number, from = AISLE): Box => ({ what: 'screen', x0: x - 0.02, x1: x + 0.02, z0: s > 0 ? from : -HALF, z1: s > 0 ? HALF : -from, y0: FLOOR, y1: FLOOR + 1.15 });
const both = (x: number) => [screen(x, 1), screen(x, -1)];
const podium = (x0: number, x1: number): Floor[] => [1, -1].map((s) => ({ x0, x1, y: PODIUM, z0: s > 0 ? AISLE : -HALF, z1: s > 0 ? HALF : -AISLE }));
/** The orange pillars on both sides of a door. */
const pillars = (doors: Door[]): Box[] => doors.flatMap((d) => [-1, 1].flatMap((e) => [1, -1].map((s): Box => ({ what: 'wall', x0: d.x + Math.min(e * 0.7, e * 0.9), x1: d.x + Math.max(e * 0.7, e * 0.9), z0: s > 0 ? HALF - 0.22 : -HALF, z1: s > 0 ? HALF : -HALF + 0.22, y0: FLOOR, y1: CEIL }))));
const shared = { half: HALF, ceil: CEIL, gangway: 0.62 };

// by the cab: up the steps, the saloon, the door, four seats and four over the joint
const step = at(7.1);
export const endInside: Inside = {
    ...shared, x0: REAR_END, x1: at(3.62), ends: { front: false, rear: true },
    floors: [{ x0: REAR_END, x1: step - 0.6, y: FLOOR }, { x0: step - 0.6, x1: step - 0.3, y: FLOOR + 0.133 }, { x0: step - 0.3, x1: step, y: FLOOR + 0.267 }, { x0: step, x1: at(3.62), y: UP }, ...podium(REAR_END, at(18.24))],
    doors: END_DOORS, wins: END_WINS,
    seats: [
        ...row(at(4.05), 'back', Z, UP), ...row(at(5.55), 'fwd', Z, UP), ...row(at(6.37), 'fwd', Z, UP),
        ...([[8.25, 'back'], [9.07, 'back'], [9.89, 'back'], [11.39, 'fwd'], [12.21, 'fwd'], [13.03, 'fwd'], [13.85, 'fwd'], [17.2, 'back']] as const).flatMap(([d, f]) => row(at(d), f, Z, FLOOR)),
        ...row(at(18.75), 'fwd', Z, PODIUM), ...row(at(19.55), 'fwd', Z, PODIUM),
    ],
    boxes: [...pillars(END_DOORS), ...both(at(14.3)), ...both(at(16.75)), ...[1, -1].map((s): Box => ({ what: 'screen', x0: step - 0.02, x1: step + 0.02, z0: s > 0 ? AISLE : -HALF, z1: s > 0 ? HALF : -AISLE, y0: FLOOR, y1: UP + 1.0 }))],
};

// one door: the folding seats, three by three between screens, opposite rows of two
const folding = (x: number): Seat => ({ x, z: -1.18, y: FLOOR, face: 'right', folds: true });
const M = REAR_MID;
export const midInside: Inside = {
    ...shared, x0: M, x1: -M, ends: { front: true, rear: true },
    floors: [{ x0: M, x1: -M, y: FLOOR }, ...podium(M, M + 1.95), ...podium(-M - 1.95, -M)],
    doors: MID_DOORS, wins: MID_WINS,
    seats: [
        ...[2.15, 1.65, 1.15, 0.45, -0.05, -0.55, -1.25, -1.75, -2.25].map(folding),
        ...([[2.2, 'back'], [1.38, 'back'], [0.56, 'back'], [-0.94, 'fwd'], [-1.76, 'fwd'], [-2.58, 'fwd']] as const).flatMap(([x, f]) => row(x, f, Z, FLOOR, [1])),
        ...row(-3.4, 'fwd', Z, FLOOR), ...row(-4.14, 'back', Z, FLOOR), ...row(-5.64, 'fwd', Z, FLOOR), ...row(-6.46, 'fwd', Z, PODIUM), ...row(-7.28, 'fwd', Z, PODIUM),
        ...row(5.25, 'fwd', Z, FLOOR), ...row(6.75, 'back', Z, PODIUM), ...row(7.55, 'back', Z, PODIUM),
    ],
    boxes: [...pillars(MID_DOORS), screen(2.62, -1, 0.72), screen(0.8, -1, 0.72), screen(-0.9, -1, 0.72), screen(-2.65, -1, 0.72), screen(2.62, 1), ...both(4.85)],
};

// two doors: the toilet and a place for a wheelchair beside it, the saloon between the doors
export const lowInside: Inside = {
    ...shared, x0: M, x1: -M, ends: { front: true, rear: true },
    floors: [{ x0: M, x1: -M, y: FLOOR }, ...podium(M, M + 1.95), { x0: -M - 1.95, x1: -M, y: PODIUM, z0: AISLE, z1: HALF }],
    doors: LOW_DOORS, wins: LOW_WINS,
    seats: [
        ...([[2.4, 'back'], [0.9, 'fwd'], [0.16, 'back'], [-1.34, 'fwd'], [-2.16, 'fwd']] as const).flatMap(([x, f]) => row(x, f, Z, FLOOR)),
        ...row(-5.3, 'back', Z, FLOOR), ...row(-6.8, 'fwd', Z, PODIUM), ...row(-7.6, 'fwd', Z, PODIUM),
        ...row(5.25, 'fwd', Z, FLOOR, [1]), ...row(6.75, 'back', Z, PODIUM, [1]), ...row(7.55, 'back', Z, PODIUM, [1]),
    ],
    boxes: [...pillars(LOW_DOORS), ...both(2.85), ...both(-2.75), screen(4.85, 1), ...both(-4.85), { what: 'room', x0: 5.0, x1: 7.3, z0: -HALF, z1: -0.46, y0: FLOOR, y1: CEIL }],
};
