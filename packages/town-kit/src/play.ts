// What stands on a public playground, into a Yard (yard.ts): a steel swing frame, a basket swing, a climbing tower with a slide, a
// spring animal, a seesaw, a sandpit, a balance beam. Larger than what stands in a garden, in real measures and a few clear colours;
// plain shapes of our own. Each is centred on its place, its long side along `angle`.
import { Color } from 'three';
import { frameBox, type LocalFrame } from './hand.ts';
import type { MeshBuilder } from './mesh-builder.ts';
import { bar, placeChance, playhouse, spot, type Yard } from './yard.ts';
import { lathe, type UV } from './parts/lathe.ts';

const STEEL = new Color('#a3a9ac'), WOOD = new Color('#a37a4e'), SAWN = new Color('#cfae80'), BLACK = new Color('#26282a'), SAND = new Color('#cdb684'), ROPE = new Color('#d9d2c0');
/** The clear colours playgrounds have. */
const PLAY = ['#c8402f', '#e0ab2c', '#2f72ab', '#4f8f4c'].map((c) => new Color(c));

export const PLAY_KINDS = ['swings', 'basket', 'tower', 'springer', 'seesaw', 'sandpit', 'playhouse', 'beam'] as const;
export type PlayKind = (typeof PLAY_KINDS)[number];
/** Half the length and half the width of each, with the room children need round it (m). */
export const PLAY_ROOM: Record<PlayKind, readonly [number, number]> = {
    swings: [2.4, 2.4], basket: [2.1, 2.4], tower: [3.4, 1.7], springer: [1.1, 1], seesaw: [2.2, 1.1], sandpit: [2.1, 2.1], playhouse: [1.5, 1.4], beam: [1.9, 0.8],
};

/** A lying log from (u0, v0) to (u1, v1), its middle `y` up (or from `y` to `y1`), its ends sawn off. */
function log(m: MeshBuilder, f: LocalFrame, u0: number, v0: number, u1: number, v1: number, y: number, r: number, col = WOOD, end = SAWN, y1 = y) {
    bar(m, f.P(u0, v0, y), f.P(u1, v1, y1), r, col, 8);
    const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L;
    for (const [u, v, h, s] of [[u0, v0, y, -1], [u1, v1, y1, 1]] as const) {
        const at = (i: number) => { const t = (i / 8) * Math.PI * 2; return f.P(u - dv * Math.cos(t) * r, v + du * Math.cos(t) * r, h + Math.sin(t) * r); };
        for (let i = 0; i < 8; i++) m.tri(f.P(u, v, h), at(i), at(i + 1), end, f.N(du * s, dv * s, 0));
    }
}
/** A board standing along u at `v`, sawn to a shape without hollows: its corners as (u, height), in order. */
function cutOut(m: MeshBuilder, f: LocalFrame, v: number, half: number, shape: readonly UV[], col: Color) {
    const mu = shape.reduce((s, p) => s + p[0], 0) / shape.length, my = shape.reduce((s, p) => s + p[1], 0) / shape.length;
    shape.forEach(([u, y], i) => {
        const [p, q] = shape[(i + 1) % shape.length]!, side = (q - y) * ((u + p) / 2 - mu) - (p - u) * ((y + q) / 2 - my) < 0 ? -1 : 1;
        m.quad(f.P(u, v - half, y), f.P(p, v - half, q), f.P(p, v + half, q), f.P(u, v + half, y), col, f.N((q - y) * side, 0, (u - p) * side));
        for (const o of [-1, 1]) m.tri(f.P(mu, v + o * half, my), f.P(u, v + o * half, y), f.P(p, v + o * half, q), col, f.N(0, o, 0));
    });
}

/** Two A-shaped ends and the beam between them, `h` high, `u` metres to each side. */
function frame(b: Yard, x: number, z: number, angle: number, u: number, h: number, col: Color) {
    const f = spot(b, x, z, angle);
    bar(b.m, f.P(-u - 0.1, 0, h), f.P(u + 0.1, 0, h), 0.055, STEEL, 5);
    for (const s of [-u, u]) {
        for (const v of [-1, 1]) bar(b.m, f.P(s * 1.06, v, -0.3), f.P(s, 0, h), 0.05, col, 5);
        frameBox(b.solid, f, s - 0.12, s + 0.12, -1, 1, -0.3, 1.2, col);
    }
    return f;
}

/** How high the beam of a swing is and its seat's top, and half the seat's width (m). */
export const SWING = { beam: 2.3, seat: 0.51, half: 0.23 } as const;
/** The two seats of a swing frame: how far along its beam and where in the world each hangs, and which is for the smallest: one of them, now and then. */
export const swingSeats = (x: number, z: number, angle: number) => [-0.8, 0.8].map((u) => ({ u, x: x + u * Math.cos(angle), z: z + u * Math.sin(angle), small: u > 0 && placeChance(x, z) * 7 % 1 < 0.6 }));

