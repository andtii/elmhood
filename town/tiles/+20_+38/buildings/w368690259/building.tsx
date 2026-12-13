// Diö ishall (OSM w368690259), Per-Inge Ohlssons isgata 4: the village's ice rink, built 1979, room
// for some 800. A long low box of dark red ribbed sheet metal on a concrete plinth, white corners and
// eaves, a band of high windows along both long sides and a low-pitched dark grey roof. The ground
// falls five metres across it, so the floor lies level with the highest ground (the generated base)
// and the plinth stands tall on the low side. The way in is a glazed double door under a canopy
// in the high long side, with the hall's name over it (the sliding leaves are the hall layer's:
// ../../halls.ts). Inside: a 56 × 26 m rink with rounded corners, white boards with a yellow kick
// plate and glass above, the red and blue lines, face-off circles and spots, two goals with nets and
// creases, the players' benches by the door with gates onto the ice, five rows of stands along the
// far side, steel trusses with rows of lamps under a white ceiling, and the clock on the end wall.
// The inside is drawn unlit (the lamps light it evenly, day and night) and only near.
// Exports its collider: the walls, the floor, the boards (open at the gates), the stands, the roof.
// Measures in hall.ts; see refs.md.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import {
    CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
} from 'three';
import { beamBetween, createBuildingMaterial, frameBox, gableRoof, LocalFrame, MeshBuilder, Wall, type GenBuilding, type V3 } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { me } from '../../../../../apps/client/src/state.ts';
import {
    BENCHES, BLUE_U, BOARDS_H, DOOR, DOOR_DROP, EAVE, FOOT, GATE_W, GLASS_H, GOAL, GOAL_U, HU, HV, RIDGE, RINK, rinkOutline, SPOT_U, SPOT_V, STANDS, WALL,
} from './hall.ts';

const C = {
    sheet: new Color('#8e3d31'), rib: new Color('#7a3329'), plinth: new Color('#9b9a95'),
    trim: new Color('#efede6'), roof: new Color('#43474d'), under: new Color('#5a5e64'),
    band: new Color('#c9d6da'), bandFrame: new Color('#efede6'), door: new Color('#3b4048'),
    canopy: new Color('#efede6'), ramp: new Color('#8f8e89'),
    // inside (unlit: these are the colours as the lamps show them)
    floor: new Color('#9a9da1'), ice: new Color('#eef5fa'), red: new Color('#d0453a'), blue: new Color('#3d6fb4'),
    crease: new Color('#a9cdea'), board: new Color('#f7f7f3'), boardOut: new Color('#e4e3dd'), kick: new Color('#e8c13f'),
    cap: new Color('#cfd3d6'), net: new Color('#f2f2ee'), post: new Color('#d33b30'),
    panel: new Color('#b49a7c'), wallIn: new Color('#dfe3e5'), ceiling: new Color('#e8ebed'), truss: new Color('#6e747b'),
    lamp: new Color('#fffdf2'), rubber: new Color('#3a4049'), bench: new Color('#b98a55'),
    step: new Color('#a8aaad'), seatA: new Color('#F2C14E'), seatB: new Color('#2E3A5C'), rail: new Color('#5d636b'),
};

/** The inside is drawn within this far of the hall's walls (m): it is only seen through the door. */
const INSIDE_NEAR = 40;

const A = RINK.len / 2, B = RINK.wid / 2;

// --- the outside ---------------------------------------------------------------------------------

