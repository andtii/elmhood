// The 18 holes of the bangolf course in Haganässkolan's basement, each in its own frame (course.ts):
// x from −2.3 to 2.3 m, y from 0 (the tee end) to 7.6 m. Themes from Älmhult: the station, the
// water tower, the flat packs, Möckeln, a football goal, Linné's flowers, the bridge, the moose, hide and
// seek, a windmill, a loop, winter ice, rabbits, the town bus, the radio, Stortorget, the cinnamon
// bun, and the town sign. sim.test.ts plays every one of them through.
import type { Hole, P2 } from './course.ts';

const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** An arc of points round (cx, cy) from angle a0 to a1 (radians, standard). */
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return out;
};

// the cinnamon bun: a lane into a round plate, and a spiral wall winding in to the cup in the middle
const BUN: P2 = [0, 4.6], BUN_R = 2.05, BUN_IN = 0.45;
const bunRing = (): P2[] => {
    const yj = BUN[1] - Math.sqrt(BUN_R * BUN_R - BUN_IN * BUN_IN), a0 = Math.atan2(yj - BUN[1], BUN_IN), a1 = Math.atan2(yj - BUN[1], -BUN_IN) + 2 * Math.PI;
    return [[-BUN_IN, 0], [BUN_IN, 0], ...arc(BUN[0], BUN[1], BUN_R, a0, a1, 44)];
};
/** Its outer end meets the plate's rim just right of the way in; it winds in anticlockwise. */
const bunSpiral = (): P2[] => {
    const r0 = 0.5, r1 = BUN_R, turns = 1.5, end = -Math.PI / 2 + 0.62, out: P2[] = [];
    for (let i = 0; i <= 96; i++) { const k = i / 96, a = end + k * turns * 2 * Math.PI, r = r1 - (r1 - r0) * k; out.push([BUN[0] + Math.cos(a) * r, BUN[1] + Math.sin(a) * r]); }
    return out;
};

