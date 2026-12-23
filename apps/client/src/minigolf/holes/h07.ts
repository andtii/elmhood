import type { Hole } from '../course.ts';
import { arc } from './shapes.ts';

const bend = arc(0, 4.5, 1.4, Math.PI, 0, 10);
const hole: Hole = {
    n: 7, name: 'Biltvätten', theme: 'wash', par: 3,
    tip: 'Följ kurvan eller studsa mot däcket när det lyser grönt!',
    tee: [-1.05, 0.8], cup: [1.4, 0.86], cupDeck: 'road', winds: true,
    line: [[-1.05, 0.8], [-1.29, 2.45], [-1.6, 4.5], [-1.67, 4.94], ...bend.slice(2), [1.22, 3.65], [1.4, 0.86]],
    decks: [
        { id: 'start', ring: [[-2.22, 0.42], [-1.9, 0.1], [-0.98, 0.1], [-0.74, 0.34],
            [-0.74, 1.53], [-1.035, 1.53], [-1.035, 1.63], [-0.37, 1.94], [-0.42, 2.94], [-0.74, 3.55], [-2.06, 3.55], [-2.22, 2.8]], open: [9], zones: [{ k: 'boost', box: [-2.2, 2.68, -0.37, 3.54], ax: 0, ay: 5.2 }] },
        { id: 'bend', ring: [[-2.06, 3.55], [-0.74, 3.55], ...arc(0, 4.5, 0.74, Math.PI, 0, 16),
            [0.74, 3.55], [2.06, 3.55], ...arc(0, 4.5, 2.06, 0, Math.PI, 32)], open: [0, 19],
            zones: [{ k: 'trough', line: [[-1.4, 3.55], ...bend, [1.4, 3.55]], r: 0.66, h: 0.15, ends: 0.9 }] },
        { id: 'road', ring: [[2.06, 3.55], [0.74, 3.55], [0.74, 1.55], ...arc(1.4, 0.94, 0.88, Math.PI * 0.77, Math.PI * 2.23, 24)], open: [0],
            zones: [
                { k: 'ridge', from: [0, 2.66], to: [0, 2.94], h: 0.014 },
                { k: 'ridge', from: [0, 3.12], to: [0, 3.4], h: 0.014 },
                { k: 'funnel', c: [1.4, 0.86, 0.67], h: 0.033 },
            ] },
    ],
    posts: [{ at: [-1.85, 2.18], r: 0.34, kick: 1.65, id: 'tyre' }],
    movers: [
        { k: 'gate', p0: [-0.75, 2.04], len: 0.42, ang: 1.01, r: 0.035, on: 1.8, period: 5, phase: 1.8, look: 'bar' },
        { k: 'sine', p0: [1.82, 2.05], p1: [1.82, 2.44], len: 0.1, ang: Math.PI / 2, r: 0.12, period: 3.4, deck: 'road', look: 'car' },
    ],
    rides: [{ id: 'wash', when: { on: 'tyre' }, mouth: [-0.37, 2.15, 0.25], clock: { period: 5, on: 3.2 },
        ways: [[[-0.56, 2.15, 0], [-0.43, 2.15, 0.16], [0, 2.15, 0.18], [0.62, 2.15, 0.18], [0.82, 2.09, 0.16], [0.94, 1.95, 0.14]]],
        most: 3.65, carry: 0.36, out: 0.85 }],
    plates: [{ id: 'frog', c: [-1.32, 3.16, 0.76] }, { id: 'bump', deck: 'road', c: [1.4, 3.26, 0.66] }],
    ways: {
        safe: [{ aim: -8.5 * Math.PI / 180, v: 2.25, t: 1 }, { aim: 2.9553, v: 1.26, t: 10 }, { aim: 2.9552, v: 0.9, t: 15 }],
        daring: [{ aim: -22.1 * Math.PI / 180, v: 4.1, t: 1 }, { aim: -3.109, v: 0.82, t: 10 }],
        moment: 'wash',
    },
    opening: [
        { eye: [0, 1.6, 3.5], at: [0, 4.9, 0], s: 1.45 },
        { eye: [-1.4, 0.1, 2.4], at: [-1, 2.15, 0], s: 1.45 },
        { eye: [1.32, -0.65, 1.8], at: [1.3, 1.35, 0], s: 1.65 },
    ],
};
export default hole;
