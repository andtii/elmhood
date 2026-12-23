import type { Hole, P2, Post } from '../course.ts';

const tee: P2 = [-0.86, 0.5], cup: P2 = [0.08, 5.48];
const tin = (x: number): Post => ({
    at: [x, 4], r: 0.22, tall: x ? 0.4 : 1.2, deck: 'stall',
    id: 'tins', when: { on: 'tins', not: true }, need: 0.55, through: x ? 0.16 : 0.225,
});

const hole: Hole = {
    n: 5, name: 'Kasta burk', theme: 'tins', par: 3, easy: true,
    tip: 'Slå omkull burkarna eller hoppa mot den översta!',
    tee, cup, cupDeck: 'stall', winds: true,
    line: [tee, [-0.51, 4], cup],
    decks: [
        { id: 'counter', open: [4, 5, 6], ring: [
            [-1.24, 0], [-0.36, 0], [1.32, 1.32], [1.6, 1.94], [1.15, 2.89], [-0.065, 2.89], [-0.43, 2.89], [-1.6, 2.89], [-1.6, 0.36],
        ] },
        { id: 'stall', open: [0, 2, 4], ring: [
            [-1.6, 2.89], [-0.43, 2.89], [-0.28, 3.45], [0.04, 3.45], [-0.065, 2.89], [1.15, 2.89], [1.15, 2.9],
            [0.67, 3.78], [0.67, 4.22], [1.15, 4.82], [1.15, 5.8], [0.65, 6.3],
            [-0.65, 6.3], [-1.15, 5.8], [-1.15, 4.82], [-0.67, 4.22], [-0.67, 3.78],
            [-1.6, 2.9],
        ], zones: [
            { k: 'trough', line: [[0, 4.25], cup, [0.08, 7]], r: 0.54, h: 0.09, ends: 0.52 },
            { k: 'funnel', c: [...cup, 0.32], h: 0.05 },
        ] },
        { id: 'jump', ring: [[-0.43, 2.89], [-0.065, 2.89], [0.04, 3.45], [-0.28, 3.45]], open: [0, 2],
            zones: [{ k: 'ramp', box: [-1, 2.89, 1, 3.45], along: 'y', rise: 0.65 }] },
    ],
    posts: [tin(-0.44), tin(0), tin(0.44)], keeps: ['tins'],
    ways: {
        safe: [{ aim: 0.09774, v: 4.1, t: 0 }, { aim: 0.44, v: 1.24, t: 5 }],
        daring: [{ aim: 0.24435, v: 5.5, t: 0 }],
        moment: 'tins',
    },
    opening: [{ eye: [-1.2, 0.6, 3.8], at: [0, 3.5, 0.4], s: 1.7 }, { eye: [0.6, 2.75, 3.5], at: [0, 4.95, 0.25], s: 1.8 }],
};
export default hole;