/** A side of sheet metal from the foot to `top(a)`, ribs every 0.9 m, the door's hole cut out. */
function sheetSide(w: Wall, top: (a: number) => number, hole?: [number, number, number]) {
    const L = w.len;
    // plinth: concrete to 0.45 above the floor, standing out a little
    w.block(0, L, FOOT, 0.45, 0, 0.04, C.plinth);
    const y0 = 0.45;
    const cut = hole ? [hole[0], hole[1]] : null;
    const spans: [number, number][] = cut ? [[0, cut[0]], [cut[1], L]] : [[0, L]];
    for (const [a0, a1] of spans) {
        // a gable's top slopes: draw it in strips so the top follows the roof
        const n = Math.max(1, Math.ceil((a1 - a0) / 2));
        for (let i = 0; i < n; i++) {
            const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n;
            w.m.quad(w.at(p, y0), w.at(q, y0), w.at(q, top(q)), w.at(p, top(p)), C.sheet, w.n);
        }
    }
    if (cut && hole) {
        // over the door
        w.rect(cut[0], cut[1], hole[2], top((cut[0] + cut[1]) / 2), 0, C.sheet);
        // the door's frame and reveal
        w.block(cut[0] - 0.12, cut[0], 0, hole[2] + 0.12, 0, 0.06, C.door);
        w.block(cut[1], cut[1] + 0.12, 0, hole[2] + 0.12, 0, 0.06, C.door);
        w.block(cut[0], cut[1], hole[2], hole[2] + 0.12, 0, 0.06, C.door);
    }
    for (let a = 0.6; a < L - 0.3; a += 0.9) {
        if (cut && a > cut[0] - 0.2 && a < cut[1] + 0.2) continue;
        w.block(a, a + 0.07, y0, top(a + 0.035) - 0.05, 0, 0.035, C.rib);
    }
}

function outside(m: MeshBuilder, f: LocalFrame) {
    const flat = () => EAVE;
    const k = (RIDGE - EAVE) / HV;
    const gableTop = (v: number) => EAVE + (HV - Math.abs(v)) * k;
    // long sides: -v (the door, the high ground) and +v
    const south = Wall.between(m, f, -HU, -HV, HU, -HV, 0, -1);
    sheetSide(south, flat, [DOOR.u - DOOR.w / 2 + HU, DOOR.u + DOOR.w / 2 + HU, DOOR.h]);
    const north = Wall.between(m, f, HU, HV, -HU, HV, 0, 1);
    sheetSide(north, flat);
    // gables
    const east = Wall.between(m, f, HU, -HV, HU, HV, 1, 0);
    sheetSide(east, (a) => gableTop(-HV + a));
    const west = Wall.between(m, f, -HU, HV, -HU, -HV, -1, 0);
    sheetSide(west, (a) => gableTop(HV - a));
    // the high windows: a panel every 7.5 m along both long sides
    for (const w of [south, north]) {
        for (let a = 4.5; a < w.len - 3; a += 7.5) {
            w.block(a - 0.08, a + 3.08, 4.52, 5.68, 0, 0.05, C.bandFrame);
            w.block(a, a + 3, 4.6, 5.6, 0, 0.07, C.band);
        }
    }
    // white corners and eave boards
    for (const [u, v] of [[-HU, -HV], [HU, -HV], [HU, HV], [-HU, HV]] as const) {
        frameBox(m, f, u - 0.1 * Math.sign(u), u + 0.1 * Math.sign(u), v - 0.1 * Math.sign(v), v + 0.1 * Math.sign(v), 0.45, EAVE, C.trim);
    }
    for (const s of [-1, 1]) frameBox(m, f, -HU - 0.05, HU + 0.05, s * HV - 0.05, s * HV + 0.05, EAVE - 0.3, EAVE + 0.02, C.trim);
    gableRoof(m, f, { u0: -HU, u1: HU, W: HV, eave: EAVE, ridge: RIDGE, over: 0.6, gableOver: [0.4, 0.4], thick: 0.25, colour: C.roof, under: C.under, fascia: C.trim, steps: 0.4 });
    // the canopy over the door
    const d0 = DOOR.u - 2.2, d1 = DOOR.u + 2.2;
    frameBox(m, f, d0, d1, -HV - 2.2, -HV, 3.05, 3.3, C.canopy);
    for (const u of [d0 + 0.15, d1 - 0.15]) frameBox(m, f, u - 0.07, u + 0.07, -HV - 2.1, -HV - 1.96, -0.6, 3.05, C.trim);
}

