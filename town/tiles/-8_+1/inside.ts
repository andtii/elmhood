// OakValley's hall from inside, in steps (hall/room.ts): carpet, walls and ceiling, what stands there (furnish.ts) and what shines. Its light
// is that of its own lamps, worked out once per vertex: no light source, an unlit material. The lanes, pins and screens are the game's
// (bowling/ in the client). All of it made up (refs.md).
import { BufferGeometry, Color } from 'three';
import { bakeLamps, frameBox, MeshBuilder, placeChance, roomTiles, roomWall, shadeCorners, sheet, type RoomBox, type RoomLamp } from '@elmhood/town-kit';
import { BACK_X, CEIL, COUNTER, DOOR_Z, FOUL_X, LANES, LANE_LEN, RACK, RACK_LEN, WALL, X1, Z0, Z1, laneZ } from './oakvalley.ts';
import { furnish, LANES_N, LANES_S, LOUNGE, PAIRS, RETURN, W } from './furnish.ts';

const C = (h: string) => new Color(h);
const CARPET = ['#2b356e', '#28316a', '#2e3a77'].map(C), SPARKS = ['#36b9b0', '#f07a3a', '#e85a9b', '#f2c14e', '#6f7fe0'].map(C), PATH = C('#ffcf2a'), NAVY = C('#1c2550');
const WALLS = C('#4c5cad'), PANEL = C('#a9713f'), RAIL = C('#5e3c20'), SKIRTING = C('#20232c'), TRIM = C('#2a2d36'), CEILING = C('#3a4270'), MASK = C('#33408c'), SHELF = C('#a9713f'), SHOE = [C('#c94a3a'), C('#3a5fc9'), C('#e6d9bd')];
const WARM = C('#fff3d0'), COOL = C('#dfe6ff'), PINK = C('#ff4fa0'), BLUE = C('#36c6ff');
const x0 = BACK_X, x1 = X1 - WALL, z0 = Z0 + WALL, z1 = Z1 - WALL;
/** The front rooms' strips of light (x), and the sides of the glazed way in (z). */
const STRIPS = [-1959, -1955, -1952.5], G0 = DOOR_Z - 4.5, G1 = DOOR_Z + 4.5;
/** Where the approaches end and the carpet begins. */
const APPROACH = FOUL_X + 4.6;

/** Dark panes behind the glass while the hall isn't drawn. */
export function lid(): BufferGeometry {
    const m = new MeshBuilder();
    m.quad(W.P(x1 + 0.02, G0, 0), W.P(x1 + 0.02, G1, 0), W.P(x1 + 0.02, G1, 2.8), W.P(x1 + 0.02, G0, 2.8), NAVY, [1, 0, 0]);
    return m.geometry();
}

/** The lamps' light: the strips over the front room and the lanes, the neon along the walls and over the pins; the lounge's own are furnish.ts'. */
function lights(): RoomLamp[] {
    const l: RoomLamp[] = [];
    for (const x of [-1959, -1953.5]) for (let z = z0 + 2; z < z1; z += 3.6) l.push({ at: W.P(x, z, CEIL - 0.15), reach: 8, light: [1.05, 0.93, 0.7] });
    for (let x = x0 + 3; x < FOUL_X + 3; x += 4) for (const z of [LANES_N + 1.5, (LANES_N + LANES_S) / 2, LANES_S - 1.5]) l.push({ at: W.P(x, z, CEIL - 0.15), reach: 8, light: [0.6, 0.63, 0.74] });
    for (let x = x0 + 1; x < x1; x += 2.4) for (const [z, light] of [[z0 + 0.35, [0.85, 0.16, 0.45]], [z1 - 0.35, [0.1, 0.5, 0.75]]] as const) l.push({ at: W.P(x, z, 3.14), reach: 2.6, light });
    return l;
}

