import type { Hole, Zone } from '../course.ts';
import { rect } from './shapes.ts';

const lip: Zone = { k: 'rise', from: [1.46, 0], to: [2.26, 0], h: 0.18 };

const hole: Hole = {
    n: 4, name: 'Hopp i skateparken', theme: 'skate', par: 3,
    tip: 'Hoppa till brädan eller ta backen till höger',
    tee: [-0.8, 0.45], cup: [0.49, 6.74], cupDeck: 'wood', winds: true,
    line: [[-0.8, 0.45], [1.42, 3.5], [1.32, 6.13], [0.49, 6.74]],
    decks: [
        { id: 'park', ring: [[-1.42, 0], [-0.28, 0], [1.88, 1.94], [2.16, 2.65], [-0.31, 2.65], [-0.31, 1.85], [-1.29, 1.85], [-1.58, 1.22], [-1.58, 0.24]], open: [3, 5], h: 0.12, zones: [lip, { k: 'rise', from: [0, 1.85], to: [0, 2.65], h: -0.12 }] },
        { id: 'bowl', ring: [[-0.31, 2.65], [2.16, 2.65], [2.16, 4], [0.48, 4], [0.48, 4.3], [-1.76, 4.3], [-1.98, 3.85], [-1.98, 3.24], [-1.29, 2.65]],
            open: [0, 2, 4, 8], zones: [
                { k: 'trough', line: [[-2, 3.42], [-0.8, 3.54], [-0.31, 3.54]], r: 0.8, h: 0.19, ends: 0.6 },
                lip, { k: 'hill', c: [1.28, 3.5, 0.5], h: -0.016 },
                { k: 'sand', box: [-2, 2.65, 2.2, 3.08] },
            ] },
        { id: 'jump', h: 0.12, ring: rect(-1.29, 1.85, -0.31, 2.65), open: [0, 2],
            zones: [{ k: 'ramp', box: [-1.29, 1.95, -0.31, 2.65], along: 'y', rise: 0.42 }] },
        { id: 'bank', ring: rect(0.48, 4, 2.16, 5.94), open: [0, 2],
            zones: [lip, { k: 'ramp', box: [0.48, 4, 2.16, 5.94], along: 'y', rise: 0.5 }, { k: 'ridge', from: [0, 5.34], to: [0, 5.94], h: 0.055 }] },
        { id: 'wood', h: 0.6, ring: [[-1.76, 4.3], [0.48, 4.3], [0.48, 5.94], [2.16, 5.94], [2.16, 6.64], [1.4, 7.42], [-1.42, 7.42], [-1.76, 6.88]],
            open: [0, 2], zones: [lip, { k: 'ramp', box: [-2, 4.3, 2.3, 5.1], along: 'y', rise: -0.1 },
                // Leave a clear run from the nose of the stopped board to the cup.
                { k: 'sand', box: [-2, 4.65, 0.12, 6.12] }, { k: 'sand', box: [-2, 6.12, -0.14, 6.54] },
                { k: 'sand', box: [-2, 6.54, 0.12, 7.5] }, { k: 'funnel', c: [0.49, 6.74, 0.61], h: 0.082 }] },
    ],
    movers: [{ k: 'sine', p0: [-1.57, 3.42], p1: [1.42, 3.42], period: 7, len: 0.1, r: 0.07, deck: 'bowl', look: 'skater' }],
    plates: [{ id: 'launch', deck: 'jump', c: [-0.8, 2.85, 0.26] }, { id: 'bend', deck: 'bowl', c: [1.32, 3.42, 0.55] }],
    rides: [{ id: 'board', deck: 'wood', mouth: [-0.8, 4.92, 0.22], carry: 0.56, out: 0.32,
        ways: [[[-0.8, 4.92, 0.582], [-0.8, 5.2, 0.56], [-0.66, 5.76, 0.56], [-0.38, 6.18, 0.56], [-0.17, 6.23, 0.5]]] }],
    ways: {
        safe: [{ aim: 0.6109, v: 2.22, t: 0 }, { aim: -0.0873, v: 3.14, t: 6 }, { aim: -1.03, v: 0.96, t: 11 }],
        daring: [{ aim: 0, v: 5.11, t: 0 }, { aim: 0.9, v: 0.93, t: 7 }],
        moment: 'board',
    },
    opening: [{ eye: [0.09, 4.17, 0.96], at: [-0.8, 4.92, 0.58], s: 1.6 }, { eye: [0, 3.1, 5], at: [0, 4, 0], s: 2 }],
};
export default hole;