/** The ramp from the door down to the ground before it (`drop` below the floor). */
function ramp(m: MeshBuilder, f: LocalFrame, drop: number, col: Color) {
    const u0 = DOOR.u - 1.8, u1 = DOOR.u + 1.8, v0 = -HV, v1 = -HV - Math.max(1.2, drop * 6);
    const p = f.P;
    m.quad(p(u0, v1, -drop), p(u1, v1, -drop), p(u1, v0, 0), p(u0, v0, 0), col, f.N(0, -drop, 1));
    for (const u of [u0, u1]) m.quad(p(u, v1, -drop - 0.3), p(u, v0, -0.3), p(u, v0, 0), p(u, v1, -drop), col, f.N(Math.sign(u - DOOR.u), 0, 0));
}

// --- the inside ----------------------------------------------------------------------------------

/** A flat rectangle facing up at height y. */
function flat(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y: number, col: Color) {
    m.quad(f.P(u0, v0, y), f.P(u1, v0, y), f.P(u1, v1, y), f.P(u0, v1, y), col, f.N(0, 0, 1));
}

/** A ring (or a disc, r0 = 0) on the ice from angle t0 to t1. */
function ring(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r0: number, r1: number, y: number, col: Color, t0 = 0, t1 = 2 * Math.PI, n = 36) {
    for (let i = 0; i < n; i++) {
        const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n;
        const P = (r: number, t: number) => f.P(cu + r * Math.cos(t), cv + r * Math.sin(t), y);
        if (r0 <= 0) m.tri(f.P(cu, cv, y), P(r1, a), P(r1, b), col, f.N(0, 0, 1));
        else m.quad(P(r0, a), P(r1, a), P(r1, b), P(r0, b), col, f.N(0, 0, 1));
    }
}

/** The boards' runs (u, v polylines round the rink), split at the gates by the benches. */
export function boardRuns(): [number, number][][] {
    const o = rinkOutline(0, 10), runs: [number, number][][] = [];
    // the outline is counter-clockwise from the +u+v corner; the straight at v = -B runs from
    // (-(A - r), -B) to (A - r, -B): cut the gates out of it
    const gates = BENCHES.map((b) => [(b.u0 + b.u1) / 2 - GATE_W / 2, (b.u0 + b.u1) / 2 + GATE_W / 2] as const);
    let run: [number, number][] = [];
    for (let i = 0; i < o.length; i++) {
        const p = o[i]!, q = o[(i + 1) % o.length]!;
        run.push(p);
        if (Math.abs(p[1] + B) < 1e-6 && Math.abs(q[1] + B) < 1e-6 && q[0] > p[0]) {
            for (const [g0, g1] of gates) { run.push([g0, -B]); runs.push(run); run = [[g1, -B]]; }
        }
    }
    run.push(o[0]!);
    runs.push(run);
    return runs;
}

/** The boards along a run: the white inner face with the yellow kick plate, the cap, the outer face. */
function boards(m: MeshBuilder, f: LocalFrame, run: [number, number][]) {
    for (let i = 0; i + 1 < run.length; i++) {
        const [u0, v0] = run[i]!, [u1, v1] = run[i + 1]!;
        const L = Math.hypot(u1 - u0, v1 - v0);
        if (L < 1e-3) continue;
        // the inward normal (towards the rink's middle) and the board's thickness outwards
        let nu = -(v1 - v0) / L, nv = (u1 - u0) / L;
        const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
        if (nu * -mu + nv * -mv < 0) { nu = -nu; nv = -nv; }
        const T = 0.14, ou = -nu * T, ov = -nv * T;
        const p = f.P, nIn = f.N(nu, nv, 0), nOut = f.N(-nu, -nv, 0);
        m.quad(p(u0, v0, 0.06), p(u1, v1, 0.06), p(u1, v1, 0.26), p(u0, v0, 0.26), C.kick, nIn);
        m.quad(p(u0, v0, 0.26), p(u1, v1, 0.26), p(u1, v1, BOARDS_H), p(u0, v0, BOARDS_H), C.board, nIn);
        m.quad(p(u0, v0, BOARDS_H), p(u1, v1, BOARDS_H), p(u1 + ou, v1 + ov, BOARDS_H), p(u0 + ou, v0 + ov, BOARDS_H), C.cap, f.N(0, 0, 1));
        m.quad(p(u0 + ou, v0 + ov, 0), p(u1 + ou, v1 + ov, 0), p(u1 + ou, v1 + ov, BOARDS_H), p(u0 + ou, v0 + ov, BOARDS_H), C.boardOut, nOut);
    }
    // the ends of a run (at a gate)
    for (const [u, v] of [run[0]!, run[run.length - 1]!]) {
        if (Math.abs(v + B) > 1e-6) continue;
        frameBox(m, f, u - 0.07, u + 0.07, v - 0.14, v, 0, BOARDS_H, C.cap);
    }
}

