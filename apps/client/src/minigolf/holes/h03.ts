import type { Hole, P2 } from '../course.ts';
import { rect } from './shapes.ts';

const tee: P2 = [-1, 0.48], cup: P2 = [-0.75, 6.32];
const fall = { on: 'books', after: 2.5 };
const height = 0.46;
const hole: Hole = {
    n: 3, name: 'Stora bokraset', par: 3, theme: 'library',
    tip: 'Följ pilarna eller slå hårt på den röda boken!',
    tee, cup, cupDeck: 'shelf', winds: true,
    line: [tee, [-0.55, 2.58], [1.32, 2.58], [1.4, 6.24], cup],
    decks: [
        { id: 'aisles', ring: [
            [-1.6, 0.08], [-0.55, 0.08], [-0.3, 0.33], [-0.3, 1.48], [0.14, 1.92],
            [1.08, 1.92], [2.12, 2.96], [2.12, 3.8], [0.64, 3.8], [0.64, 3.48],
            [0.36, 3.2], [-0.18, 3.2], [-1.42, 3.2], [-1.88, 3.2], [-1.88, 0.36],
        ], open: [7, 11], h: 0.14, zones: [
            // The tee end rises just enough to bring the rebound back to the book.
            { k: 'ramp', box: [-2, 0, 3, 2.32], along: 'y', rise: -0.14 },
            { k: 'boost', box: [-0.26, 2, 0.58, 3.1], ax: 2.8, ay: 0 },
            { k: 'boost', box: [0.74, 3.23, 2, 3.64], ax: 0, ay: -0.75 },
        ] },
        { id: 'atlas', ring: rect(0.64, 3.8, 2.12, 5.45), open: [0, 2],
            zones: [{ k: 'ramp', box: [0, 3.8, 3, 5.45], along: 'y', rise: height }] },
        { id: 'bridge', ring: rect(-1.42, 3.2, -0.18, 5.45), open: [0, 2], when: fall,
            zones: [{ k: 'ramp', box: [-2, 3.2, 0, 5.45], along: 'y', rise: height }] },
        { id: 'shelf', ring: [
            [-1.42, 5.45], [-0.18, 5.45], [0.64, 5.45], [2.12, 5.45],
            [2.12, 5.97], [0.92, 7.17], [-1.37, 7.17], [-1.84, 6.7], [-1.84, 5.87],
        ], open: [0, 2], h: height, zones: [{ k: 'funnel', c: [...cup, 0.84], h: 0.075 }] },
    ],
    posts: [{ at: [-1.61, 2.91], r: 0.23, tall: 0.8, id: 'books', need: 3.55, when: { on: 'books', not: true } }],
    keeps: ['books'],
    movers: [
        // The two brass bookends sink out of sight when the bridge lands.
        ...['aisles', 'shelf'].map((deck, i) => ({
            k: 'gate' as const, deck, p0: [-0.8, i ? 5.45 : 3.2] as P2, len: 0.62, r: 0.04, tall: 0.11,
            period: 1, on: 1, when: { ...fall, not: true }, look: 'bookend',
        })),
        { k: 'sine', p0: [0.92, 3.73], p1: [1.84, 3.73], len: 0.105, r: 0.065, period: 5, look: 'trolley' },
    ],
    ways: {
        safe: [{ aim: 19 * Math.PI / 180, v: 2.25, t: 0 }, { aim: -Math.PI / 18, v: 3.25, t: 10 }, { aim: -1.55, v: 1.25, t: 16 }],
        daring: [{ aim: -14 * Math.PI / 180, v: 3.9, t: 0 }, { aim: -0.0046, v: 3.15, t: 8 }],
        moment: 'books',
    },
    opening: [{ eye: [2.2, 3.4, 4], at: [-0.55, 6, 0.5], s: 1.7 }, { eye: [0, 1, 5.2], at: [0, 3.4, 0], s: 1.8 }],
};
export default hole;
