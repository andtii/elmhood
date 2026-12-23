import type { Hole, P2, Ride } from '../course.ts';
import { arc } from './shapes.ts';

const tee: P2 = [-0.82, 0.52], cup: P2 = [-0.91, 6.75];
const ring: P2[] = [
    ...arc(-0.74, 1.07, 1, 3.19, 5.38, 9),
    ...arc(0.58, 2.03, 1.4, -1.02, 0.26, 6),
    ...arc(1.11, 3.77, 1.12, -0.91, 0.91, 7),
    ...arc(0.62, 5.94, 1.45, -0.8, 1.94, 9),
    ...arc(-0.89, 6.34, 1.2, 0.91, 3.75, 9),
    ...arc(-1.04, 4.57, 1.17, 2.44, 3.93, 6),
    ...arc(-1.04, 2.79, 1.13, 2.5, 3.94, 6),
];
const period = 5;
const rides: Ride[] = [
    {
        id: 'kick', mouth: [-0.26, 2.4, 0.071], clock: { period, on: 1.1 }, most: 3.14,
        ways: [[[-0.26, 2.35, 0], [-0.26, 2.4, 0.06], [-0.23, 2.44, 0.22], [-0.12, 2.56, 0.42]]],
        carry: 1.14, throws: [{ to: [0.84, 3.54, 0], top: 1.03 }],
    },
    {
        id: 'head', mouth: [0.84, 3.54, 0.125], clock: { period, on: 1.3, phase: -1.22 }, most: 3.05,
        ways: [[[0.82, 3.52, 0.05], [0.84, 3.54, 0.25], [0.75, 3.62, 0.57]]],
        carry: 1.41, throws: [{ to: [-0.59, 4.84, 0], top: 1.15 }],
    },
    {
        id: 'steal', mouth: [-0.59, 4.84, 0.13], clock: { period, on: 1.5, phase: -2.45 }, most: 3.15,
        ways: [[[-0.56, 4.82, 0.05], [-0.59, 4.84, 0.29], [-0.72, 4.88, 0.34],
            [-0.55, 4.93, 0.37], [-0.43, 5.12, 0.62]]],
        carry: 0.99, throws: [{ to: [0.04, 6.45, 0], top: 1.3 }],
    },
    {
        id: 'tip', mouth: [0.04, 6.45, 0.14], when: { on: 'steal' },
        ways: [[[0.04, 6.43, 0.06], [0.04, 6.45, 0.69], [-0.08, 6.51, 0.75], [-0.23, 6.53, 0.61]]],
        carry: 1.65, every: 0.5, throws: [{ to: [-0.38, 6.29, 0], top: 0.67 }, { to: [-0.57, 6.64, 0], top: 0.67 }],
    },
    {
        // A ball that reaches the first mouth outside its beat takes the mole's seam.
        id: 'mole', mouth: [-0.26, 2.4, 0.071], clock: { period, on: 3.9, phase: -1.1 }, carry: 1.06, out: 0,
        ways: [[[-0.26, 2.36, 0], [-0.38, 2.31, 0.035], [-0.58, 2.18, 0.025],
            [-0.97, 2.12, 0.025], [-1.21, 1.99, 0.04], [-1.2, 1.94, 0.32],
            [-1.1, 1.91, 0.46], [-0.96, 1.87, 0.45], [-0.84, 1.85, 0.22], [-0.8, 1.85, 0]]],
    },
];
const hole: Hole = {
    n: 13, name: 'Kaninkaos', theme: 'rabbits', par: 3,
    tip: 'Följ gräset eller slå när öronen står upp!',
    tee, cup, rides, winds: true,
    posts: [{ at: [-0.522, 2.56], r: 0.138, tall: 0.108 }],
    decks: [{
        id: 'meadow', ring,
        walls: [[[-1.85, 5.68], [-1.22, 5.5], [-0.44, 5.58], [0.4, 5.77]], [[1.55, 5.77], [2, 5.64]]],
        zones: [
            { k: 'hill', c: [-1.05, 3.09, 0.91], h: 0.34 },
            { k: 'hill', c: [-0.09, 3.63, 0.72], h: 0.24 },
            { k: 'hill', c: [-1.38, 4.84, 0.72], h: 0.19 },
            // Spoil at the back of each burrow, shallow enough to putt across.
            { k: 'hill', c: [-0.28, 2.56, 0.235], h: 0.035 },
            { k: 'hill', c: [0.743, 3.68, 0.185], h: 0.032 },
            { k: 'hill', c: [-0.62, 5, 0.234], h: 0.034 },
            { k: 'hill', c: [0.07, 6.255, 0.152], h: 0.024 },
            { k: 'hill', c: [-1.26, 2.12, 0.223], h: 0.034 },
            { k: 'funnel', c: [...cup, 0.69], h: 0.052 },
        ],
    }],
    line: [tee, [1.55, 2.97], [0.51, 6.52], cup],
    opening: [{ eye: [0, 0.46, 5.5], at: [0, 3.56, 0], s: 2 }, { eye: [1, 4.3, 4.2], at: [-0.6, 6.4, 0], s: 1.7 }],
    ways: {
        safe: [{ aim: 0.769, v: 1.85, t: 0 }, { aim: -0.288, v: 1.925, t: 5 }, { aim: -1.405, v: 1.23, t: 10 }],
        daring: [{ aim: 0.2895, v: 3.26, t: 4.93 }], moment: 'kick',
    },
};
export default hole;