/** Glass above the boards: all round but along the benches. */
function glass(m: MeshBuilder, f: LocalFrame, run: [number, number][]) {
    for (let i = 0; i + 1 < run.length; i++) {
        const [u0, v0] = run[i]!, [u1, v1] = run[i + 1]!;
        if (v0 < -B + 0.01 && v1 < -B + 0.01 && Math.max(u0, u1) > -10.5 && Math.min(u0, u1) < 10.5) continue;
        const p = f.P;
        m.quad(p(u0, v0, BOARDS_H), p(u1, v1, BOARDS_H), p(u1, v1, BOARDS_H + GLASS_H), p(u0, v0, BOARDS_H + GLASS_H), C.ice, f.N(0, 0, 1));
    }
}

/** A goal on the goal line at u = s·GOAL_U, its mouth towards the rink's middle. */
function goal(m: MeshBuilder, f: LocalFrame, s: number) {
    const u = s * GOAL_U, back = u + s * GOAL.d, hw = GOAL.w / 2, h = GOAL.h, t = 0.03;
    const p = f.P;
    // posts and the crossbar
    for (const v of [-hw, hw]) frameBox(m, f, u - t, u + t, v - t, v + t, 0.06, h, C.post);
    frameBox(m, f, u - t, u + t, -hw - t, hw + t, h - 2 * t, h, C.post);
    // the frame on the ice and the net: back, sides, top
    frameBox(m, f, Math.min(u, back), Math.max(u, back), -hw - t, -hw + t, 0.06, 0.1, C.post);
    frameBox(m, f, Math.min(u, back), Math.max(u, back), hw - t, hw + t, 0.06, 0.1, C.post);
    frameBox(m, f, back - t, back + t, -hw, hw, 0.06, 0.1, C.post);
    m.quad(p(back, -hw, 0.06), p(back, hw, 0.06), p(u + s * 0.35, hw, h), p(u + s * 0.35, -hw, h), C.net, f.N(-s, 0, 0.6));
    for (const v of [-hw, hw]) m.quad(p(u, v, 0.06), p(back, v, 0.06), p(u + s * 0.35, v, h), p(u, v, h), C.net, f.N(0, Math.sign(v), 0));
    m.quad(p(u, -hw, h), p(u + s * 0.35, -hw, h), p(u + s * 0.35, hw, h), p(u, hw, h), C.net, f.N(0, 0, 1));
    // the crease: a half disc in front of the goal
    ring(m, f, u, 0, 0, 1.8, 0.064, C.crease, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? 1.5 * Math.PI : Math.PI / 2, 18);
    ring(m, f, u, 0, 1.75, 1.8, 0.066, C.red, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? 1.5 * Math.PI : Math.PI / 2, 18);
}