/** A frame with two swings. `hang`: the larger seats too; not where somebody else draws them, as they swing (apps/client/src/swings/). */
export function swingFrame(b: Yard, x: number, z: number, angle: number, hang = true) {
    const k = placeChance(x, z), { beam, seat, half } = SWING, f = frame(b, x, z, angle, 1.75, beam, PLAY[Math.floor(k * 4)]!), m = b.m;
    for (const { u, small } of swingSeats(x, z, angle)) {
        if (!small && !hang) continue;
        for (const e of [0.01 - half, half - 0.01]) bar(m, f.P(u + e, 0, seat), f.P(u + e, 0, beam), 0.013, STEEL);
        frameBox(m, f, u - half, u + half, -0.1, 0.1, seat - 0.05, seat, BLACK);
        // its back and front
        if (small) for (const v of [-0.15, 0.13]) frameBox(m, f, u - 0.2, u + 0.2, v, v + 0.03, 0.46, 0.74, BLACK);
    }
}

/** A round net in a ring, for more than one at a time. */
export function basketSwing(b: Yard, x: number, z: number, angle: number) {
    const f = frame(b, x, z, angle, 1.5, 2.4, PLAY[Math.floor(placeChance(x, z) * 4)]!), m = b.m, n = 12, r = 0.55, y = 0.5;
    const at = (i: number, k = r) => f.P(Math.cos((i / n) * 6.2832) * k, Math.sin((i / n) * 6.2832) * k, y);
    for (let i = 0; i < n; i++) bar(m, at(i), at(i + 1), 0.045, BLACK, 4);
    for (const o of [-0.25, 0, 0.25]) { const e = Math.sqrt(r * r - o * o); bar(m, f.P(-e, o, y), f.P(e, o, y), 0.012, ROPE); bar(m, f.P(o, -e, y), f.P(o, e, y), 0.012, ROPE); }
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) bar(m, f.P(u * r * 0.7, v * r * 0.7, y), f.P(u * 0.4, 0, 2.4), 0.012, STEEL);
}

/** How a tower's slide goes, from its deck to its foot, as (u, height); its ladder is on the other side, `ladder` out from the middle (m). */
export const SLIDE = { way: [[-0.45, 1.3], [-0.2, 1.25], [1.75, 0.32], [2.3, 0.24]] as readonly UV[], deck: 1.3, middle: -1.1, ladder: -2.45 };

