// The nine holes of the summer course (sommar/), out of doors on an island: each in its own frame as the
// cellar's are, of the same pieces (../course.ts), but longer and lying on hills. All nine are built.
import type { Box, Hole, Mover, P2, P3, Ride, Zone } from '../course.ts';
import { DEEP } from './floor.ts';

/** An arc of points round (cx, cy) from a0 to a1 (radians), n + 1 of them. */
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/** A lane `w` m either side of its middle with a round green of radius r at (0, cy). */
function lollipop(w: number, cy: number, r: number): P2[] {
    const a = Math.acos(w / r), y = cy - Math.sin(a) * r;
    return [[-w, 0], [w, 0], [w, y], ...arc(0, cy, r, -a, Math.PI + a, 40).slice(1)];
}

/** A lane's middle a little lower than its sides between y0 and y1, `w` m out to them. */
const dip = (w: number, y0: number, y1: number, h: number): Zone => ({ k: 'trough', line: [[0, y0], [0, y1]], r: w, h, ends: 0.6 });

/** The railway of hole 1: a loop round the green, straight where it crosses the lane at y = CROSS. */
export const RAIL = { y: 5, back: 11.7, half: 2.4, period: 24, train: 0.95 };
const railR = (RAIL.back - RAIL.y) / 2;
/** Once round it (m), and how fast the train goes. */
export const RAIL_LENGTH = 4 * RAIL.half + 2 * Math.PI * railR;
export const TRAIN_V = RAIL_LENGTH / RAIL.period;

/** The rails `s` metres on from the crossing's middle: the place, and which way they lead there. */
export function railAt(s: number): { x: number; y: number; dir: P2 } {
    const { half, y, back } = RAIL, bend = Math.PI * railR, mid = (y + back) / 2;
    s = ((s % RAIL_LENGTH) + RAIL_LENGTH) % RAIL_LENGTH;
    if (s < half) return { x: s, y, dir: [1, 0] };
    s -= half;
    if (s < bend) { const a = -Math.PI / 2 + s / railR; return { x: half + Math.cos(a) * railR, y: mid + Math.sin(a) * railR, dir: [-Math.sin(a), Math.cos(a)] }; }
    s -= bend;
    if (s < 2 * half) return { x: half - s, y: back, dir: [-1, 0] };
    s -= 2 * half;
    if (s < bend) { const a = Math.PI / 2 + s / railR; return { x: -half + Math.cos(a) * railR, y: mid + Math.sin(a) * railR, dir: [-Math.sin(a), Math.cos(a)] }; }
    return { x: -half + (s - bend), y, dir: [1, 0] };
}

/** How long the train takes from one end of the straight over the lane to the other, and how long the bars are down round it. */
const OVER = (2 * RAIL.half) / TRAIN_V, DOWN = 5.2;
/** Where on the rails the train's middle is at clock t (s): it crosses the lane in the middle of each period's bars. */
export const trainAt = (t: number) => (t - DOWN / 2) * TRAIN_V;

/** Hole 3's store, in the hole's frame: its walls front and back, half its width, its floor over the tee; the rack across it (from x at y),
 *  the belts, the loading door (from x to x), and its sliding doors: shut the first `shut` seconds of each period. */
export const STORE = { y0: 3.1, y1: 6.4, door: 3.185, half: 2.6, up: 0.14, rack: [-0.1, 4.45] as P2, belts: [[-1.15, 3.5, 1.15, 4.35], [-1.15, 4.75, 1.15, 6.3]] as [Box, Box], out: [0.3, 1.15] as P2, period: 8, shut: 2.4 };

/** Hole 4's goal, in the hole's frame: its line, where the lane goes on behind it, how far out the holes in its corners are,
 *  how much higher the pitch lies out at the sides there, and the line the keeper slides along. */
export const GOAL = { y: 4.6, back: 5.6, corner: 0.7, bank: 0.24, keeper: 4.08 };

