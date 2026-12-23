import type { Deck, Hole, P2, P3, Ride } from '../course.ts';
import { arc, lane } from './shapes.ts';

const centre = 4.42, tee: P2 = [1.01, 0.65], cup: P2 = [0, centre];
const steps = 36, width = 0.38, first = 10, second = 19;
const shelf = 0.55, top = 0.89;
const turn: P2[] = [[1.82, 3.04]];
for (let i = 0; i <= steps; i++) {
    const a = i * 3 * Math.PI / steps, r = 1.82 - 1.29 * i / steps;
    turn.push([r * Math.cos(a), centre + r * Math.sin(a)]);
}
const rim = lane(turn, width);
const outer = (i: number) => rim[i]!, inner = (i: number) => rim[rim.length - i - 1]!;
function curl(id: string, a: number, b: number, h: number, rise: number): Deck {
    const line = turn.slice(a, b + 1);
    return {
        id, h, ring: [...rim.slice(a, b + 1), ...rim.slice(rim.length - b - 1, rim.length - a)],
        open: [b - a, 2 * line.length - 1],
        zones: rise ? [{ k: 'ice', box: [-3, 0, 3, 8] }, { k: 'climb', line, rise }, { k: 'trough', line, h: 0.021, r: width, ends: 0.3 }] : [{ k: 'sand', c: [...line[4]!, 0.55] }],
    };
}
const end = turn.length - 1;
const tray: Deck = {
    id: 'tray', ring: [outer(0), inner(0), [1.36, 2.85], [1.1, 2.59], [-0.74, 2.59],
        ...arc(-0.74, 2.06, 0.53, Math.PI / 2 + 0.25, Math.PI, 5),
        ...arc(-0.74, 0.65, 0.53, Math.PI, Math.PI * 1.5, 6),
        ...arc(1.43, 0.89, 0.77, -Math.PI / 2, 0, 7)], open: [0],
    zones: [{ k: 'sand', box: [-1.3, 0.1, 2.21, 0.51] }, { k: 'ridge', from: [1.8, 2.75], to: [1.8, 3.0], h: 0.013 }],
};
function dough(id: string, need: number, most: number, to: P3): Ride {
    return { id, deck: 'tray', mouth: [-0.18, 2.2, 0.153], need, most, carry: 0.19,
        ways: [[[-0.105, 2.1, 0], [-0.18, 2.2, 0.076], [-0.22, 2.27, 0.035]]],
        throws: [{ to, top: 2.04 }],
    };
}
const hole: Hole = {
    n: 17, name: 'Kanelbullespiralen', theme: 'bun', par: 3, tee, cup, cupDeck: 'sugar', teeV: 4.46, winds: true,
    tip: 'Följ kanten upp eller studsa på degen!',
    decks: [tray, curl('crust', 0, first, 0, shelf), curl('rest', first, second, shelf, 0),
        curl('swirl', second, end, shelf, top - shelf),
        { id: 'sugar', h: top, open: [0], ring: [outer(end), inner(end), ...arc(0, centre, 0.457, 2.32, -1.64, 15), [-0.38, 3.92], [-0.65, 4], [-0.82, 4.18]],
            zones: [{ k: 'funnel', c: [...cup, 0.41], h: 0.017 }] }],
    movers: [{ k: 'run', deck: 'rest', look: 'pin', p0: [-1.09, 5.45], p1: [-1.36, 4.86], period: 5.4, on: 1.15, len: 0.18, r: 0.082, ang: -0.44 }],
    rides: [dough('boing', 2.86, 3.31, [0.01, 4.23, top]), dough('short', 2.25, 2.86, [0.2, 3.33, 0.61])],
    legV: [4.27, ...turn.map((_, i) => i <= 14 ? 4.96 : i < second ? 4.68 : i < end - 3 ? 3.15 : 0)],
    line: [tee, ...turn, cup],
    opening: [{ eye: [0, 0.24, 6], at: [0, 3.25, 0.4], s: 2.2 }, { eye: [0.83, 2.55, 4.2], at: [0, 4.36, 0.83], s: 1.7 }],
    ways: { safe: [{ aim: 0.30, v: 4.42, t: 0 }, { aim: 1.952, v: 4.979, t: 6 }, { aim: -2.065, v: 0.617, t: 12 }], daring: [{ aim: -0.655, v: 3.24, t: 0 }, { aim: -0.111, v: 0.617, t: 6 }], moment: 'boing' },
};
export default hole;
