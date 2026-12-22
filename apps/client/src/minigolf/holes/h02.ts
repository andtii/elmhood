import type { Hole, P2 } from '../course.ts';
import { arc, coil, rect } from './shapes.ts';

const tee: P2 = [0, 0.44], cup: P2 = [-0.38, 6.28];
const right = arc(0, 3.15, 1.83, -0.83, 1.1, 15);
const left = arc(0, 3.15, 1.83, Math.PI - 1.1, Math.PI + 0.83, 15).map(([x, y]): P2 => [x * 0.91, y]);
const a = left[15]!, b = right[0]!, c = right[15]!, d = left[0]!;
const y = b[1];
const slide = coil(-0.15, 3.15, 0.94, -0.85, -0.85 - 5 * Math.PI, 2.64, 0.52, 100);

const hole: Hole = {
    n: 2, name: 'Plask i tornet', theme: 'tower', par: 3,
    tip: 'Rulla runt tornet eller sikta på hissen!',
    decks: [
        { id: 'start', ring: [[-0.64, 0], [0.64, 0], b, [0.55, y], [0.09, y], a], open: [2, 3, 4] },
        { id: 'ramp', ring: rect(0.09, y, 0.55, 2.65), open: [0, 2],
            zones: [{ k: 'ramp', box: [0, y, 1, 2.65], along: 'y', rise: 0.24 }] },
        { id: 'ring', ring: [...right, ...left, [0.09, y], [0.09, 2.65], [0.55, 2.65], [0.55, y]], open: [15, 31, 33, 35] },
        { id: 'pool', ring: [d, c, ...arc(0, 6, 1.48, -0.65, Math.PI + 0.65, 32)], open: [0],
            zones: [{ k: 'ramp', box: [-2, c[1], 2, 5.38], along: 'y', rise: 0.14 }, { k: 'funnel', c: [...cup, 0.64], h: 0.025 }] },
    ],
    posts: [{ at: [-0.15, 3.15], r: 0.7, tall: 0.13 }, { at: [-0.15, 3.15], r: 0.31, tall: 2.9 }, { at: [-1.24, 3.48], r: 0.135, id: 'float' }],
    rides: [{
        id: 'lift', deck: 'ramp', mouth: [0.32, 2.62, 0.105],
        ways: [[[0.32, 2.55, 0.21], [0.32, 2.55, 2.26], [0.32, 2.55, 2.47], [0.37, 2.54, 2.57], [0.46, 2.51, 2.62], ...slide, [-0.42, 4.45, 0.42], [-0.32, 5.05, 0.53]]],
        carry: 1.94, until: 2.52, most: 3.25, drag: 0.08, every: 2, throws: [
            { to: [-0.55, 5.5, 0.14], top: 0.73 },
            { to: [-0.36, 5.57, 0.14], top: 0.62 },
            { to: [-0.21, 5.5, 0.14], top: 0.78 },
            { to: [-0.47, 5.51, 0.14], top: 0.81 },
            { to: [-0.13, 5.55, 0.14], top: 0.77 },
        ],
    }],
    ways: {
        safe: [{ aim: Math.PI / 6, v: 2.4, t: 0 }, { aim: -0.4727, v: 1.85, t: 6 }, { aim: -0.06, v: 0.7, t: 10 }],
        daring: [{ aim: 0.14, v: 3.65, t: 0 }, { aim: 1.4, v: 0.48, t: 11 }], moment: 'lift',
    },
    cupDeck: 'pool', tee, cup,
    line: [tee, [1.32, 2.32], [1.4, 3.55], [0.55, 4.9], cup],
    opening: [{ eye: [1.6, 7.7, 3.4], at: [-0.3, 5.55, 0.35], s: 1.5 }, { eye: [3, 2.8, 2.4], at: [0, 3.2, 1.2], s: 1.7 }],
};
export default hole;
