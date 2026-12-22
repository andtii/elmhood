import type { Hole, P2 } from '../course.ts';
import { arc } from './shapes.ts';

const period = 8, stop = 2.4;
const tee: P2 = [-0.88, 0.55], cup: P2 = [1.32, 5.85];
const crossing = 2.9;
const hole: Hole = {
    n: 1, name: 'Tuff tuff, alla ombord!', theme: 'station', par: 2, easy: true,
    tip: 'Vänta på fri väg eller sikta på vagnen till höger!',
    tee, cup, line: [tee, [-0.88, 4.65], [-0.55, 5.5], [0.2, 5.85], cup],
    decks: [{
        id: 'station',
        ring: [
            [-1.52, 0.28], [-1.24, 0.05], [-0.54, 0.05],
            [1.12, 2.32], [0.9, 2.74], [0.46, 2.74], [-0.24, 3.38],
            ...arc(0.26, 4.62, 0.5, Math.PI, Math.PI / 2, 8),
            ...arc(1.32, 5.85, 0.73, -Math.PI / 2, Math.PI / 2, 20),
            ...arc(0.44, 4.62, 1.96, Math.PI / 2, Math.PI, 24),
        ],
        zones: [
            { k: 'hill', c: [0.8, 2.85, 0.86], h: 0.11 },
            { k: 'hill', c: [...cup, 0.59], h: -0.035 },
        ],
    }],
    movers: [2.56, 3.24].map((y) => ({
        k: 'gate', p0: [-0.86, y], len: 0.65, r: 0.032, period, phase: 0.1, on: 1.3, look: 'boom',
    })),
    plates: [{ id: 'clear', c: [-0.88, crossing, 0.64] }],
    rides: [{
        id: 'express', mouth: [0.68, 2.69, 0.18],
        clock: { period, on: stop, phase: stop }, leaves: { period, on: 0 },
        carry: 2.8,
        ways: [[
            [0.68, crossing, 0.25], [0.25, crossing, 0.21], [-0.35, crossing, 0.085],
            [-1.2, crossing, 0.085], [-1.59, crossing, 0.23], [-1.91, 3.07, 0.33],
            [-2, 3.5, 0.44], [-2, 4.65, 0.75], [-1.86, 5.78, 0.84],
            [-1.36, 6.46, 0.77], [-0.45, 6.83, 0.65], [0.56, 6.84, 0.49],
            [1.32, 6.84, 0.33],
        ]],
        throws: [{ to: [1.32, 6.05, 0], top: 0.4 }],
    }],
    opening: [
        { eye: [1.32, 4.2, 2], at: [1.32, 6.3, 0.14], s: 1.7 },
        { eye: [-0.25, 1.2, 4.3], at: [-0.12, 4.35, 0], s: 1.8 },
    ],
};
export default hole;