function floor(m: MeshBuilder, box: RoomBox) {
    // carpet before the lanes and beside them, with sparks woven into it, longer one way
    const parts: RoomBox[] = [{ ...box, u0: APPROACH }, { ...box, u1: APPROACH, v1: LANES_N - 0.1 }, { ...box, u1: APPROACH, v0: LANES_S + 0.1 }];
    for (const r of parts) {
        roomTiles(m, W, r, { size: 1, colour: (_i, _j, u, v) => CARPET[Math.floor(placeChance(u, v) * 2.99)]! });
        for (let u = r.u0 + 0.5; u < r.u1 - 0.3; u += 0.8) for (let v = r.v0 + 0.5; v < r.v1 - 0.3; v += 0.8) {
            const a = placeChance(u, v, 1) * Math.PI * 2, L = 0.12 + 0.2 * placeChance(u, v, 2), x = u + 0.3 * placeChance(u, v, 3), z = v + 0.3 * placeChance(u, v, 4), dx = Math.cos(a), dz = Math.sin(a);
            const P = (t: number, s: number) => W.P(x + dx * t - dz * s, z + dz * t + dx * s, 0.004);
            m.tri(P(-L, 0), P(L, 0.03), P(L, -0.03), SPARKS[Math.floor(placeChance(u, v, 5) * 4.99)]!, [0, 1, 0]);
        }
    }
    // the yellow path from the doors to the rack, arrows on it, a round spot before the rack
    const ax = x1 - 0.4, az = DOOR_Z, bx = RACK.x + 0.55, bz = RACK.z + 0.2, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    const P = (t: number, s: number, y: number) => W.P(ax + dx * t - dz * s, az + dz * t + dx * s, y);
    sheet(m, P(0, -0.32, 0.008), W.N(dx * len, dz * len, 0), W.N(-dz * 0.64, dx * 0.64, 0), PATH, [0, 1, 0]);
    for (let t = 0.6; t < len - 0.4; t += 1.1) m.tri(P(t, -0.18, 0.012), P(t, 0.18, 0.012), P(t + 0.5, 0, 0.012), NAVY, [0, 1, 0]);
    for (let i = 0; i < 20; i++) { const q = (k: number) => W.P(bx + Math.cos((k * Math.PI) / 10) * 0.75, bz + Math.sin((k * Math.PI) / 10) * 0.75, 0.01); m.tri(W.P(bx, bz, 0.01), q(i), q(i + 1), PATH, [0, 1, 0]); }
}

function shell(m: MeshBuilder) {
    const look = { plaster: WALLS, skirting: SKIRTING, trim: TRIM, panel: { h: 1.15, colour: PANEL, rail: RAIL } };
    roomWall(m, W, [x0, z0 + 0.02], [x1, z0 + 0.02], [0, 1], 0, CEIL, look);
    roomWall(m, W, [x0, z1 - 0.02], [x1, z1 - 0.02], [0, -1], 0, CEIL, look);
    // the glazed way in
    roomWall(m, W, [x1 - 0.02, z0], [x1 - 0.02, z1], [-1, 0], 0, CEIL, look, [{ a0: G0 - z0, a1: G1 - z0, y0: 0, y1: 2.8 }], 0.1);
    // over the pins, the pinsetters' room behind it
    sheet(m, W.P(x0 + 0.01, z0, 0), W.N(0, z1 - z0, 0), W.N(0, 0, CEIL), MASK, [1, 0, 0], 1.2);
    // the ceiling, with a dark housing round every strip of light
    sheet(m, W.P(x0, z0, CEIL), W.N(x1 - x0, 0, 0), W.N(0, z1 - z0, 0), CEILING, [0, -1, 0], 1.6);
    for (let i = 0; i < LANES; i++) frameBox(m, W, FOUL_X - LANE_LEN + 0.9, FOUL_X + 3.1, laneZ(i) - 0.11, laneZ(i) + 0.11, CEIL - 0.08, CEIL, TRIM, { top: false });
    for (const x of STRIPS) frameBox(m, W, x - 0.16, x + 0.16, z0 + 0.9, z1 - 0.9, CEIL - 0.08, CEIL, TRIM, { top: false });
}

/** The shoes to hire and the till, behind the counter. */
function kassa(m: MeshBuilder, glow: MeshBuilder) {
    frameBox(m, W, COUNTER.x0, COUNTER.x1, z0 + 0.02, z0 + 0.06, 0.3, 2.35, RAIL);
    for (const x of [COUNTER.x0, COUNTER.x1]) frameBox(m, W, x - 0.03, x + 0.03, z0 + 0.02, z0 + 0.42, 0, 2.35, SHELF);
    for (const y of [0.4, 0.9, 1.4, 1.9, 2.35]) frameBox(m, W, COUNTER.x0, COUNTER.x1, z0 + 0.02, z0 + 0.42, y - 0.035, y, SHELF);
    for (const y of [0.4, 0.9, 1.4, 1.9]) for (let j = 0; j < 14; j++) for (const s of [0, 0.12]) {
        if (placeChance(j, y) < 0.15) continue;
        const x = COUNTER.x0 + 0.16 + j * 0.33 + s, c = SHOE[Math.floor(placeChance(j, y, 2) * 2.99)]!;
        frameBox(m, W, x - 0.045, x + 0.045, z0 + 0.12, z0 + 0.38, y, y + 0.05, c, { under: false }); frameBox(m, W, x - 0.045, x + 0.045, z0 + 0.12, z0 + 0.22, y + 0.05, y + 0.1, c, { under: false });
    }
    const tx = COUNTER.x1 - 1.1, tz = (COUNTER.z0 + COUNTER.z1) / 2;
    frameBox(m, W, tx - 0.03, tx + 0.03, tz - 0.03, tz + 0.03, 1.1, 1.24, SKIRTING); frameBox(m, W, tx - 0.24, tx + 0.24, tz - 0.02, tz + 0.02, 1.22, 1.54, SKIRTING);
    glow.quad(W.P(tx - 0.21, tz - 0.024, 1.25), W.P(tx + 0.21, tz - 0.024, 1.25), W.P(tx + 0.21, tz - 0.024, 1.51), W.P(tx - 0.21, tz - 0.024, 1.51), COOL, [0, 0, -1]);
}

