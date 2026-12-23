import type { Hole, P2 } from '../course.ts';
import { arc } from './shapes.ts';

const period = 5.4;
const rim = (a: number, b: number, n: number) => arc(-0.6, 2.7, 1.4, a, b, n);

const hole: Hole = {
    n: 6, name: 'Tekoppskarusellen', theme: 'tea', par: 3,
    tip: 'Rulla med karusellen eller slå hårt på grönt!',
    tee: [0.4, 0.5], cup: [0.01, 5.45],
    line: [[0.4, 0.5], [0.24, 1.8], [0.76, 2.7], [1, 3.8], [0.01, 5.45]],
    opening: [
        { eye: [2.4, 4.8, 2.2], at: [0.1, 5, 0], s: 1.1 },
        { eye: [1.9, 1.6, 2.5], at: [0.1, 3.2, 0.35], s: 1.4 },
    ],
    ways: {
        safe: [{ aim: 0, v: 1.8, t: 0 }, { aim: -1.49, v: 1, t: 6 }],
        daring: [{ aim: -0.0593, v: 5.5, t: 0 }],
        moment: 'music',
    },
    decks: [{
        id: 'saucer',
        ring: [
            ...rim(1.04, 2 * Math.PI - 1.25, 30),
            [-0.16, 0.12], [0.62, 0.12],
            ...rim(-0.53, -0.12, 4),
            [1.32, 2.9], [1.57, 3.52],
            // Skew the far rim so a putt hit too hard rebounds beside the cup.
            ...arc(0.1, 5.28, 1.54, -0.3, 3.88, 30).map(([x, y]): P2 => [x - 0.22 * Math.max(0, y - 5.4), y]),
        ],
        walls: [rim(0.46, 0.74, 3)],
        zones: [
            { k: 'turn', c: [-0.6, 2.7, 1.4], period },
            { k: 'funnel', c: [0.01, 5.45, 0.36], h: 0.05 },
            // Steam from the left sends a wayward ball back to the gates before it takes another lap.
            { k: 'wind', box: [-2, 1.65, 0.16, 3.95], ax: 10, ay: -1, up: 0, top: 0.12 },
        ],
    }],
    movers: ['rose', 'mint', 'lemon'].map((id, i) => ({
        k: 'spin', p0: [-0.6, 2.7], orbit: 0.73, len: 0, r: 0.18,
        ang: i * Math.PI * 2 / 3, period, id, look: 'cup',
    })),
    sums: [{ id: 'trio', of: ['rose', 'mint', 'lemon'] }, { id: 'music', of: ['trio', 'gold'], n: 1 }],
    posts: [{ at: [-0.6, 2.7], r: 0.23 }],
    plates: [{ id: 'wide', c: [0.99, 3.05, 0.43] }, { id: 'gold', c: [0.3, 4, 0.14] }],
};
export default hole;