/** Through the goal's left (-1) or right (1) corner, round behind it and down by the cup. */
const corner = (s: -1 | 1): Ride => ({ id: s < 0 ? 'left' : 'right', mouth: [s * GOAL.corner, GOAL.y - 0.13, 0.12], carry: 2.4, out: 1.2,
    ways: [[[s * GOAL.corner, GOAL.y - 0.13, 0.145], [s * 0.95, GOAL.y + 0.5, 0.26], [s, 7, 0.24], [s * 0.96, 7.63, 0.14], [s * 0.84, 7.79, 0.12], [s * 0.72, 7.95, 0.12]]] });   // (pointing at the cup)

/** Hole 5's garden, in the hole's frame: its winding lane, `half` m either side of its middle, and Linnaeus's flower clock: flowers over
 *  the lane that open one after another, each `next` s after the one before it, shut the first `shut` s of their period. */
export const GARDEN = { half: 0.58, period: 8, shut: 2.4, next: 0.5, flowers: [2.45, 4.95, 7.45] };
const BENDS: P2[] = [[0, 1.3], [0.7, 3.6], [-0.62, 6.3], [0, 8.6]];
/** The middle of the garden's lane at y, and how far it moves sideways a metre there. */
export function winding(y: number): { x: number; lean: number } {
    for (let i = 0; i + 1 < BENDS.length; i++) {
        const [a, y0] = BENDS[i]!, [b, y1] = BENDS[i + 1]!, k = (y - y0) / (y1 - y0);
        if (k >= 0 && k < 1) return { x: a + ((b - a) * (1 - Math.cos(Math.PI * k))) / 2, lean: ((b - a) / (y1 - y0)) * (Math.PI / 2) * Math.sin(Math.PI * k) };
    }
    return { x: 0, lean: 0 };
}
/** The beds along it: from and to how far out from its middle, and between which y. */
export const BED = { from: 0.74, to: 1.2, y0: 1.5, y1: 8.6 };
/** A line `off` m to the right of the garden's lane, from y0 to y1. */
export const beside = (off: number, y0: number, y1: number, step = 0.1): P2[] => Array.from({ length: Math.round((y1 - y0) / step) + 1 }, (_, i) => { const y = y0 + i * step, { x, lean } = winding(y), q = Math.hypot(1, lean); return [x + off / q, y - (off * lean) / q]; });

/** Hole 6's crossing, in the hole's frame: the first jetty, the ferry's gap and the second jetty between these y, `half` m wide either side;
 *  the ferry's timetable (it lies at the jetties the first `on` s of each period, else it's out `off` m to the side), and how the jetties rock. */
export const LAKE = { y0: 2.7, gap: 4.7, over: 5.7, y1: 7.9, half: 0.6, ferry: { period: 12, on: 5.5 }, off: -3.1, rock: { ax: 0.32, ay: 0, period: 4 } };
const across = (y0: number, y1: number): Box => [-LAKE.half, y0, LAKE.half, y1];
const square = ([a, b, c, d]: Box): P2[] => [[a, b], [c, b], [c, d], [a, d]];
const shore: Zone[] = [{ k: 'ridge', from: [0, 1.0], to: [0, 2.7], h: 0.07 }, { k: 'rise', from: [0, 7.9], to: [0, 8.9], h: 0.1 }];

/** Hole 2's water: the pipe goes under it, `PIPE` m up at both ends. */
const PIPE = 0.26;

/** Hole 7's sawmill, in the hole's frame: the water wheel over the lane at `y`, `r` m to its paddles' ends, its axle `up` high; four long paddles
 *  come down on the lane one after another, each on it the first `on` s of each period, going `reach` m to either side of the middle; and
 *  the two conveyors, half as wide as the lane there. */
export const MILL = { y: 3, r: 1.25, up: 1.39, period: 5, on: 1.8, reach: 0.35, half: 0.95, belts: [[-0.91, 4.35, 0.91, 5.05], [-0.91, 5.85, 0.91, 6.55]] as [Box, Box] };

/** Hole 8's moose, in the hole's frame: the middle of its antlers when it grazes, how far they reach to either side, which way they lie
 *  (radians from the x axis: they send the ball off to the left), and its clock: head down the first `on` s of each period. */
