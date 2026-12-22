// Not on the course: every piece a hole can be made of, once each, small. The tests play it (sim.test.ts), the
// workbench shows it (/bangolf.html?hole=0), and whoever makes a hole reads it first.
import type { Hole } from '../course.ts';
import { rect } from './shapes.ts';

const hole: Hole = {
    n: 0, name: 'Provbiten', theme: 'example', par: 3,
    tip: 'Över hoppet, eller sänk bron',
    decks: [
        // the lane from the tee: its far end open, over a small ramp and a gap
        { id: 'start', ring: rect(-0.5, 0, 0.5, 2.2), open: [2], zones: [{ k: 'ramp', box: [-0.5, 1.7, 0.5, 2.2], along: 'y', rise: 0.12 }] },
        // the bridge that comes down over the gap once the red post has been hit
        { id: 'bridge', ring: [[-0.5, 2.2], [0.5, 2.2], [0.5, 3], [-0.5, 3]], h: 0, open: [0, 2], legs: true, zones: [{ k: 'ramp', box: [-0.5, 2.2, 0.5, 3], along: 'y', rise: -0.12 }, { k: 'ramp', box: [-9, -9, 9, -8], along: 'y', rise: 0.12 }], when: { on: 'red', after: 0.6 } },
        { id: 'green', ring: [[-0.5, 3], [0.5, 3], [1.4, 3], [1.4, 6.6], [-1.4, 6.6], [-1.4, 6], [-1.4, 5.2], [-1.4, 4.4], [-0.75, 4.4], [-0.75, 3.75], [-1.4, 3.75], [-1.4, 3]], open: [0, 5, 7, 9], walls: [[[0.55, 3.0], [0.55, 4.6]]], zones: [{ k: 'turn', c: [-0.6, 5.4, 0.5], period: 6 }] },
        // up on legs, the cup in a dip of it; its near edge open, so what comes too fast falls down on the green again
        { id: 'top', ring: rect(-0.1, 5.4, 1.4, 6.6), h: 0.5, open: [0], legs: true, zones: [{ k: 'funnel', c: [0.6, 6.1, 0.4], h: 0.04 }] },
        // a ferry to a jetty afloat: there the first 4 s of every 7, leaning towards the jetty
        { id: 'ferry', ring: rect(-1.8, 5.2, -1.4, 6), open: [1, 3], legs: true, clock: { period: 7, on: 4 }, zones: [{ k: 'ramp', box: [-1.8, 5.2, -1.4, 6], along: 'x', rise: 0.04 }, { k: 'ramp', box: [-9, 5.2, -8, 6], along: 'x', rise: -0.04 }] },
        // it rocks, and has a smooth rise at one end and a low back across it
        { id: 'jetty', ring: [[-2.3, 4.8], [-1.8, 4.8], [-1.8, 5.2], [-1.8, 6], [-2.3, 6]], open: [2], legs: true, zones: [{ k: 'sway', box: [-2.3, 4.8, -1.8, 6], ax: 0.3, ay: 0, period: 3 }, { k: 'rise', from: [-2.05, 5.3], to: [-2.05, 4.9], h: 0.05 }, { k: 'ridge', from: [-2.05, 5.5], to: [-2.05, 5.9], h: 0.012 }] },
    ],
    cupDeck: 'top',
    posts: [{ at: [-0.3, 1.2], r: 0.06, id: 'red', kick: 1.2 }, { at: [0.0, 4.9], r: 0.08 }],
    keeps: ['red'],
    rides: [
        // carried: a lift up to the cup
        { id: 'lift', mouth: [1.0, 4.9, 0.14], deck: 'green', ways: [[[1.0, 4.9, 0], [1.0, 4.9, 0.5], [1.0, 5.6, 0.5]]], carry: 0.6, out: 0.7 },
        // by its own speed: a loop over a hole in the floor (a track low over a floor would have the ball roll through it)
        { id: 'loop', mouth: [-1.1, 3.62, 0.13], deck: 'green', ways: [[[-1.1, 3.62, 0], [-1.1, 3.9, 0], [-1.09, 4.12, 0.08], [-1.07, 4.2, 0.27], [-1.03, 3.95, 0.45], [-0.99, 3.7, 0.27], [-0.97, 3.8, 0.08], [-0.95, 4.05, 0], [-0.95, 4.5, 0]]] },
    ],
    pads: [{ id: 'pad', c: [-1.1, 6.2, 0.12], deck: 'green', throw: { to: [0.3, 6.1, 0.5], top: 1.1 } }],
    plates: [{ id: 'near', c: [0.6, 6.1, 0.35], deck: 'top' }],
    sums: [{ id: 'both', of: ['red', 'near'] }],
    movers: [{ k: 'swing', p0: [0, 4.2], len: 0.35, r: 0.03, amp: 1, period: 4, deck: 'green', look: 'bat' }],
    opening: [{ eye: [1.6, 6.9, 2.2], at: [0.6, 5.9, 0.5], s: 1.2 }, { eye: [-1.8, 3.4, 1.8], at: [0, 3.8, 0], s: 1.2 }],
    tee: [0, 0.5], cup: [0.6, 6.1], line: [[0, 0.5], [0, 3.6], [0.95, 4.9], [0.6, 6.1]],
};
export default hole;