function inside(m: MeshBuilder, f: LocalFrame) {
    const iu = HU - WALL, iv = HV - WALL, g0 = f.base;
    flat(m, f, -iu, iu, -iv, iv, 0.01, C.floor);
    // the ice, a fan from the middle, and its markings
    const o = rinkOutline(0, 10);
    for (let i = 0; i < o.length; i++) {
        const [u0, v0] = o[i]!, [u1, v1] = o[(i + 1) % o.length]!;
        m.tri(f.P(0, 0, 0.06), f.P(u0, v0, 0.06), f.P(u1, v1, 0.06), C.ice, f.N(0, 0, 1));
    }
    flat(m, f, -0.15, 0.15, -B, B, 0.063, C.red);
    for (const s of [-1, 1]) {
        flat(m, f, s * BLUE_U - 0.15, s * BLUE_U + 0.15, -B, B, 0.063, C.blue);
        // the goal line, as far as the rounded corner lets it run
        const gu = GOAL_U, cu = A - RINK.r, dv = gu > cu ? Math.sqrt(Math.max(0, RINK.r ** 2 - (gu - cu) ** 2)) + (B - RINK.r) : B;
        flat(m, f, s * gu - 0.025, s * gu + 0.025, -dv + 0.05, dv - 0.05, 0.063, C.red);
        for (const sv of [-1, 1]) {
            ring(m, f, s * SPOT_U, sv * SPOT_V, 4.45, 4.5, 0.064, C.red);
            ring(m, f, s * SPOT_U, sv * SPOT_V, 0, 0.3, 0.064, C.red, 0, 2 * Math.PI, 14);
            ring(m, f, s * (BLUE_U - 1.5), sv * SPOT_V, 0, 0.3, 0.064, C.red, 0, 2 * Math.PI, 14);
        }
        goal(m, f, s);
    }
    ring(m, f, 0, 0, 4.45, 4.5, 0.064, C.blue);
    ring(m, f, 0, 0, 0, 0.15, 0.066, C.blue, 0, 2 * Math.PI, 12);
    for (const run of boardRuns()) boards(m, f, run);
    // the players' benches behind the boards on the door's side: rubber floor, the bench, a low wall
    for (const b of BENCHES) {
        flat(m, f, b.u0, b.u1, -B - 1.7, -B - 0.14, 0.02, C.rubber);
        frameBox(m, f, b.u0 + 0.2, b.u1 - 0.2, -B - 1.55, -B - 1.15, 0, 0.46, C.bench);
        frameBox(m, f, b.u0, b.u1, -B - 1.8, -B - 1.7, 0, 1.0, C.boardOut);
    }
    // the stands: concrete steps with a bench on each, a rail in front
    const S = STANDS;
    for (let r = 0; r < S.rows; r++) {
        const v0 = S.v0 + r * S.depth, y = (r + 1) * S.rise;
        frameBox(m, f, S.u0, S.u1, v0, iv, 0, y, C.step);
        frameBox(m, f, S.u0 + 0.3, S.u1 - 0.3, v0 + 0.36, v0 + 0.74, y, y + 0.42, r % 2 ? C.seatB : C.seatA);
    }
    frameBox(m, f, S.u0, S.u1, S.v0 - 0.05, S.v0, 0.95, 1.0, C.rail);
    for (let u = S.u0; u <= S.u1 + 0.01; u += 4) frameBox(m, f, u - 0.03, u + 0.03, S.v0 - 0.05, S.v0, 0, 0.95, C.rail);
    // the walls inside: wooden panels to 2.4 m, light grey above; the gables up to the ceiling
    const k = (RIDGE - EAVE) / HV;
    const top = (v: number) => EAVE + (HV - Math.abs(v)) * k - 0.3;
    const panels = (w: Wall, topAt: (a: number) => number, hole?: [number, number]) => {
        const spans: [number, number][] = hole ? [[0, hole[0]], [hole[1], w.len]] : [[0, w.len]];
        for (const [a0, a1] of spans) {
            w.rect(a0, a1, 0, 2.4, 0, C.panel);
            const n = Math.max(1, Math.ceil((a1 - a0) / 2));
            for (let i = 0; i < n; i++) {
                const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n;
                w.m.quad(w.at(p, 2.4), w.at(q, 2.4), w.at(q, topAt(q)), w.at(p, topAt(p)), C.wallIn, w.n);
            }
        }
        if (hole) w.rect(hole[0], hole[1], DOOR.h, topAt((hole[0] + hole[1]) / 2), 0, C.wallIn);
    };
    panels(Wall.between(m, f, HU - WALL, -iv, -HU + WALL, -iv, 0, 1), () => EAVE - 0.3, [HU - WALL - (DOOR.u + DOOR.w / 2), HU - WALL - (DOOR.u - DOOR.w / 2)]);
    panels(Wall.between(m, f, -HU + WALL, iv, HU - WALL, iv, 0, -1), () => EAVE - 0.3);
    panels(Wall.between(m, f, iu, iv, iu, -iv, -1, 0), (a) => top(iv - a));
    panels(Wall.between(m, f, -iu, -iv, -iu, iv, 1, 0), (a) => top(-iv + a));
    // the ceiling under the roof, the trusses and the lamps
    for (const s of [-1, 1]) {
        const p = f.P;
        m.quad(p(-iu, 0, RIDGE - 0.3), p(iu, 0, RIDGE - 0.3), p(iu, s * iv, top(iv)), p(-iu, s * iv, top(iv)), C.ceiling, f.N(0, -s * k, -1));
    }
    for (let u = -iu + 3.4; u < iu; u += 6) {
        frameBox(m, f, u - 0.1, u + 0.1, -iv, iv, EAVE - 0.75, EAVE - 0.55, C.truss);
        for (const s of [-1, 1]) {
            // the top chord under the ceiling, from the ridge down to the wall
            const a = f.P(u, 0, 0), b = f.P(u, s * iv, 0);
            beamBetween(m, [a[0], a[2]], [b[0], b[2]], g0 + RIDGE - 0.62, g0 + top(iv) - 0.32, 0.18, 0.2, C.truss);
            // struts from the tie beam up to it
            for (const v of [0.25, 0.5, 0.75]) {
                const vv = s * iv * v;
                frameBox(m, f, u - 0.05, u + 0.05, vv - 0.05, vv + 0.05, EAVE - 0.55, top(vv) - 0.3, C.truss);
            }
        }
        if (Math.abs(u) < A + 1) for (const v of [-8, -2.7, 2.7, 8]) frameBox(m, f, u - 0.6, u + 0.6, v - 0.25, v + 0.25, EAVE - 0.95, EAVE - 0.78, C.lamp);
    }
}