export const MOOSE = { x: 0.02, y: 4.05, half: 0.74, ang: 2.4, period: 9, on: 4.5 };
/** What both of its ways lie on: over a rise by the moose, and down to the green. */
const WOODS: Zone[] = [{ k: 'rise', from: [0, 1], to: [0, 2.8], h: 0.12 }, { k: 'ridge', from: [0, 4.7], to: [0, 6.7], h: 0.05 }, { k: 'rise', from: [0, 6.9], to: [0, 8.4], h: -0.09 }, { k: 'hill', c: [0, 9.3, 1.1], h: -0.06 }];

/** Hole 9's volcano, in the hole's frame: its crater's middle, how far from it the lane goes round (it comes from the tee on the right,
 *  round behind and in from the front), half the lane's width, the crater's size, how high it lies; where the lava tubes come out, and how far its foot reaches. */
export const VOLCANO = { x: -0.7, y: 4.3, r: 1.5, half: 0.4, crater: 0.56, rise: 0.34, out: 6.9, every: 3, foot: 3.3 };
/** The middle of the lane up it, `side` m to its right, its bends in `n` pieces, as far as the angle `to` of the last one. */
const spiral = (side = 0, n = 6, to = 2 * Math.PI): P2[] => { const { x, y, r } = VOLCANO; return [[x + r + side, side ? 0 : 1.2], ...arc(x, y, r + side, 0, Math.PI, n), ...arc(x - r / 2, y, r / 2 + side, Math.PI, to, Math.round(n * 0.75)).slice(1)]; };
/** Its floor's edge: both sides of the lane as far as they meet the crater's rim, and that rim round between them. */
function volcanoRing(): P2[] {
    const { x, y, r, half, crater } = VOLCANO, m = r / 2, meet = (q: number) => -Math.acos((m * m + q * q - crater * crater) / (2 * m * q));   // (the angle about the last bend's middle)
    const at = (q: number, a: number) => Math.atan2(Math.sin(a) * q, Math.cos(a) * q - m), a = meet(m + half), b = meet(m - half);
    return [...spiral(half, 18, 2 * Math.PI + a), ...arc(x, y, crater, at(m + half, a), at(m - half, b) + 2 * Math.PI, 16).slice(1, -1), ...spiral(-half, 14, 2 * Math.PI + b).reverse()];
}
/** Out of the crater, down through one of three tubes: straight at the cup, or to either side of it. */
const tube = (s: number): P3[] => { const { x, y, rise, out } = VOLCANO; return [[x, y, rise - 0.05], [x, y + 0.25, 0.2], [x + s * 0.1, y + 1.4, 0.1], [x + s * 0.16, out - 0.35, 0.18], [x + s * 0.2, out, 0.16], [x + s * 0.27, out + 0.2, 0.155]]; };

