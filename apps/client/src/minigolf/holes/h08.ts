import type { Hole, Zone } from '../course.ts';
import { arc } from './shapes.ts';

const slope: Zone = { k: 'ramp', along: 'y', box: [-2, 0, 2, 3.35], rise: -0.3 };
const hole: Hole = {
    n: 8, name: 'Pannkakskastet', theme: 'pancakes', par: 3,
    tip: 'Ta backen till höger eller slå när kocken sänker pannan!',
    tee: [0, 0.5], cup: [0.37, 6.35], cupDeck: 'stack',
    winds: true, line: [[0, 0.5], [1.05, 3.56], [0.68, 5.6], [0.37, 6.35]],
    decks: [
        {
            id: 'start', h: 0.3, zones: [slope],
            ring: [[-0.44, 0], [0.44, 0], [0.96, 1.86], [0.14, 1.86], [0.12, 1.86], [-0.86, 1.86]], open: [2, 4],
        },
        {
            id: 'counter', h: 0.3,
            ring: [[0.14, 1.86], [0.96, 1.86], [1.73, 3.42], [1.69, 4.26],
                [-0.54, 4.26], [-0.6, 4.58], [-1.62, 4.05], [-1.4, 3.36],
                [-0.86, 1.86], [0.12, 1.86], [-0.35, 3.35], [0.56, 3.35]],
            open: [0, 3, 8], zones: [slope, { k: 'hill', c: [0.1, 2.43, 0.52], h: 0.012 }, { k: 'rise', from: [-0.54, 4.26], to: [-1.6, 4.56], h: 0.1 }, { k: 'sand', c: [-0.27, 4.1, 0.2] }],
        },
        {
            id: 'board', ring: [[-0.54, 4.26], [1.69, 4.26], [1.23, 5.6], [-0.63, 5.6]],
            open: [0, 2], zones: [{ k: 'ramp', along: 'y', box: [-1, 4.26, 2, 5.6], rise: 0.42 }],
        },
        {
            id: 'stack', h: 0.42, open: [28], zones: [{ k: 'funnel', c: [0.37, 6.35, 0.7], h: 0.12 }, { k: 'sand', c: [-0.22, 6.32, 0.32] }, { k: 'hill', c: [0.08, 6.35, 0.2], h: -0.05 }, { k: 'sand', box: [-1, 6.64, 1.6, 8] }],
            ring: arc(0.3, 6.25, Math.hypot(0.93, 0.65), -Math.atan2(0.65, 0.93), Math.PI + Math.atan2(0.65, 0.93), 28),
        },
    ],
    posts: [
        { deck: 'counter', at: [1.45, 3.15], r: 0.16, tall: 0.39, id: 'egg', need: 2 },
        { deck: 'counter', at: [-1.1, 3.06], r: 0.14, tall: 0.34 },
    ],
    plates: [{ id: 'flour', deck: 'counter', c: [-0.27, 4.1, 0.2] }, { id: 'bend', deck: 'counter', c: [1.05, 3.56, 0.53] }],
    rides: [{
        id: 'flip', deck: 'counter', mouth: [-0.99, 4, 0.112], need: 2.85, most: 3.52, clock: { period: 6, on: 3 },
        carry: 1.15, ways: [[[-0.99, 4, 0.02], [-1.1, 4.26, 0.268], [-1.2, 4.5, 0.42], [-1, 4.74, 0.58], [-0.72, 4.99, 1.02]]],
        throws: [{ to: [-0.318, 5.86, 0.42], top: 2.65 }],
    }],
    ways: {
        safe: [{ aim: 19 * Math.PI / 180, v: 1.12, t: 0 }, { aim: -0.30149, v: 2.93685, t: 7 }, { aim: 1.045, v: 0.688, t: 13 }],
        daring: [{ aim: -16.7 * Math.PI / 180, v: 3.22, t: 0 }, { aim: 1.569, v: 0.617, t: 7 }],
        moment: 'flip',
    },
    opening: [{ eye: [1.8, 4.3, 2.6], at: [0.3, 6.4, 0.42], s: 1.6 }, { eye: [0, 1, 2.4], at: [-0.45, 4, 0], s: 1.8 }],
};
export default hole;
