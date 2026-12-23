import type { Hole, P2, P3, Ride } from '../course.ts';
import { arc } from './shapes.ts';

const tee: P2 = [0.52, 0.42], cup: P2 = [-1.12, 6.32];
const foot = 1.36, crest = 5.08, grade = 0.113;
const rim: P2[] = [
    [-0.62, 0.16], [0.83, 0.16], [1.32, 0.63], [1.68, 1.28], [2.13, 2.6],
    [2.13, 5.25], [1.89, 5.94], ...arc(0, 5.25, 2.13, 0.96, Math.PI, 13),
    [-2.13, 2.6], [-1.77, 1.29], [-1.12, 0.72],
];

// The lit strip compresses against the side of its drum. Its last segment
// sets the direction of the kick, with the incline bending the free roll.
function spring(id: string, x: number, y: number, r: number, side: number, dx: number, out: number): Ride {
    const point = (a: number, b: number): P3 => [x + a, y + b, (y + b - foot) * grade];
    return {
        id, when: id === 'bass' ? undefined : { on: id === 'snare' ? 'bass' : 'snare' },
        mouth: [x, y, r], carry: 1.2, out, need: id === 'bass' ? 2.4 : 1.91, most: 3.13,
        ways: [[point(side * r * 0.34, -r * 0.84), point(side * 0.025, 0), point(dx * 0.058, 0.058), point(dx * 0.128, 0.128)]],
    };
}
const rides = [
    spring('bass', -0.39, 2.56, 0.1, 1, -0.676, 2.75),
    spring('snare', -1.03, 3.54, 0.092, -1, 0.86, 2.78),
    spring('bell', -0.21, 4.49, 0.09, 1, -0.477, 1.765),
];
const hole: Hole = {
    n: 15, name: 'Discoputten', theme: 'radio', par: 3, tee, cup, teeV: 3.55,
    tip: 'Sikta på trummorna eller följ kanten till höger!',
    decks: [{
        id: 'floor', ring: rim, h: 0.032,
        walls: [[[0.73, 2.26], [1.1, 3.5], [1.23, 4.76], [1.17, 5.26], [0.93, 5.69], [0.61, 5.89]]],
        zones: [
            { k: 'ramp', box: [-2.3, 0.16, 2.3, tee[1]], along: 'y', rise: -0.032 },
            { k: 'ramp', box: [-2.3, foot, 2.3, crest], along: 'y', rise: grade * (crest - foot) },
            { k: 'funnel', c: [...cup, 0.37], h: 0.012 },
        ],
    }],
    posts: [
        { at: [-0.055, 2.56], r: 0.26, kick: 0.78 },
        { at: [-1.385, 3.54], r: 0.28, kick: 0.87 },
        { at: [0.145, 4.49], r: 0.28, kick: 0.89 },
        { at: [-1.37, 2.19], r: 0.16, kick: 0.82 },
        { at: [0.52, 3.37], r: 0.16, kick: 0.89 },
    ],
    rides, sums: [{ id: 'disco', of: rides.map(r => r.id) }], keeps: ['disco'],
    line: [tee, [1.528, 4.61], [1.97, 5.47], [0.381, 6.787], cup],
    opening: [{ eye: [0, 0.2, 5.7], at: [0, 3.77, 0.2], s: 2 }, { eye: [0.12, 2.69, 5], at: [0, 5.8, 0.26], s: 1.6 }],
    ways: {
        safe: [{ aim: 0.236, v: 3.72, t: 0 }, { aim: -1.866, v: 1.32, t: 5 }],
        daring: [{ aim: -0.399, v: 3.43, t: 0 }], moment: 'disco',
    },
};
export default hole;
