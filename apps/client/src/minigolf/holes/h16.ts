import type { Hole, P3, Ride } from '../course.ts';
import { arc } from './shapes.ts';

const cx = 0.53, cy = 2.64, radius = 1.055;
const height = (r: number) => 0.92 - 0.62 * (1 - r / radius) ** 2;

// The tangent is shared. Each extra lap pulls the ball into a tighter orbit.
function whirl(id: string, laps: number, carry: number, need?: number, most?: number): Ride {
    const path: P3[] = [];
    for (let i = 0; i <= 36 * laps; i++) {
        const f = i / (36 * laps), a = Math.PI + 0.23 - f * laps * 2 * Math.PI;
        const r = 0.897 - 0.805 * f;
        path.push([cx + r * Math.cos(a), cy + r * Math.sin(a), height(r)]);
    }
    const [x, y] = path[0]!;
    return { id, mouth: [x, y, 0.133], deck: 'plaza', carry, need, most, out: 0.51, ways: [[...path, ...drain(laps)]] };
}

function drain(laps: number): P3[] {
    const x = laps === 3 ? 0.37 : laps === 2 ? -0.09 : 1.53;
    const y = laps === 3 ? 5.69 : laps === 2 ? 5.22 : 5.23;
    return [[cx, cy, 0.30], [cx, cy, 0.214], [cx + 0.23, cy - 0.12, 0.146],
        [1.32, 2.41, 0.113], [1.62, 2.67, 0.11], [1.66, 3.12, 0.1],
        [1.53, 3.54, 0.1], [x, 4.41, 0.33], [x, 4.96, 0.307], [x, y, 0.1]];
}

const hole: Hole = {
    n: 16, name: 'Fontänfintan', par: 3, theme: 'square',
    tip: 'Ta gången till vänster eller följ pilen. Tre varv är bäst!',
    tee: [0.53, 0.55], cup: [0.37, 6.46], cupDeck: 'garden',
    winds: true, teeV: 1.922, line: [[0.53, 0.55], [-1.546, 2.15], [-1.49, 3.62], [-1.27, 4.82], [-1.16, 6.78], [-0.38, 6.84], [0.36, 5.64], [0.37, 6.46]],
    opening: [
        { eye: [1.94, 1.05, 4.86], at: [0, 4.59, 0.54], s: 2 },
        { eye: [-0.63, -0.16, 3.77], at: [0, 3.03, 0.81], s: 1.8 },
    ],
    decks: [
        { id: 'plaza', legs: true, drain: [cx, cy, 0.125], h: 0.92, open: [13], ring: [
            [-0.54, 0.11], [0.87, 0.11], [1.19, 0.61], [1.51, 1.31], [1.59, 2.52],
            [1.49, 3.08], [1.11, 3.52], [0.56, 3.71], [-0.03, 3.55], [-0.42, 3.16],
            [-0.62, 2.69], [-0.44, 1.78], [-0.91, 2.16], [-1, 2.74], [-2.04, 2.74],
            [-1.94, 2.02], [-1.62, 1.29], [-1.12, 0.51],
        ], zones: [{ k: 'funnel', c: [cx, cy, radius], h: 0.62 }] },
        { id: 'walk', h: 0.92, open: [0, 5], ring: [
            [-2.04, 2.74], [-1, 2.74], [-1.04, 3.32], [-1.12, 3.94], [-0.71, 4.49],
            [-0.48, 4.87], [-1.69, 4.87], [-1.96, 4.36], [-2.08, 3.51],
        ], zones: [{ k: 'rise', from: [0, 2.74], to: [0, 4.87], h: -0.82 }, { k: 'sand', box: [-2.2, 3.45, 0, 4.92] }] },
        { id: 'garden', h: 0.1, open: [0], ring: [
            [-1.69, 4.87], [-0.48, 4.87], [0.54, 4.77], [1.48, 4.84],
            ...arc(0.13, 6.03, 1.88, -0.49, 0.54, 6), [1.24, 7.24], [0.38, 7.49], [-0.54, 7.41],
            [-1.28, 7.13], [-1.79, 6.55], [-1.91, 5.81],
        ], zones: [{ k: 'sand', box: [-2, 7.044, 2, 7.6] }, { k: 'sand', box: [-2.2, 4.86, -0.65, 5.03] }, { k: 'funnel', c: [0.37, 6.46, 0.355], h: 0.039 }] },
    ],
    posts: [{ at: [-0.31, 6.08], r: 0.134, deck: 'garden' }, { at: [1.01, 5.96], r: 0.135, deck: 'garden' }],
    plates: [{ id: 'walkway', c: [-1.49, 2.42, 0.55], deck: 'plaza' }],
    rides: [
        whirl('three', 3, 3.49, 2.84, 3.32), whirl('two', 2, 2.91, 1.78, 3.94), whirl('one', 1, 1.76),
        { id: 'sink', mouth: [cx, cy, 0.19], deck: 'plaza', ways: [drain(1)], carry: 1.22, out: 0.51 },
    ],
    ways: {
        safe: [{ aim: -0.914, v: 1.922, t: 0 }, { aim: 0.27, v: 1.85, t: 0 }, { aim: 0.21828, v: 0.583, t: 0 }],
        daring: [{ aim: -0.432, v: 3.4, t: 0 }, { aim: 0, v: 0.765, t: 0 }], moment: 'three',
    },
};
export default hole;
