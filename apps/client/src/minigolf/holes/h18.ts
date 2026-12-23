import type { Hole, P2, P3, Ride } from '../course.ts';
import { arc, coil } from './shapes.ts';

const street: P2[] = [[-0.32, 0.58], [-1.10, 2.45], [-1.17, 2.96], [-0.92, 3.42],
    [0.31, 4.12], [0.71, 4.55], [0.72, 4.98], [0.54, 5.38], [0, 6.16]];
const aim: P3[] = [[-1.42, 5.56, 0], [-0.59, 5.89, 0], [-1.12, 6.72, 0.66], [0.59, 5.95, 0], [1.52, 5.66, 0]];
const cannon: Ride = {
    id: 'gun', deck: 'town', mouth: [0.74, 1.77, 0.043], every: 1.4, carry: 0.56, most: 5.05,
    ways: aim.map(([x, y]) => {
        const a = Math.atan2(x - 0.74, y - 1.77);
        return [[0.74, 1.77, 0.52], [0.74, 1.77, 0.69], [0.74 + 0.54 * Math.sin(a), 1.77 + 0.54 * Math.cos(a), 1.08]];
    }),
    throws: aim.map((to) => ({ to, top: 2.48 })),
};
// A short give in the target absorbs the landing before the ball rolls on.
function catchBall(id: string, x: number, y: number, out: number): Ride {
    return { id, when: { on: 'gun' }, deck: 'town', mouth: [x, y, 0.116], ways: [[[x, y, 0], [x, y + 0.068, 0]]], carry: 0.31, out };
}
const hole: Hole = {
    n: 18, theme: 'finale', name: 'Hem till Älmhult!', par: 3,
    tip: 'Följ gatan eller slå in i kanonen när lampan lyser grönt.',
    tee: street[0]!, cup: [0, 6.16], cupDeck: 'town', line: street, winds: true, teeV: 4.28, legV: [0, 3.2, 3.2, 2.98, 1.9],
    opening: [
        { eye: [1.73, 1.48, 4.12], at: [0, 5.38, 0.1], s: 2 },
        { eye: [-0.66, -0.8, 3.8], at: [0, 3.5, 0.32], s: 1.8 },
    ],
    decks: [
        { id: 'town', h: 0, ring: [
            [-1.27, 0.1], [0.36, 0.1], [0.89, 0.31], [1.26, 0.82], [1.305, 1.28], [0.938, 2.19],
            [0.75, 2.36], [0.33, 2.45], [-0.6, 2.55], [-0.675, 2.82], [-0.12, 3.35],
            [0.76, 3.72], [1.18, 4.08], [1.32, 4.52], [1.31, 4.88],
            [1.84, 5.16], [2.03, 5.65], [1.94, 6.43], [1.47, 7.01], [0.69, 7.38],
            [-0.54, 7.38], [-1.46, 7.21], [-1.9, 6.61], [-2.04, 5.64], [-1.72, 5.1],
            [-0.25, 4.99], [0.03, 4.76], [-0.16, 4.47], [-1.25, 4.02], [-1.92, 3.535],
            [-1.675, 2.97], [-1.8, 0.86], [-1.61, 0.34],
        ], zones: [
            { k: 'rise', from: [0, 4.82], to: [0, 2.12], h: 0.52 },
            { k: 'hill', c: [-1.87, 3.42, 0.8], h: 0.123 },
            { k: 'hill', c: [1.53, 4.57, 0.86], h: 0.107 },
            { k: 'sand', box: [-0.4, 1.91, 1.52, 2.54] },
            { k: 'sand', box: [-2.1, 2.91, 1.48, 4.79] },
            { k: 'funnel', c: [0, 6.16, 0.58], h: 0.069 },
            { k: 'sand', box: [-2.1, 6.94, 2.1, 7.6] },
        ] },
        { id: 'roof', open: [0, 15], ring: arc(-1.12, 6.72, 0.244, 0, Math.PI * 2 * 15 / 16, 15), h: 0.66 },
    ],
    pads: [{ id: 'pond', c: [-1.42, 5.56, 0.175], deck: 'town', throw: { to: [-1.42, 5.84, 0], top: 0.31 } }],
    rides: [
        cannon, catchBall('west', -0.59, 5.89, 0.34), catchBall('east', 0.59, 5.95, 0.44), catchBall('hay', 1.52, 5.66, 0.48),
        { id: 'tower', deck: 'roof', mouth: [-1.12, 6.72, 0.18], carry: 1.72, out: 0.44, ways: [
            [[-1.12, 6.72, 0.66], ...coil(-1.12, 6.72, 0.37, 0, Math.PI * 1.52, 0.78, 0.025, 28), [-0.98, 6.3, 0]],
        ] },
    ],
    plates: [{ id: 'street', c: [-1.1, 2.71, 0.71], deck: 'town' }],
    ways: { safe: [{ aim: -0.395, v: 4.28, t: 0 }, { aim: -0.06508, v: 1.86, t: 0 }, { aim: -0.773, v: 1.112, t: 0 }], daring: [{ aim: 0.7277, v: 4.6, t: 1.73 }, { aim: 1.423, v: 0.804, t: 0 }], moment: 'gun' },
};
export default hole;