function shining(glow: MeshBuilder) {
    const under = (a: number, b: number, c: number, d: number, col: Color) => glow.quad(W.P(a, c, CEIL - 0.085), W.P(b, c, CEIL - 0.085), W.P(b, d, CEIL - 0.085), W.P(a, d, CEIL - 0.085), col, [0, -1, 0]);
    for (let i = 0; i < LANES; i++) under(FOUL_X - LANE_LEN + 1, FOUL_X + 3, laneZ(i) - 0.06, laneZ(i) + 0.06, COOL);
    for (const x of STRIPS) under(x - 0.1, x + 0.1, z0 + 1, z1 - 1, WARM);
    // the neon along the walls, pink and blue, and bars of both over the pins
    for (const [z, col, n] of [[z0, PINK, 1], [z1, BLUE, -1]] as const) { const z2 = z + n * 0.05; glow.quad(W.P(x0, z2, 3.1), W.P(x1, z2, 3.1), W.P(x1, z2, 3.18), W.P(x0, z2, 3.18), col, [0, 0, n]); }
    for (let i = 0; i < 6; i++) { const a = z1 - 1 - i * 4, b = a - 2, y = 2.2 + (i % 2) * 0.4, q = 1.9 + ((i + 1) % 2) * 0.4; glow.quad(W.P(x0 + 0.03, a, y), W.P(x0 + 0.03, b, q), W.P(x0 + 0.03, b, q + 0.2), W.P(x0 + 0.03, a, y + 0.2), i % 2 ? PINK : BLUE, [1, 0, 0]); }
    // a thin line of light where each ball return stands
    for (const z of PAIRS) for (const s of [-1, 1]) glow.quad(W.P(RETURN.x0, z + s * 0.245, 0.46), W.P(RETURN.x1, z + s * 0.245, 0.46), W.P(RETURN.x1, z + s * 0.245, 0.49), W.P(RETURN.x0, z + s * 0.245, 0.49), BLUE, [0, 0, s]);
}

/** The hall in steps (hall/room.ts). */
export function roomSteps(add: (kind: 'lit' | 'glow', g: BufferGeometry) => void) {
    const glow = new MeshBuilder(), lamps = lights(), stands = [
        ...PAIRS.flatMap((z) => [{ u0: -1959, u1: -1958.38, v0: z - 1.05, v1: z + 1.05 }, { u0: -1960.4, u1: -1960, v0: z - 0.25, v1: z + 0.25 }]),
        { u0: RACK.x - 0.6, u1: RACK.x, v0: RACK.z - RACK_LEN / 2, v1: RACK.z + RACK_LEN / 2 }, { u0: COUNTER.x0, u1: COUNTER.x1, v0: COUNTER.z0, v1: COUNTER.z1 },
        ...LOUNGE.xs.flatMap((x) => [-0.8, 0, 0.8].map((e) => ({ u0: x - 0.2, u1: x + 0.2, v0: LOUNGE.z + e - 0.2, v1: LOUNGE.z + e + 0.2 }))),
    ];
    const box: RoomBox = { u0: x0, u1: x1, v0: z0, v1: z1, y0: 0, y1: CEIL, stands };
    const made = new MeshBuilder();
    /** Lit by every lamp there is, and darker in the hall's corners. */
    const done = (m: MeshBuilder) => add('lit', shadeCorners(bakeLamps(m.geometry(), lamps, [0.36, 0.36, 0.42]), W, box, 0.3, 0.8));
    return [
        () => furnish({ m: made, glow, lamps }),   // (first: the lounge's lamps light the rest too)
        () => done(made),
        () => { const m = new MeshBuilder(); kassa(m, glow); done(m); },
        () => { const m = new MeshBuilder(); floor(m, box); done(m); },
        () => { const m = new MeshBuilder(); shell(m); done(m); },
        () => { shining(glow); add('glow', glow.geometry()); },
    ];
}
