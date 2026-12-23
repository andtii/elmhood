import type { Hole } from '../course.ts';
import { arc } from './shapes.ts';

const bend = arc(0, 4.5, 1.4, Math.PI, 0, 10);
const hole: Hole = {
    n: 7, name: 'Biltvätten', theme: 'wash', par: 3,
    tip: 'Följ kurvan eller studsa mot däcket när det lyser grönt!',
    tee: [-1.05, 0.8], cup: [1.4, 0.86], cupDeck: 'road', winds: true,
    line: [[-1.05, 0.8], [-1.14, 2.45], ...bend, [1.22, 3.65], [1.4, 0.86]],
    decks: [
        { id: 'start', ring: [[-2.22, 0.42], [-1.9, 0.1], [-0.98, 0.1], [-0.74, 0.34],
            [-0.74, 1.46], [-0.37, 1.94], [-0.42, 2.94], [-0.74, 3.55], [-2.06, 3.55], [-2.22, 2.8]], open: [7], zones: [{ k: 'boost', box: [-2.2, 2.68, -0.75, 3.54], ax: 0, ay: 5.2 }] },
        { id: 'bend', ring: [[-2.06, 3.55], [-0.74, 3.55], ...arc(0, 4.5, 0.74, Math.PI, 0, 16),
            [0.74, 3.55], [2.06, 3.55], ...arc(0, 4.5, 2.06, 0, Math.PI, 32)], open: [0, 19],
            zones: [{ k: 'trough', line: [[-1.4, 3.55], ...bend, [1.4, 3.55]], r: 0.66, h: 0.24, ends: 0.9 }] },
        { id: 'road', ring: [[2.06, 3.55], [0.74, 3.55], [0.74, 1.55], ...arc(1.4, 0.94, 0.88, Math.PI * 0.77, Math.PI * 2.23, 24)], open: [0],
            zones: [
                { k: 'ridge', from: [0, 2.66], to: [0, 2.94], h: 0.014 },
                { k: 'ridge', from: [0, 3.12], to: [0, 3.4], h: 0.014 },
                { k: 'funnel', c: [1.4, 0.86, 0.75], h: 0.034 },
            ] },
    ],
    posts: [{ at: [-1.85, 2.18], r: 0.34, kick: 1.65, id: 'tyre' }],
    movers: [
        { k: 'gate', p0: [-0.75, 2.04], len: 0.42, ang: 1.01, r: 0.035, on: 1.8, period: 5, phase: 1.8, look: 'bar' },
        { k: 'sine', p0: [1.82, 2.05], p1: [1.82, 2.44], len: 0.1, ang: Math.PI / 2, r: 0.12, period: 3.4, deck: 'road', look: 'car' },
    ],
    rides: [{ id: 'wash', mouth: [-0.37, 2.15, 0.25], clock: { period: 5, on: 3.2 },
        ways: [[[-0.47, 2.15, 0], [0, 2.15, 0.055], [0.6, 2.15, 0.055], [0.94, 2.1, 0.015], [1.12, 1.91, 0]]],
        most: 4.1, carry: 0.37, out: 0.8 }],
    plates: [{ id: 'bump', deck: 'road', c: [1.4, 3.26, 0.66] }],
    opening: [{ eye: [1.4, -0.5, 2.1], at: [1.4, 1.7, 0], s: 1.4 },
        { eye: [-2.6, 1.1, 2], at: [0, 2.15, 0], s: 1.5 },
        { eye: [0, 2, 3.8], at: [0, 5, 0], s: 1.5 }],
};
export default hole;