export const SOMMAR: Hole[] = [
    {
        n: 1, name: 'Ångloket', theme: 'rail', par: 2, winds: true,
        // over a back, across the railway on the level, up a gentle rise and into the bowl round the cup
        decks: [{ id: 'lane', ring: lollipop(0.68, 8.75, 1.3), zones: [
            { k: 'ridge', from: [0, 1.5], to: [0, 4.0], h: 0.15 },
            { k: 'rise', from: [0, 5.7], to: [0, 7.6], h: 0.16 },
            dip(0.68, 0, 4.5, 0.035), { k: 'hill', c: [0, 8.75, 1.25], h: -0.07 },
        ] }],
        movers: [
            { k: 'gate', p0: [0, 4.3], len: 0.64, r: 0.035, period: RAIL.period, on: DOWN, look: 'boom' },
            { k: 'gate', p0: [0, 5.7], len: 0.64, r: 0.035, period: RAIL.period, on: DOWN, look: 'boom' },
            { k: 'run', p0: [-RAIL.half, RAIL.y], p1: [RAIL.half, RAIL.y], len: RAIL.train, r: 0.19, period: RAIL.period, phase: -(DOWN - OVER) / 2, on: OVER, look: 'train' },
        ],
        tee: [0, 0.7], cup: [0, 8.75], line: [[0, 0.7], [0, 8.75]],
    },
    {
        n: 2, name: 'Vattentornet', theme: 'tower', par: 3, winds: true,
        // up to the tower's gate, through a pipe under its pond, over the brook by the bridge
        decks: [
            { id: 'up', ring: [[-0.6, 0], [0.6, 0], [0.6, 3.85], [-0.6, 3.85]], zones: [{ k: 'rise', from: [0, 1.3], to: [0, 3.1], h: PIPE }, dip(0.6, 0.9, 4.6, 0.05)] },
            { id: 'down', h: PIPE, ring: lollipop(0.6, 10.6, 1.35).map(([x, y]) => [x, y === 0 ? 7.1 : y]), zones: [
                dip(0.6, 6.6, 9.1, 0.012), { k: 'rise', from: [0, 8.8], to: [0, 9.8], h: -0.12 }, { k: 'hill', c: [0.62, 11.05, 0.55], h: -0.035 },
                { k: 'water', box: [-0.6, 8.2, -0.35, 8.6] }, { k: 'water', box: [0.35, 8.2, 0.6, 8.6] },
            ] },
        ],
        rides: [{ id: 'pipe', mouth: [0, 3.7, 0.17], need: 0.6, carry: 2.6, out: 1.4, ways: [[[0, 3.7, PIPE], [0, 4.1, PIPE - 0.1], [0, 5.5, PIPE - 0.15], [0, 6.9, PIPE - 0.05], [0, 7.4, PIPE]]] }],
        tee: [0, 0.6], cup: [0.62, 11.05], line: [[0, 0.6], [0, 3.7], [0, 7.4], [0, 9], [0.62, 11.05]], cupDeck: 'down',
    },
    {
        n: 3, name: 'Blå lådan', theme: 'store', par: 3, winds: true,
        // in at the sliding doors, round the rack, over the belt that carries it to the loading door, and down the ramp
        decks: [{ id: 'lane', ring: [[-0.6, 0], [0.6, 0], [0.6, STORE.y0 + 0.11], [1.15, STORE.y0 + 0.11], ...lollipop(0.425, 9.6, 1.3).slice(2).map(([x, y]): P2 => [x + 0.725, y]), [STORE.out[0], STORE.y1 - 0.11], [-1.15, STORE.y1 - 0.11], [-1.15, STORE.y0 + 0.11], [-0.6, STORE.y0 + 0.11]],
        walls: [[[STORE.rack[0], STORE.rack[1]], [1.15, STORE.rack[1]]]],
        zones: [
            { k: 'rise', from: [0, 1.2], to: [0, 2.7], h: STORE.up },
            { k: 'rise', from: [0, 6.8], to: [0, 8.2], h: -0.16 },
            { k: 'boost', box: STORE.belts[0], ax: -1.3, ay: 0.9 }, { k: 'boost', box: STORE.belts[1], ax: 1.3, ay: 0.9 }, { k: 'hill', c: [0.725, 9.6, 1.1], h: -0.05 },
        ] }],
        movers: [{ k: 'gate', p0: [0, STORE.door], len: 0.56, r: 0.03, period: STORE.period, on: STORE.shut, look: 'doors' }],
        tee: [0.25, 0.6], cup: [0.9, 9.75], line: [[0.25, 0.6], [-0.45, 3.6], [-0.6, 4.4], [0.725, 6.2], [0.725, 8], [0.9, 9.75]],
    },
    {
        n: 4, name: 'Straffen i krysset', theme: 'football', par: 3, winds: true,
        // past the dummies and the keeper into the goal; its corners lie high up on the banked sides, and a ball
        // through one of them comes down by the cup
        decks: [
            { id: 'pitch', ring: [[-0.9, 0], [0.9, 0], [0.9, GOAL.y], [-0.9, GOAL.y]], zones: [dip(0.9, 2.7, 5.3, GOAL.bank)] },
            { id: 'behind', h: 0.12, ring: lollipop(0.55, 8.7, 1.3).map(([x, y]) => [x, y === 0 ? GOAL.back : y]), zones: [{ k: 'ridge', from: [0, 6.1], to: [0, 7.4], h: 0.05 }, { k: 'hill', c: [0, 8.9, 1.05], h: -0.06 }] },
        ],
        posts: [[-0.36, 2.55, 0.08], [0.4, 2.95, 0.08]],
        movers: [{ k: 'sine', p0: [-0.34, GOAL.keeper], p1: [0.34, GOAL.keeper], len: 0.12, r: 0.06, period: 4, look: 'keeper' }],
        rides: [
            corner(-1), corner(1),
            { id: 'goal', mouth: [0, GOAL.y - 0.12, 0.17], carry: 2, out: 1.4, ways: [[[0, GOAL.y - 0.12, 0], [0, GOAL.y + 0.4, 0.05], [0, GOAL.back + 0.25, 0.12]]] },
        ],
        tee: [0, 0.8], cup: [0, 8.9], line: [[0, 0.8], [0, GOAL.y - 0.1], [0, GOAL.back + 0.3], [0, 8.9]], cupDeck: 'behind',
    },
    {
        n: 5, name: 'Linnés trädgård', theme: 'garden', par: 3, winds: true,
        // up to a terrace, the bends banked on their outer side, down to a green like a dish
        decks: [{ id: 'lane', ring: [...beside(GARDEN.half, 0, 8.9), ...lollipop(GARDEN.half, 10.2, 1.25).slice(3), ...beside(-GARDEN.half, 0, 8.9).reverse()], zones: [
            { k: 'rise', from: [0, 1.0], to: [0, 2.4], h: 0.09 }, { k: 'rise', from: [0, 5.4], to: [0, 6.8], h: 0.04 }, { k: 'rise', from: [0, 7.9], to: [0, 9.1], h: -0.08 },
            { k: 'hill', c: [1.62, 3.6, 1.25], h: 0.11 }, { k: 'hill', c: [-1.54, 6.3, 1.25], h: 0.11 }, { k: 'hill', c: [0, 10.2, 1.1], h: -0.06 },
        ] }],
        movers: GARDEN.flowers.map((y, i): Mover => ({ k: 'gate', p0: [winding(y).x, y], ang: -Math.atan(winding(y).lean), len: 0.56, r: 0.035, period: GARDEN.period, phase: -i * GARDEN.next, on: GARDEN.shut, look: 'flower' })),
        tee: [0, 0.6], cup: [0, 10.2], line: [[0, 0.6], ...beside(0, 1.5, 9, 0.5), [0, 10.2]],
    },
    {
        n: 6, name: 'Bryggan på Möckeln', theme: 'lake', par: 3, winds: true,
        // over the bank down to the water, out on a jetty that rocks, over the gap with the ferry (the ball rolls on by
        // itself on it), and up to the green; what misses the ferry falls in the lake
        decks: [
            { id: 'out', ring: square(across(0, LAKE.gap)), open: [2], legs: true, zones: [...shore, { k: 'sway', box: across(LAKE.y0, LAKE.gap), ...LAKE.rock }] },
            { id: 'ferry', ring: square(across(LAKE.gap, LAKE.over)), open: [0, 2], legs: true, clock: LAKE.ferry, zones: [{ k: 'boost', box: across(LAKE.gap, LAKE.over), ax: 0, ay: 0.9 }] },
            { id: 'home', ring: lollipop(LAKE.half, 9.7, 1.25).map(([x, y]) => [x, y === 0 ? LAKE.over : y]), open: [0], legs: true, zones: [...shore, { k: 'sway', box: across(LAKE.over, LAKE.y1), ...LAKE.rock, phase: 1.5 }, { k: 'hill', c: [0, 9.7, 1.1], h: -0.06 }] },
            { id: DEEP, h: -0.12, ring: square([-4, LAKE.y0, 4, LAKE.y1]), open: [0, 1, 2, 3], zones: [{ k: 'water', box: [-4, LAKE.y0, 4, LAKE.y1] }] },
        ],
        cupDeck: 'home',
        posts: [{ at: [-0.42, 6.9], r: 0.06, deck: 'home' }, { at: [0.42, 7.5], r: 0.06, deck: 'home' }],
        tee: [0, 0.6], cup: [0, 9.7], line: [[0, 0.6], [0, 9.7]],
    },
    {
        n: 7, name: 'Sågverket', theme: 'mill', par: 3, winds: true,
        // up to the wheel and in under it between two paddles, over a conveyor to the right and one to the left, between the stumps
        // and down to the green
        decks: [{ id: 'lane', ring: [[-0.62, 0], [0.62, 0], [0.62, 3.6], [MILL.half, 4.1], [MILL.half, 7], [0.62, 7.5], ...lollipop(0.62, 10.2, 1.25).slice(2), [-0.62, 7.5], [-MILL.half, 7], [-MILL.half, 4.1], [-0.62, 3.6]], zones: [
            { k: 'rise', from: [0, 1], to: [0, 2.6], h: 0.12 }, { k: 'rise', from: [0, 7.6], to: [0, 9], h: -0.1 }, { k: 'hill', c: [0, 10.2, 1.1], h: -0.06 },
            { k: 'boost', box: MILL.belts[0], ax: 0.8, ay: 0 }, { k: 'boost', box: MILL.belts[1], ax: -0.8, ay: 0 },
        ] }],
        posts: [[-0.3, 7.35, 0.09], [0.32, 7.35, 0.09], [0, 8.1, 0.08]],
        movers: [{ k: 'run', p0: [0, MILL.y - MILL.reach], p1: [0, MILL.y + MILL.reach], len: 0.56, r: 0.03, period: MILL.period, on: MILL.on, look: 'paddle' }],
        tee: [0, 0.6], cup: [0, 10.2], line: [[0, 0.6], [0, 10.2]],
    },
    {
        n: 8, name: 'Älgen i skogen', theme: 'forest', par: 3, winds: true,
        // while the moose has its head up, straight on beneath it; when it grazes, its antlers send the ball off to the left, round the
        // boulders and in to the green from the side
        decks: [
            { id: 'lane', ring: [[-0.6, 0], [0.6, 0], ...lollipop(0.6, 9.3, 1.25).slice(2), [-0.6, 8.0], [-0.6, 6.9], [-0.6, 4.6], [-0.6, 3.5]], open: [43, 45], zones: WOODS },
            { id: 'round', ring: [[-0.6, 3.5], [-0.6, 4.6], [-1.25, 4.9], [-1.25, 6.5], [-0.6, 6.9], [-0.6, 8.0], [-1.28, 8.0], [-2.1, 6.7], [-2.1, 4.4], [-1.2, 3.5]], open: [0, 4], zones: WOODS },
        ],
        posts: [[-0.36, 2.2, 0.07], [0.38, 2.7, 0.07]],
        movers: [{ k: 'gate', p0: [MOOSE.x, MOOSE.y], ang: MOOSE.ang, len: MOOSE.half, r: 0.035, period: MOOSE.period, on: MOOSE.on, look: 'antlers' }],
        tee: [0, 0.6], cup: [0, 9.4], line: [[0, 0.6], [0, 4], [-1.65, 4.6], [-1.65, 6.9], [-0.9, 7.6], [0, 8.2], [0, 9.4]],
    },
    {
        n: 9, name: 'Vulkanen', theme: 'volcano', par: 4, winds: true,
        // up round the volcano and into its crater; down through the tube whose turn it is, and out to a green by the sea
        decks: [
            { id: 'up', ring: volcanoRing(), zones: [
                { k: 'climb', line: spiral(), rise: VOLCANO.rise }, { k: 'hill', c: [VOLCANO.x, VOLCANO.y, 0.5], h: -0.07 },
            ] },
            { id: 'down', h: 0.16, ring: lollipop(0.5, 10.1, 1.25).map(([x, y]) => [x + VOLCANO.x, y === 0 ? VOLCANO.out - 0.25 : y]), zones: [{ k: 'rise', from: [0, VOLCANO.out + 0.2], to: [0, 9], h: -0.3 }, { k: 'hill', c: [VOLCANO.x, 10.1, 1.1], h: -0.05 }] },
        ],
        cupDeck: 'down',
        rides: [{ id: 'crater', mouth: [VOLCANO.x, VOLCANO.y, 0.17], ways: [tube(-1), tube(0), tube(1)], every: VOLCANO.every, carry: 2, out: 1.5 }],
        tee: [VOLCANO.x + VOLCANO.r, 0.6], cup: [VOLCANO.x, 10.2], line: [[VOLCANO.x + VOLCANO.r, 0.6], ...spiral().slice(1), [VOLCANO.x, 10.2]],
    },
];

