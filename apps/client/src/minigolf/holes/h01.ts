import type { Hole, P2 } from '../course.ts';
import { arc } from './shapes.ts';

const period = 8, stop = 2.4;
const tee: P2 = [-0.88, 0.55], cup: P2 = [1.32, 5.85];
const crossing = 2.9;
const hole: Hole = {
    n: 1, name: 'Tuff tuff, alla ombord!', theme: 'express', par: 2, easy: true,
    tip: 'Vänta på fri väg eller sikta på vagnen till höger!',
    tee, cup, line: [tee, [-0.88, 4.65], [-0.55, 5.5], [0.2, 5.85], cup],
    decks: [{
        id: 'station',
        ring: [
            [-1.52, 0.28], [-1.24, 0.05], [-0.54, 0.05],
            [1.12, 2.32], [0.88, 3.1], [0.4, 3.1], [-0.24, 3.56],
            ...arc(0.26, 4.62, 0.5, Math.PI, Math.PI / 2, 8),
            ...arc(1.32, 5.85, 0.73, -Math.PI / 2, Math.PI / 2, 20),
            ...arc(0.44, 4.62, 1.96, Math.PI / 2, Math.PI, 24),
        ],
        zones: [
            { k: 'hill', c: [0.78, 3.01, 0.86], h: 0.11 },
            { k: 'hill', c: [...cup, 0.59], h: -0.035 },
        ],
    }],
    movers: [
        { k: 'gate', p0: [-0.69, 2.55], len: 0.8, r: 0.032, period, phase: 0.1, on: 1.3, look: 'boom' },
        { k: 'gate', p0: [-0.69, 3.25], len: 0.8, r: 0.032, period, phase: 0.1, on: 1.3, look: 'boom' },
        // Only the level part between the booms. The engine is ahead of the wagon.
        { k: 'run', p0: [-0.28, crossing], p1: [-1.82, crossing], len: 0.26, r: 0.112,
            period, phase: -0.5, on: 0.55, tall: 0.24, look: 'express' },
        { k: 'gate', p0: [0.29, crossing], len: 0.083, r: 0.104, period, phase: stop, on: stop, tall: 0.32, look: 'engine' },
    ],
    plates: [{ id: 'clear', c: [-0.88, crossing, 0.64] }],
    rides: [{
        id: 'express', mouth: [0.68, 2.86, 0.18],
        clock: { period, on: stop, phase: stop }, leaves: { period, on: 0 },
        carry: 2.8,
        ways: [[
            [0.68, crossing, 0.19], [0.25, crossing, 0.129], [-0.35, crossing, 0.085],
            [-1.2, crossing, 0.085], [-1.59, crossing, 0.23], [-1.91, 3.07, 0.33],
            [-2, 3.5, 0.44], [-2, 4.4, 0.75], [-1.75, 4.93, 0.84],
            [-0.82, 5.4, 0.85], [-0.21, 6.36, 0.68], [0.56, 6.84, 0.49],
            [1.32, 6.84, 0.33],
        ]],
        throws: [{ to: [1.32, 6.05, 0], top: 0.4 }],
    }],
    ways: {
        moment: 'express',
        safe: [{ aim: 0, v: 2.8, t: 2 }, { aim: 2.11, v: 0.84, t: 8 }],
        daring: [{ aim: 0.5934, v: 3.45, t: 6 }],
    },
    opening: [
        { eye: [1.32, 4.2, 2], at: [1.32, 6.3, 0.14], s: 1.7 },
        { eye: [-0.25, 1.2, 4.3], at: [-0.12, 4.35, 0], s: 1.8 },
    ],
};
export default hole;