/** A tower under a roof: a ladder up on -u, a net on -v, a slide down to +u. */
export function climbingTower(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m, k = Math.floor(placeChance(x, z) * 4), main = PLAY[k]!, second = PLAY[(k + 1) % 4]!, c = -1.1, w = 0.65, deck = 1.3, eave = 2.55, top = 3.15;
    for (const u of [c - w, c + w]) for (const v of [-w, w]) frameBox(m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, -0.3, eave, WOOD);
    frameBox(m, f, c - w, c + w, -w, w, deck - 0.1, deck, WOOD);
    // boards on the far side, a rail over the net, a pointed roof
    frameBox(m, f, c - w, c + w, w - 0.02, w + 0.02, deck + 0.08, deck + 0.75, main);
    bar(m, f.P(c - w, -w, deck + 0.7), f.P(c + w, -w, deck + 0.7), 0.03, STEEL, 4);
    const e = w + 0.2, ring = [[-e, -e], [e, -e], [e, e], [-e, e]] as const;
    ring.forEach(([u, v], i) => {
        const [p, q] = ring[(i + 1) % 4]!, o = [(u + p) / 2, (v + q) / 2] as const, tri = [f.P(c + u, v, eave - 0.05), f.P(c + p, q, eave - 0.05), f.P(c, 0, top)] as const;
        m.tri(...tri, second, f.N(o[0], o[1], 0.9));
        m.tri(...tri, second, f.N(-o[0], -o[1], -0.9));
    });
    // the ladder
    for (const v of [-0.28, 0.28]) bar(m, f.P(c - w - 0.45, v, -0.1), f.P(c - w, v, deck + 0.6), 0.03, STEEL, 4);
    for (let i = 1; i < 5; i++) { const y = i * 0.27, u = c - w - 0.45 + (0.45 * (y + 0.1)) / (deck + 0.7); bar(m, f.P(u, -0.28, y), f.P(u, 0.28, y), 0.022, WOOD, 4); }
    // the net
    for (let i = 0; i < 4; i++) { const t = -w + 0.1 + (i * (2 * w - 0.2)) / 3; bar(m, f.P(c + t, -w - 0.5, -0.05), f.P(c + t, -w, deck), 0.014, ROPE); }
    for (let i = 1; i < 4; i++) bar(m, f.P(c - w, -w - 0.5 * (1 - i / 4), deck * i / 4), f.P(c + w, -w - 0.5 * (1 - i / 4), deck * i / 4), 0.014, ROPE);
    // the slide: down, then level at its foot
    const s = 0.24, { way } = SLIDE;
    for (let i = 0; i + 1 < way.length; i++) {
        const [u0, y0] = way[i]!, [u1, y1] = way[i + 1]!, n = [y0 - y1, 0, u1 - u0] as const;
        m.quad(f.P(u0, -s, y0), f.P(u1, -s, y1), f.P(u1, s, y1), f.P(u0, s, y0), STEEL, f.N(...n));
        m.quad(f.P(u0, -s, y0 - 0.03), f.P(u1, -s, y1 - 0.03), f.P(u1, s, y1 - 0.03), f.P(u0, s, y0 - 0.03), main, f.N(-n[0], 0, -n[2]));
        for (const v of [-s, s]) for (const o of [-1, 1]) m.quad(f.P(u0, v + o * 0.015, y0 - 0.06), f.P(u1, v + o * 0.015, y1 - 0.06), f.P(u1, v + o * 0.015, y1 + 0.15), f.P(u0, v + o * 0.015, y0 + 0.15), main, f.N(0, o, 0));
    }
    for (const v of [-s, s]) bar(m, f.P(2.1, v, -0.2), f.P(2.1, v, 0.26), 0.025, STEEL, 4);
    frameBox(b.solid, f, c - w - 0.1, c + w + 0.05, -w - 0.1, w + 0.1, -0.3, eave, WOOD);
    frameBox(b.solid, f, c + w, 0.9, -s, s, -0.3, 0.9, WOOD);
    frameBox(b.solid, f, 0.9, 2.3, -s, s, -0.3, 0.35, WOOD);
}

/** A horse from the side: its body, its neck, its head, an ear, its tail. */
const HORSE: readonly (readonly UV[])[] = [
    [[-0.42, 0.46], [-0.3, 0.38], [0.26, 0.38], [0.38, 0.5], [0.34, 0.66], [-0.36, 0.66]],
    [[0.12, 0.64], [0.36, 0.56], [0.5, 0.92], [0.36, 0.96]],
    [[0.36, 0.96], [0.38, 0.82], [0.66, 0.7], [0.72, 0.78], [0.52, 0.97]],
    [[0.38, 0.95], [0.46, 0.95], [0.4, 1.05]],
    [[-0.38, 0.64], [-0.42, 0.52], [-0.58, 0.38], [-0.56, 0.54]],
];
/** The colour of what stands at a place. */
export const playColour = (x: number, z: number): Color => PLAY[Math.floor(placeChance(x, z) * 4)]!;

/** An animal on a coil spring, its nose to +u. `still`: drawn; not where somebody else draws it, as it rocks (apps/client/src/swings/). */
export function springer(b: Yard, x: number, z: number, angle: number, still = true) {
    const f = spot(b, x, z, angle);
    if (still) springHorse(b.m, f, playColour(x, z));
    frameBox(b.solid, f, -0.45, 0.5, -0.18, 0.18, -0.3, 0.7, BLACK);
}
/** How high its seat is (m). */
export const HORSE_SEAT = 0.65;
export function springHorse(m: MeshBuilder, f: LocalFrame, col: Color) {
    const dark = col.clone().multiplyScalar(0.72);
    lathe(m, f, 0, 0, [[0.11, -0.1], [0.12, 0.06], [0.09, 0.14], [0.12, 0.22], [0.09, 0.3], [0.12, 0.38]], BLACK, 7);
    // two boards sawn out as a horse, the seat between them
    for (const v of [-0.13, 0.13]) for (const shape of HORSE) cutOut(m, f, v, 0.02, shape, col);
    frameBox(m, f, -0.34, 0.12, -0.17, 0.17, 0.6, 0.65, dark);
    bar(m, f.P(0.34, -0.3, 0.84), f.P(0.34, 0.3, 0.84), 0.02, BLACK, 4);
    bar(m, f.P(0.12, -0.32, 0.4), f.P(0.12, 0.32, 0.4), 0.02, BLACK, 4);
}

/** A seesaw: how high its middle is, how far out one sits and how high over the board's middle line, and how it rests when nobody does (its rise a metre along u). */
export const SEESAW = { middle: 0.55, out: 1.5, seat: 0.1 } as const;
export const seesawRest = (x: number, z: number): number => (placeChance(x, z) * 9 % 1 < 0.5 ? 0.17 : -0.17);