/** Ground laid flat beside a hole, in its frame: `up` over the tee, and whether it is paved (else something stands on it). */
export const YARDS: Record<number, { box: Box; up: number; paved: boolean }[]> = {
    3: [{ box: [-4.95, -0.4, -1.2, 2.45], up: 0.02, paved: true }, { box: [-2.6, 6.45, -0.8, 8.1], up: 0.08, paved: true }, { box: [-2.62, 3.05, 2.62, 6.45], up: STORE.up - 0.05, paved: false }],
    5: [{ box: [-4.9, 5.2, -2.7, 7.0], up: 0.1, paved: false }],
    8: [{ box: [0.95, 4.5, 2.5, 6.4], up: 0.1, paved: false }],
    7: [{ box: [-4.45, 2.35, -1.55, 6.75], up: 0.1, paved: false }, { box: [1.7, 5.0, 3.3, 6.6], up: 0.1, paved: false }],
    4: [{ box: [-2.85, 1.3, -1.05, 5.0], up: 0.02, paved: true }, { box: [1.05, 1.3, 2.85, 5.0], up: 0.02, paved: true }, { box: [-1.05, 4.72, 1.05, 5.45], up: 0.02, paved: true }],
};

/** Running water beside a hole, in its frame: brooks (x, y, how high the water stands, half its width) and ponds. */
export type Water = { brooks: [number, number, number, number][][]; ponds: { x: number; y: number; rx: number; ry: number; up: number }[] };
export const WATERS: Record<number, Water> = {
    6: { ponds: [{ x: 0, y: 5.3, rx: 5.6, ry: 2.65, up: -0.12 }], brooks: [] },
    9: { ponds: [{ x: -3.75, y: 10.2, rx: 1.55, ry: 2.3, up: -0.20 }, { x: 2.35, y: 10.0, rx: 1.5, ry: 2.2, up: -0.20 }], brooks: [] },
    7: { ponds: [{ x: 1.85, y: 2.9, rx: 1.05, ry: 1.2, up: -0.02 }], brooks: [[[2.3, 2.3, -0.02, 0.2], [2.75, 1.4, -0.05, 0.18], [2.6, 0.5, -0.08, 0.18], [3.1, -0.5, -0.11, 0.2], [3.9, -1.3, -0.14, 0.22]]] },
    2: {
        ponds: [{ x: 0, y: 5.3, rx: 1.9, ry: 1.42, up: 0.17 }, { x: -1.95, y: -0.5, rx: 0.8, ry: 0.65, up: -0.10 }, { x: -2.9, y: 9.6, rx: 0.9, ry: 0.8, up: 0.0 }],
        brooks: [
            [[-1.3, 5.6, 0.17, 0.2], [-1.62, 4.7, 0.16, 0.17], [-1.3, 3.8, 0.13, 0.15], [-1.12, 2.8, 0.08, 0.15], [-1.3, 1.8, 0.01, 0.15], [-1.12, 0.9, -0.05, 0.16], [-1.5, 0.1, -0.09, 0.18], [-1.9, -0.5, -0.10, 0.22]],
            [[1.3, 5.8, 0.17, 0.2], [1.75, 6.7, 0.16, 0.18], [1.65, 7.7, 0.14, 0.18], [1.1, 8.25, 0.12, 0.19], [0.6, 8.4, 0.11, 0.2], [0, 8.4, 0.10, 0.2], [-0.6, 8.4, 0.09, 0.2], [-1.3, 8.55, 0.06, 0.18], [-2.1, 9.1, 0.02, 0.18], [-2.8, 9.6, 0.0, 0.22]],
        ],
    },
};