/** A sign's picture: words on a coloured ground, in the game's heading font. */
function signTexture(lines: string[], w: number, h: number, bg: string, fg: string): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => {
        g.font = `600 ${Math.round((h / lines.length) * 0.62)}px Fredoka, Nunito, sans-serif`;
        g.fillText(t, w / 2, (h / lines.length) * (i + 0.5));
    });
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen, f = LocalFrame.of(g);
    const out = new MeshBuilder(), inn = new MeshBuilder(), pane = new MeshBuilder();
    outside(out, f);
    ramp(out, f, DOOR_DROP, C.ramp);
    inside(inn, f);
    for (const run of boardRuns()) glass(pane, f, run);

    const body = new Mesh(out.geometry(), createBuildingMaterial());
    body.castShadow = body.receiveShadow = true;
    const innMat = new MeshBasicMaterial({ vertexColors: true });
    const glassMat = new MeshBasicMaterial({ color: '#dff0f7', transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false });
    const interior = new Group();
    interior.add(new Mesh(inn.geometry(), innMat), new Mesh(pane.geometry(), glassMat));

    // the name over the canopy, and inside the clock on the west end wall and a banner over the stands
    const signs: { tex: CanvasTexture; mat: MeshBasicMaterial; geo: PlaneGeometry }[] = [];
    const sign = (parent: Group, lines: string[], w: number, h: number, px: number, bg: string, fg: string, at: V3, yaw: number) => {
        const tex = signTexture(lines, px, Math.round((px * h) / w), bg, fg);
        const mat = new MeshBasicMaterial({ map: tex }), geo = new PlaneGeometry(w, h);
        const s = new Mesh(geo, mat);
        s.position.set(...at); s.rotation.y = yaw;
        parent.add(s);
        signs.push({ tex, mat, geo });
    };
    const root = new Group();
    root.add(body, interior);
    // a plane faces +z; turn it so it faces the way the frame's -v (outside, at the door) points
    const yawTo = (nu: number, nv: number) => { const [x, , z] = f.N(nu, nv, 0); return Math.atan2(x, z); };
    sign(root, ['DIÖ ISHALL'], 7.2, 1.1, 1024, '#2E3A5C', '#F6EFE4', f.P(DOOR.u, -HV - 0.06, 4.0), yawTo(0, -1));
    sign(interior, ['HEMMA  0 – 0  BORTA', '20:00'], 6, 2.2, 768, '#1d2333', '#F2C14E', f.P(-HU + WALL + 0.05, 0, 5.0), yawTo(1, 0));
    sign(interior, ['Välkommen till Diö ishall'], 14, 1.2, 1400, '#C9503A', '#F6EFE4', f.P(0, HV - WALL - 0.05, 4.4), yawTo(0, -1));

    // only near: the inside is a lot of small things nobody sees from afar
    const c = f.P(0, 0, 0), [ux, , uz] = f.N(1, 0, 0), [vx, , vz] = f.N(0, 1, 0);
    let wait = 0;
    useFrame((_, dt) => {
        if ((wait -= dt) > 0) return;
        wait = 0.5;
        const dx = me.position.x - c[0], dz = me.position.z - c[2];
        const ou = Math.max(0, Math.abs(dx * ux + dz * uz) - HU), ov = Math.max(0, Math.abs(dx * vx + dz * vz) - HV);
        interior.visible = Math.hypot(ou, ov) < INSIDE_NEAR;
    });
    ctx.onUnmounted(() => {
        body.geometry.dispose(); (body.material as { dispose(): void }).dispose();
        for (const ch of interior.children) if (ch instanceof Mesh) ch.geometry.dispose();
        innMat.dispose(); glassMat.dispose();
        for (const s of signs) { s.tex.dispose(); s.mat.dispose(); s.geo.dispose(); }
    });
    return () => <primitive object={root} />;
});