export const HOLES: Hole[] = [
    {
        n: 1, name: 'Tuff tuff, bommen ner!', theme: 'station', par: 2,
        rings: [rect(-0.6, 0, 0.6, 7.4)],
        // the level crossing: two barriers that come down while the train goes by
        movers: [
            { k: 'gate', p0: [0, 3.15], len: 0.56, r: 0.035, period: 9, on: 3.6, look: 'boom' },
            { k: 'gate', p0: [0, 4.25], len: 0.56, r: 0.035, period: 9, on: 3.6, look: 'boom' },
            { k: 'run', p0: [-2.1, 3.7], p1: [2.1, 3.7], len: 0.34, r: 0.17, period: 9, phase: -0.8, on: 2.0, look: 'train' },
        ],
        tee: [0, 0.6], cup: [0, 6.6], line: [[0, 0.6], [0, 6.6]],
    },
    {
        n: 2, name: 'Plask i tornet', theme: 'tower', par: 3,
        rings: [rect(-0.55, 0, 0.55, 3.62), [[-1.7, 4.45], [1.7, 4.45], [1.7, 7.45], [-1.7, 7.45]]],
        zones: [
            { k: 'ramp', box: [-0.55, 2.0, 0.55, 3.3], along: 'y', rise: 0.32 },
            { k: 'hill', c: [0.7, 6.55, 0.6], h: -0.07 },
        ],
        // up the ramp and in at the tower's door, down the pipe on its other side
        tunnels: [{ a: [0, 3.48], ar: 0.15, to: [{ b: [-1.25, 4.75], dir: 0.55 }], need: 1.1, keep: 0.6, look: 'tower' }],
        posts: [[-0.3, 6.0, 0.12]],
        tee: [0, 0.6], cup: [0.7, 6.55], line: [[0, 0.6], [0, 3.5], [-1.25, 4.75], [0.7, 6.55]],
    },
    {
        n: 3, name: 'Platta paket, raka puttar', theme: 'flatpack', par: 3,
        rings: [rect(-1.2, 0, 1.2, 7.4)],
        // shelves across the lane, a conveyor, and a wardrobe door that opens and shuts
        walls: [[[-1.2, 2.1], [0.45, 2.1]], [[-0.45, 4.0], [1.2, 4.0]]],
        movers: [{ k: 'gate', p0: [-0.82, 4.0], len: 0.36, r: 0.04, period: 6, on: 2.6, look: 'door' }],
        zones: [{ k: 'boost', box: [-1.2, 4.35, 1.2, 5.15], ax: 1.1, ay: 0 }],
        posts: [[-0.55, 6.1, 0.13]],
        tee: [-0.5, 0.6], cup: [0.75, 6.65], line: [[-0.5, 0.6], [0.82, 1.6], [0.82, 2.6], [-0.82, 3.6], [-0.82, 4.6], [0.75, 6.65]],
    },
    {
        n: 4, name: 'Ankans revir', theme: 'lake', par: 3,
        rings: [rect(-1.3, 0, 1.3, 7.4)],
        // the lake across the lane, a narrow jetty over it, and a duck that walks across
        zones: [
            { k: 'water', box: [-1.3, 2.6, -0.27, 4.6] },
            { k: 'water', box: [0.27, 2.6, 1.3, 4.6] },
            { k: 'water', box: [-1.3, 5.7, -0.35, 7.4] },
        ],
        movers: [{ k: 'sine', p0: [-0.75, 3.6], p1: [0.75, 3.6], len: 0, r: 0.1, period: 7, look: 'duck' }],
        tee: [0, 0.6], cup: [0.6, 6.75], line: [[0, 0.6], [0, 5.0], [0.6, 6.75]],
    },
    {
        n: 5, name: 'Straffen i krysset', theme: 'football', par: 3,
        rings: [rect(-0.7, 0, 0.7, 7.4)],
        // into the goal past two defenders and a keeper who slides across it: the crowd cheers
        // and the ball comes out behind the net
        walls: [[[-0.7, 3.62], [0.7, 3.62]]],
        tunnels: [{ a: [0, 3.45], ar: 0.14, to: [{ b: [0, 4.15], dir: 0 }], keep: 0.8, look: 'goal' }],
        posts: [[-0.45, 2.4, 0.1], [0.45, 2.4, 0.1]],
        movers: [{ k: 'sine', p0: [-0.36, 3.24], p1: [0.36, 3.24], len: 0, r: 0.07, period: 3.2, look: 'keeper' }],
        tee: [0, 0.6], cup: [-0.25, 6.6], line: [[0, 0.6], [0, 3.45], [0, 4.15], [-0.25, 6.6]],
    },
    {
        n: 6, name: 'Linnés blomsterkaos', theme: 'garden', par: 3,
        rings: [rect(-1.3, 0, 1.3, 7.4)],
        // flower pots to bounce between, and beds of sand
        posts: [[-0.6, 2.4, 0.18], [0.6, 2.4, 0.18], [0, 3.3, 0.18], [-0.85, 4.2, 0.18], [0.85, 4.2, 0.18], [-0.3, 5.1, 0.16], [0.4, 5.3, 0.16]],
        zones: [{ k: 'sand', c: [0.75, 6.4, 0.35] }, { k: 'sand', c: [-0.8, 6.6, 0.32] }],
        tee: [0, 0.6], cup: [0, 6.85], line: [[0, 0.6], [0, 6.85]],
    },
    {
        n: 7, name: 'Puckelbron', theme: 'bridge', par: 3,
        rings: [[[-0.5, 0], [0.5, 0], [0.5, 5.6], [1.4, 5.6], [1.4, 7.4], [-0.5, 7.4]]],
        // a humpbacked bridge over the road: up and over, or back down again
        zones: [
            { k: 'ramp', box: [-0.5, 2.5, 0.5, 3.5], along: 'y', rise: 0.3 },
            { k: 'ramp', box: [-0.5, 3.7, 0.5, 4.7], along: 'y', rise: -0.3 },
        ],
        tee: [0, 0.6], cup: [0.95, 6.75], line: [[0, 0.6], [0, 6.2], [0.95, 6.75]],
    },
    {
        n: 8, name: 'Älgen på vift', theme: 'moose', par: 3,
        rings: [rect(-1.0, 0, 1.0, 7.4)],
        // between the legs of the moose as it walks
        walls: [[[-1.0, 2.7], [-0.52, 3.3]], [[1.0, 2.7], [0.52, 3.3]], [[-1.0, 4.9], [-0.52, 4.3]], [[1.0, 4.9], [0.52, 4.3]]],
        movers: [
            { k: 'sine', p0: [-0.32, 3.45], p1: [-0.32, 3.75], len: 0, r: 0.07, period: 2.4, look: 'leg' },
            { k: 'sine', p0: [0.32, 3.75], p1: [0.32, 3.45], len: 0, r: 0.07, period: 2.4, look: 'leg' },
            { k: 'sine', p0: [-0.32, 4.15], p1: [-0.32, 3.85], len: 0, r: 0.07, period: 2.4, look: 'leg' },
            { k: 'sine', p0: [0.32, 3.85], p1: [0.32, 4.15], len: 0, r: 0.07, period: 2.4, look: 'leg' },
        ],
        tee: [0, 0.6], cup: [0.45, 6.6], line: [[0, 0.6], [0, 3.8], [0.45, 6.6]],
    },
    {
        n: 9, name: 'Vilket rör, vilket rör?', theme: 'hide', par: 3,
        rings: [rect(-1.3, 0, 1.3, 3.42), rect(-1.3, 4.25, 1.3, 7.4)],
        // three pipes: the one with its lamp lit goes to the cup, the others back to the start
        tunnels: [
            { a: [-0.8, 3.25], ar: 0.15, every: 5, to: [{ b: [0, 4.55], dir: 0 }, { b: [-1.0, 0.45], dir: 0.3 }, { b: [1.0, 0.45], dir: -0.3 }], keep: 0.7, look: 'pipe' },
            { a: [0, 3.25], ar: 0.15, every: 5, to: [{ b: [1.0, 0.45], dir: -0.3 }, { b: [0, 4.55], dir: 0 }, { b: [-1.0, 0.45], dir: 0.3 }], keep: 0.7, look: 'pipe' },
            { a: [0.8, 3.25], ar: 0.15, every: 5, to: [{ b: [-1.0, 0.45], dir: 0.3 }, { b: [1.0, 0.45], dir: -0.3 }, { b: [0, 4.55], dir: 0 }], keep: 0.7, look: 'pipe' },
        ],
        posts: [[-0.5, 6.0, 0.12], [0.5, 6.0, 0.12]],
        tee: [0, 0.6], cup: [0, 6.8], line: [[0, 0.6], [0, 3.25], [0, 4.55], [0, 6.8]],
    },
    {
        n: 10, name: 'Vindsnurran', theme: 'windmill', par: 2,
        rings: [rect(-0.7, 0, 0.7, 4.62), rect(-1.0, 5.3, 1.0, 7.4)],
        // the sails sweep past the door: through it between two of them
        tunnels: [{ a: [0, 4.47], ar: 0.14, to: [{ b: [0, 5.6], dir: 0 }], keep: 0.8, look: 'mill' }],
        movers: [{ k: 'gate', p0: [0, 4.3], len: 0.3, r: 0.04, period: 2, on: 0.75, look: 'sail' }],
        tee: [0, 0.6], cup: [0.4, 6.8], line: [[0, 0.6], [0, 4.47], [0, 5.6], [0.4, 6.8]],
    },
    {
        n: 11, name: 'Snurr i loopen', theme: 'loop', par: 2,
        rings: [rect(-0.5, 0, 0.5, 7.4)],
        // round the loop if it goes fast enough, back down if not
        tunnels: [{ a: [0, 2.9], ar: 0.5, to: [{ b: [0, 4.45], dir: 0 }], need: 2.3, keep: 0.62, look: 'loop' }],
        tee: [0, 0.6], cup: [0, 6.75], line: [[0, 0.6], [0, 2.9], [0, 4.45], [0, 6.75]],
    },
    {
        n: 12, name: 'Snögubbarnas slalom', theme: 'ice', par: 3,
        rings: [rect(-1.3, 0, 1.3, 7.4)],
        // an ice rink between snowmen, and a drift of snow round the cup
        zones: [{ k: 'ice', box: [-1.3, 1.5, 1.3, 6.0] }, { k: 'snow', box: [-1.3, 6.0, 1.3, 7.4] }],
        posts: [[-0.5, 3.0, 0.2], [0.6, 4.2, 0.2], [-0.25, 5.25, 0.18]],
        tee: [0, 0.6], cup: [0.3, 6.85], line: [[0, 0.6], [0.3, 6.85]],
    },
    {
        n: 13, name: 'Kaninkaos', theme: 'rabbits', par: 3,
        rings: [rect(-1.0, 0, 1.0, 7.4)],
        // rabbits pop up out of their holes
        movers: [
            { k: 'gate', p0: [-0.4, 2.5], len: 0, r: 0.1, period: 3, on: 1.3, look: 'rabbit' },
            { k: 'gate', p0: [0.4, 3.6], len: 0, r: 0.1, period: 4, phase: 1.2, on: 1.6, look: 'rabbit' },
            { k: 'gate', p0: [-0.2, 4.7], len: 0, r: 0.1, period: 3.5, phase: 2.0, on: 1.4, look: 'rabbit' },
            { k: 'gate', p0: [0.5, 5.6], len: 0, r: 0.1, period: 5, phase: 0.5, on: 2.0, look: 'rabbit' },
        ],
        tee: [0, 0.6], cup: [0, 6.8], line: [[0, 0.6], [0, 6.8]],
    },
    {
        n: 14, name: 'Spring, bussen går!', theme: 'bus', par: 3,
        rings: [rect(-1.4, 0, 1.4, 7.4)],
        // the town bus drives to and fro across the street; the shelter is in the way after
        movers: [{ k: 'sine', p0: [-0.85, 3.7], p1: [0.85, 3.7], len: 0.5, r: 0.22, period: 7, look: 'bus' }],
        walls: [[[-1.4, 5.2], [-0.5, 5.2]]],
        tee: [0, 0.6], cup: [0.7, 6.6], line: [[0, 0.6], [0.7, 6.6]],
    },
    {
        n: 15, name: 'Discoputten', theme: 'radio', par: 3,
        rings: [rect(-1.3, 0, 1.3, 7.4)],
        // bumpers that play notes, and loudspeakers whose sound pushes the ball
        posts: [[-0.7, 2.3, 0.13], [0.7, 2.3, 0.13], [0, 2.9, 0.13], [-0.5, 5.9, 0.13], [0.55, 6.0, 0.13]],
        notes: true,
        zones: [{ k: 'boost', box: [-1.3, 3.3, -0.3, 4.2], ax: 2.2, ay: 0 }, { k: 'boost', box: [0.3, 4.5, 1.3, 5.4], ax: -2.2, ay: 0 }],
        tee: [0, 0.6], cup: [0, 6.85], line: [[0, 0.6], [0, 6.85]],
    },
    {
        n: 16, name: 'Fontänfintan', theme: 'square', par: 3,
        rings: [rect(-1.4, 0, 1.4, 7.4)],
        // round the fountain, past the benches, and a dip round the cup
        posts: [[0, 3.6, 0.62]],
        walls: [[[-1.4, 5.0], [-0.8, 5.0]], [[1.4, 5.0], [0.8, 5.0]]],
        zones: [{ k: 'hill', c: [0, 6.6, 0.7], h: -0.06 }],
        tee: [0, 0.6], cup: [0, 6.6], line: [[0, 0.6], [-0.95, 3.6], [0, 6.6]],
    },
    {
        n: 17, name: 'Kanelbullespiralen', theme: 'bun', par: 3,
        rings: [bunRing()],
        walls: [bunSpiral()],
        zones: [{ k: 'hill', c: [BUN[0], BUN[1], 0.5], h: -0.04 }],
        tee: [0, 0.5], cup: BUN, line: [[0, 0.5], [0, 2.8], [1.55, 4.6], [0, 6.15], [-1.3, 4.6], [0, 3.45], [0.85, 4.6], [0, 5.4], BUN],
    },
    {
        n: 18, name: 'Hem till Älmhult!', theme: 'finale', par: 3,
        rings: [rect(-1.0, 0, 1.0, 7.4)],
        // under the town sign, up onto the green and into the bowl
        zones: [{ k: 'ramp', box: [-1.0, 3.0, 1.0, 4.2], along: 'y', rise: 0.28 }, { k: 'hill', c: [0, 6.4, 0.9], h: -0.1 }],
        posts: [[-0.55, 5.0, 0.1], [0.55, 5.0, 0.1]],
        tee: [0, 0.6], cup: [0, 6.4], line: [[0, 0.6], [0, 6.4]],
    },
];
