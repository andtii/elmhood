import type { Hole, Ride } from '../course.ts';
import { coil } from './shapes.ts';

const height = 1.16;
const loop: Ride = {
    id: 'loop', mouth: [-0.98, 2.45, 0.48], carry: 2, out: 0.77,
    ways: [[[-0.98, 2.36, height], [-0.98, 3.1, 1.68],
        ...coil(-1.3, 4.12, 0.72, 0, Math.PI * 2, 1.55, 0.56, 20),
        [-0.77, 5, 0.29], [-1, 5.47, 0.09], [-0.84, 5.72, 0]]],
};

const toss = (ends: number[]): Ride['throws'] => ends.map((end) => ({ to: [end, 3.55, 0.85728], top: 1.35 }));

function fork(id: string, x: number, right: boolean): Ride[] {
    const nozzle = right ? 1.47 : 0.52;
    const pipe: Ride = {
        id, mouth: [x, 2.45, 0.055], every: 0.5, carry: 0.7,
        ways: [[[x, 2.45, height], [x, 2.63, 1.29], [nozzle, 2.9, 1.22], [nozzle, 3.28, 1.29]]],
    };
    // The small throat samples the lamp first. The broader rim just behind it catches misses and hard shots.
    // Each nozzle has three measured landings on the slope, selected at release.
    return [
        { ...pipe, most: 2.2, clock: { period: 6, on: 1.8, phase: right ? 3 : 0 }, throws: toss(right ? [1.154, 1.111, 1.145] : [0.894, 0.916, 0.903]) },
        { ...pipe, id: id + 'Dark', mouth: [x + (right ? 0.045 : 0.025), 2.52, 0.11], throws: toss(right ? [1.697, 1.724, 1.749] : [0.3599, 0.3666, 0.367]) },
    ];
}
export const gates = Array.from({ length: 4 }, (_, i) => ({ id: 'gate' + i, x: 0.305 + i * 0.53 }));

const hole: Hole = {
    plates: gates.map(({ id, x }) => ({ id, deck: 'green', c: [x, 5.61, 0.26] })),
    n: 9, name: 'Vilket rör, vilket rör?', theme: 'pipes', par: 2,
    tip: 'Välj det breda röret eller slå mjukt mot lampan som lyser!',
    tee: [-0.55, 0.45], cup: [0.83, 6.85], cupDeck: 'green',
    line: [[-0.55, 0.45], [-0.98, 2.45], [-1, 5.94], [0.83, 6.85]],
    decks: [
        { id: 'gallery', h: height, legs: true, open: [3, 6, 9], ring: [
            [-1, 0.1], [-0.02, 0.1], [1.75, 1.94], [1.44, 2.55], [1.3, 2.55],
            [0.7, 2.14], [0.4, 2.55], [0.3, 2.55], [-0.18, 1.96],
            [-0.54, 2.56], [-1.42, 2.56], [-1.83, 2.12], [-1.48, 0.55],
        ] },
        { id: 'green', ring: [[0.04, 3.29], [2.16, 3.29], [2.16, 6.86],
            [1.65, 7.42], [-1.15, 7.42], [-1.62, 6.95], [-1.62, 5.72], [-0.95, 5.72], [-0.73, 5.72], [0.04, 5.72]], open: [7],
            zones: [{ k: 'ramp', box: [-3, 0, 3, 3.29], along: 'y', rise: 0.96 }, { k: 'ramp', box: [-3, 3.29, 3, 5.72], along: 'y', rise: -0.96 }, { k: 'funnel', c: [0.83, 6.85, 0.79], h: 0.15 }],
            walls: [0.57, 1.1, 1.63].map((x) => [[x, 5.38], [x, 5.74]]) },
    ],
    posts: [{ deck: 'green', at: [-0.62, 6.78], r: 0.11, tall: 0.23 }, ...Array.from({ length: 5 }, (_, j) => Array.from({ length: j % 2 ? 6 : 5 }, (_cell, i) => ({
        at: [0.4 + i * 0.35 - (j % 2) * 0.175, 3.75 + j * 0.35] as [number, number],
        deck: 'green', id: 'pin' + j + i, r: 0.037, tall: 0.12,
    }))).flat()],
    notes: true,
    rides: [loop, ...fork('blue', 0.35, false), ...fork('red', 1.33, true)],
    opening: [{ eye: [0.3, 1, 5.5], at: [0.3, 3.2, 1], s: 2 }, { eye: [1, 3, 5], at: [0.6, 5, 0], s: 2 }],
    ways: {
        safe: [{ aim: -0.212, v: 2, t: 0 }, { aim: 1.09, v: 1.25, t: 9 }],
        daring: [{ aim: 0.423, v: 2.5, t: 0 }], moment: 'blue',
    },
};
export default hole;