/** A seesaw for two, resting on its one end. `still`: its board too; not where somebody else draws it, as it goes (apps/client/src/swings/). */
export function seesaw(b: Yard, x: number, z: number, angle: number, still = true) {
    const f = spot(b, x, z, angle);
    for (const v of [-0.16, 0.16]) bar(b.m, f.P(0, v, -0.2), f.P(0, v, 0.62), 0.045, STEEL, 5);
    if (still) seesawBoard(b.m, f, playColour(x, z), seesawRest(x, z), SEESAW.middle);
    frameBox(b.solid, f, -1.7, 1.7, -0.15, 0.15, -0.2, 0.6, STEEL);
}
/** Its board, its seats and handles, its middle `up` over the frame's ground. */
export function seesawBoard(m: MeshBuilder, f: LocalFrame, col: Color, tilt: number, up: number) {
    const y = (u: number) => up + u * tilt;
    log(m, f, -1.7, 0, 1.7, 0, y(-1.7), 0.07, col, col, y(1.7));
    for (const u of [-1.5, 1.5]) {
        const i = u - Math.sign(u) * 0.38;
        frameBox(m, f, u - 0.17, u + 0.17, -0.15, 0.15, y(u) + 0.05, y(u) + 0.1, BLACK);
        bar(m, f.P(i, 0, y(i)), f.P(i, 0, y(i) + 0.32), 0.02, STEEL, 4);
        bar(m, f.P(i, -0.17, y(i) + 0.32), f.P(i, 0.17, y(i) + 0.32), 0.02, STEEL, 4);
    }
}

/** A square sandpit in round logs, with a board to sit and bake on in two corners. */
export function sandpit(b: Yard, x: number, z: number, angle: number, s = 1.6) {
    const f = spot(b, x, z, angle), m = b.m;
    for (const e of [-s, s]) { log(m, f, -s - 0.22, e, s + 0.22, e, 0.17, 0.13); log(m, f, e, -s + 0.1, e, s - 0.1, 0.13, 0.13); }
    // (and down into the ground, which isn't level)
    frameBox(m, f, -s - 0.08, s + 0.08, -s - 0.08, s + 0.08, -0.35, 0.1, WOOD, { top: false, under: false });
    m.quad(f.P(-s, -s, 0.12), f.P(s, -s, 0.12), f.P(s, s, 0.12), f.P(-s, s, 0.12), SAND, f.N(0, 0, 1));
    for (const e of [-1, 1]) for (const up of [0.3, 0.26]) m.tri(f.P(e * s, e * s, up), f.P(e * (s - 0.75), e * s, up), f.P(e * s, e * (s - 0.75), up), WOOD, f.N(0, 0, up === 0.3 ? 1 : -1));
    lathe(m, f, 0.45, -0.3, [[0.09, 0.12], [0.12, 0.3]], PLAY[0]!, 7);
    lathe(m, f, -0.4, 0.35, [[0.22, 0.12], [0, 0.32]], SAND, 7);
    for (const e of [-s, s]) { frameBox(b.solid, f, -s, s, e - 0.13, e + 0.13, -0.2, 0.28, WOOD); frameBox(b.solid, f, e - 0.13, e + 0.13, -s, s, -0.2, 0.28, WOOD); }
}

/** A log to balance along, on two feet. */
export function balanceBeam(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    log(b.m, f, -1.5, 0, 1.5, 0, 0.34, 0.11);
    for (const u of [-1.2, 1.2]) frameBox(b.m, f, u - 0.07, u + 0.07, -0.2, 0.2, -0.2, 0.26, WOOD);
    frameBox(b.solid, f, -1.5, 1.5, -0.12, 0.12, -0.2, 0.44, WOOD);
}

const HOUSE = ['#8f2f21', '#d9b75b', '#4d7f9d', '#6c8f5a'].map((c) => new Color(c));
const MAKE: Record<PlayKind, (b: Yard, x: number, z: number, angle: number, still?: boolean) => void> = {
    swings: swingFrame, basket: basketSwing, tower: climbingTower, springer, seesaw, beam: balanceBeam, sandpit: (b, x, z, a) => sandpit(b, x, z, a),
    playhouse: (b, x, z, a) => playhouse(b, x, z, a, HOUSE[Math.floor(placeChance(x, z) * 4)]!),
};
/** `still`: with what of it moves when somebody is on it, which the game draws itself. */
export const playThing = (b: Yard, kind: PlayKind, x: number, z: number, angle: number, still = true) => MAKE[kind](b, x, z, angle, still);
