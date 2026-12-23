import type { Hole, P2, P3, Ride } from '../course.ts';
import { arc } from './shapes.ts';

const tee: P2 = [0.52, 0.60], cup: P2 = [-1.12, 6.32];
const foot = 1.95, crest = 4.65, grade = 0.09;
const rim: P2[] = [
    [-0.62, 0.16], [0.83, 0.16], [1.32, 0.63], [1.68, 1.28], [2.13, 1.94],
    [2.13, 5.25], [1.79, 6.05], ...arc(0, 5.25, 2.13, 0.96, Math.PI, 13),
    [-2.13, 1.94], [-1.77, 1.29], [-1.12, 0.72],
];

// The lit strip compresses against the side of its drum. Its last segment
// sets the direction of the kick, with the incline bending the free roll.
function spring(id: string, x: number, y: number, r: number, side: number, dx: number, out: number): Ride {
    const point = (a: number, b: number): P3 => [x + a, y + b, (y + b - foot) * grade];
    return {
        id, when: id === 'bass' ? undefined : { on: id === 'snare' ? 'first' : 'snare' },
        mouth: [x, y, r], carry: 1.2, out, need: id === 'bass' ? 2.4 : 1.91, most: 3.13,
        ways: [[point(side * r * 0.34, -r * 0.84), point(side * 0.025, 0), point(dx * 0.058, 0.058), point(dx * 0.128, 0.128)]],
    };
}
const bass = spring('bass', -0.39, 2.56, 0.1, 1, -0.676, 2.75);
const bell = spring('bell', -0.21, 4.49, 0.09, 1, -0.334, 1.53);
const rides: Ride[] = [
    // The tight speed band on the first beat takes a little off the last kick.
    { ...bass, id: 'centre', need: 2.82, most: 2.862 },
    bass,
    spring('snare', -1.03, 3.54, 0.092, -1, 0.86, 2.78),
    { ...bell, id: 'soft', when: { on: 'solo' }, out: 1.41 },
    bell,
];
const posts: { at: P2; r: number; kick: number }[] = [
    { at: [-0.055, 2.56], r: 0.26, kick: 0.68 },
    { at: [-1.385, 3.54], r: 0.28, kick: 0.87 },
    { at: [0.145, 4.49], r: 0.28, kick: 0.89 },
    { at: [-1.37, 2.19], r: 0.16, kick: 0.82 },
    { at: [0.516, 3.27], r: 0.16, kick: 0.89 },
];
const hole: Hole = {
    n: 15, name: 'Discoputten', theme: 'radio', par: 3, tee, cup, teeV: 3.05, winds: true,
    tip: 'Sikta på trummorna eller följ kanten till höger!',
    decks: [{
        id: 'floor', ring: rim, h: 0.056,
        walls: [[[0.855, 2.75], [0.855, 3.65], [0.855, 4.71], [0.85, 5.25], [0.15, 5.86], [0.15, 6.46]]],
        zones: [
            { k: 'ramp', box: [-2.3, 0.16, 2.3, tee[1]], along: 'y', rise: -0.056 },
            { k: 'ramp', box: [-2.3, foot, 2.3, crest], along: 'y', rise: grade * (crest - foot) },
            // The uphill side catches slow returns before a drum can kick them uphill again.
            ...posts.map(({ at: [x, y], r }) => ({ k: 'sand' as const, c: [x, y + r + 0.05, 0.19] as [number, number, number] })),
            { k: 'funnel', c: [...cup, 0.76], h: 0.048 },
        ],
    }],
    posts,
    rides,
    sums: [
        { id: 'first', of: ['centre', 'bass'], n: 1 },
        { id: 'solo', of: ['centre', 'snare'] },
        { id: 'disco', of: ['soft', 'bell'], n: 1 },
    ], keeps: ['disco'],
    line: [tee, [1.484, 4.61], [-0.4, 5.05], [0.5, 4.6], [1.92, 5.56], [0.948, 6.211], [-0.03, 7.05], cup],
    opening: [{ eye: [0, 0.2, 5.7], at: [0, 3.77, 0.2], s: 2 }, { eye: [0.12, 2.69, 5], at: [0, 5.8, 0.26], s: 1.6 }],
    ways: {
        safe: [{ aim: 0.236, v: 3.18, t: 0 }, { aim: -0.862, v: 1.139, t: 5 }, { aim: -2.164, v: 1.21, t: 8 }],
        daring: [{ aim: -0.44, v: 3.26, t: 0 }, { aim: 2.985, v: 0.72, t: 6 }], moment: 'disco',
    },
};
export default hole;