/** What the hall collides as: the walls (open at the door), the floor, the ramp, the boards (open at
 *  the gates) with the glass, the benches' walls, the stands' steps, the roof. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const f = LocalFrame.of(g), m = new MeshBuilder(), k0 = new Color();
    const t = WALL, d0 = DOOR.u - DOOR.w / 2, d1 = DOOR.u + DOOR.w / 2;
    // walls
    frameBox(m, f, -HU, d0, -HV, -HV + t, FOOT, EAVE, k0);
    frameBox(m, f, d1, HU, -HV, -HV + t, FOOT, EAVE, k0);
    frameBox(m, f, d0, d1, -HV, -HV + t, DOOR.h, EAVE, k0);
    frameBox(m, f, d0, d1, -HV, -HV + t, FOOT, 0, k0);
    frameBox(m, f, -HU, HU, HV - t, HV, FOOT, EAVE, k0);
    frameBox(m, f, -HU, -HU + t, -HV, HV, FOOT, RIDGE, k0);
    frameBox(m, f, HU - t, HU, -HV, HV, FOOT, RIDGE, k0);
    // the floor, and the ramp out of the door (to about the ground there)
    frameBox(m, f, -HU, HU, -HV, HV, -0.4, 0, k0);
    ramp(m, f, DOOR_DROP, k0);
    // the boards, glass high, open at the gates
    for (const run of boardRuns()) {
        for (let i = 0; i + 1 < run.length; i++) {
            const a = f.P(run[i]![0], run[i]![1], 0), b = f.P(run[i + 1]![0], run[i + 1]![1], 0);
            if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 1e-3) continue;
            const bench = run[i]![1] < -B + 0.01 && run[i + 1]![1] < -B + 0.01 && Math.max(run[i]![0], run[i + 1]![0]) > -10.5 && Math.min(run[i]![0], run[i + 1]![0]) < 10.5;
            m.quad(a, b, [b[0], b[1] + (bench ? BOARDS_H : BOARDS_H + GLASS_H), b[2]], [a[0], a[1] + (bench ? BOARDS_H : BOARDS_H + GLASS_H), a[2]], k0, [0, 1, 0]);
        }
    }
    for (const b of BENCHES) frameBox(m, f, b.u0, b.u1, -B - 1.8, -B - 1.7, 0, 1.0, k0);
    // the stands
    for (let r = 0; r < STANDS.rows; r++) frameBox(m, f, STANDS.u0, STANDS.u1, STANDS.v0 + r * STANDS.depth, HV - t, 0, (r + 1) * STANDS.rise, k0);
    // the roof
    const p = f.P;
    for (const s of [-1, 1]) m.quad(p(-HU, 0, RIDGE), p(HU, 0, RIDGE), p(HU, s * HV, EAVE), p(-HU, s * HV, EAVE), k0, f.N(0, 0, 1));
    return m.trimesh();
}
