import type { Hole } from '../course.ts';
import { arc } from './shapes.ts';

const hole: Hole = {
    n: 8, name: 'Pannkakskastet', theme: 'pancakes', par: 3,
    tip: 'Ta backen till höger eller slå när kocken sänker pannan!',
    tee: [0, 0.5], cup: [0.37, 6.35], cupDeck: 'stack',
    winds: true, line: [[0, 0.5], [1.12, 3.56], [0.68, 5.6], [0.37, 6.35]],
    decks: [
        {
            id: 'counter',
            ring: [[-0.44, 0], [0.44, 0], [0.93, 0.62], [1.99, 2.98], [1.99, 3.68],
                [1.69, 4.26], [-0.17, 4.26], [-0.52, 4.86], [-1.8, 3.92],
                [-1.8, 3.63], [-1.04, 2.36], [-0.78, 0.65]],
            open: [5], zones: [{ k: 'rise', from: [0, 3.6], to: [0, 1.4], h: 0.18 }, { k: 'sand', c: [-0.35, 4.25, 0.54] }],
        },
        {
            id: 'board', ring: [[-0.17, 4.26], [1.69, 4.26], [1.23, 5.6], [-0.63, 5.6]],
            open: [0, 2], zones: [{ k: 'ramp', along: 'y', box: [-1, 4.26, 2, 5.6], rise: 0.42 }],
        },
        {
            id: 'stack', h: 0.42, open: [28], zones: [{ k: 'funnel', c: [0.37, 6.35, 0.74], h: 0.15 }, { k: 'sand', box: [-1, 6.8, 1.6, 8] }],
            ring: arc(0.3, 6.25, Math.hypot(0.93, 0.65), -Math.atan2(0.65, 0.93), Math.PI + Math.atan2(0.65, 0.93), 28),
        },
    ],
    posts: [
        { at: [0.07, 2.47], r: 0.31, tall: 0.28 },
        { at: [1.51, 2.79], r: 0.16, tall: 0.39, id: 'egg', need: 2 },
        { at: [-1.34, 3.46], r: 0.14, tall: 0.34 },
    ],
    plates: [{ id: 'flour', c: [-0.35, 4.25, 0.54] }, { id: 'bend', c: [1.12, 3.56, 0.53] }],
    rides: [{
        id: 'flip', mouth: [-0.99, 4, 0.112], need: 2.85, most: 3.52, clock: { period: 6, on: 3 },
        carry: 1.15, ways: [[[-0.99, 4, 0], [-1.15, 4.34, 0.15], [-1.2, 4.5, 0.34], [-1, 4.74, 0.58], [-0.72, 4.99, 1.02]]],
        throws: [{ to: [-0.49, 5.87, 0.42], top: 2.65 }],
    }],
    ways: {
        safe: [{ aim: Math.PI / 9, v: 1.42, t: 0 }, { aim: -0.3, v: 2.95, t: 7 }, { aim: 1.56, v: 0.65, t: 13 }],
        daring: [{ aim: -0.27576, v: 3.35, t: 0 }, { aim: 1.83, v: 0.65, t: 7 }],
        moment: 'flip',
    },
    opening: [{ eye: [1.8, 4.3, 2.6], at: [0.3, 6.4, 0.42], s: 1.6 }, { eye: [0, 1, 2.4], at: [-0.45, 4, 0], s: 1.8 }],
};
export default hole;
