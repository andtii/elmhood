// Diö ishall (OSM w368690259), Per-Inge Ohlssons isgata 4: the village's ice rink, built 1979, room
// for some 800. Outside as Street View shows it (refs.md): a long low box of horizontal ribbed sheet
// metal in three bands over the ground, black at the foot, light grey, dark green under the eaves, no
// windows, and a nearly flat dark green roof; black double doors in the low band of the north-west
// side, and at the south-west gable a tall black boarded annex, a small grey-green box and a low white
// rendered annex with dark windows and the grey entrance door. The ground falls five metres across it,
// so the floor lies level with the highest ground (the generated base) and the walls, and their bands,
// stand tall on the low
// side. The players' way in is a door in the south-east side (not seen in Street View; the sliding
// leaves are the hall layer's: ../../halls.ts). Inside: the glass above the boards of a 56 × 26 m rink
// (the ice, its lines, the boards and the goals are the hockey court's, ../../games.json, so a match is
// played on them), the players' benches by the door with gates onto the ice, five rows of stands along
// the far side, steel trusses with rows of lamps under a white ceiling, and the clock on the end wall.
// The inside is drawn unlit (the lamps light it evenly, day and night) and only near.
// Exports its collider: the walls, the floor, the boards (open at the gates), the stands, the roof and
// the annexes.
// Measures in hall.ts; see refs.md.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import {
    CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
} from 'three';
import {
    beamBetween, createBuildingMaterial, FacadeStyle, frameBox, gableRoof, LocalFrame, MeshBuilder, Wall, type FacadeVertex, type GenBuilding, type V3,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { me } from '../../../../../apps/client/src/state.ts';
import {
    ANNEX_BLACK, ANNEX_WHITE, BENCHES, BOARDS_H, BOX, DOOR, DOOR_DROP, EAVE, FOOT, GATE_W, GLASS_H, HU, HV, RIDGE, RINK, rinkOutline, STANDS, WALL,
} from './hall.ts';

const C = {
    // outside: the cladding's bands, the roof, the low houses at the gable (Street View; see refs.md)
    black: new Color('#2a2c2d'), grey: new Color('#d4d7d5'), green: new Color('#3b5f48'), flash: new Color('#3a3d3e'),
    roof: new Color('#3a5644'), under: new Color('#3d4440'), door: new Color('#3b4048'), doorDark: new Color('#1e2021'),
    badge: new Color('#f2f0ea'), badgeIn: new Color('#2b4f8a'), boardBlack: new Color('#232526'),
    render: new Color('#eceae4'), roofLow: new Color('#3e4144'), winFrame: new Color('#2c2f31'),
    doorGrey: new Color('#8d9194'), box: new Color('#7f8c82'), ramp: new Color('#8f8e89'),
    // inside (unlit: these are the colours as the lamps show them)
    floor: new Color('#9a9da1'), ice: new Color('#eef5fa'), boardOut: new Color('#e4e3dd'),
    panel: new Color('#b49a7c'), wallIn: new Color('#dfe3e5'), ceiling: new Color('#e8ebed'), truss: new Color('#6e747b'),
    lamp: new Color('#fffdf2'), rubber: new Color('#3a4049'), bench: new Color('#b98a55'),
    step: new Color('#a8aaad'), seatA: new Color('#F2C14E'), seatB: new Color('#2E3A5C'), rail: new Color('#5d636b'),
};

/** The inside is drawn within this far of the hall's walls (m): it is only seen through the door. */
const INSIDE_NEAR = 40;

const A = RINK.len / 2, B = RINK.wid / 2;

// --- the outside ---------------------------------------------------------------------------------

/** The cladding's three bands of ribbed sheet metal, laid horizontally: black at the foot, light grey,
 *  dark green under the eaves (Street View, from Store Backegatan and Isgatan). They follow the ground:
 *  the black reaches a third of the way from it to the eaves, the grey three quarters. */
const BANDS: [number, number, Color][] = [[0, 0.34, C.black], [0.34, 0.76, C.grey], [0.76, 1, C.green]];

/** A side of the hall: the bands over the ground from `g0` (at a = 0) to `g1` (at the far end), in
 *  strips with the ribs as the panels' joints (0.2 m apart), the door's hole left out, and on a gable
 *  the green triangle up to `top(a)`. */
function clad(w: Wall, g0: number, g1: number, top?: (a: number) => number, hole?: [number, number, number]) {
    const L = w.len, g = (a: number) => g0 + ((g1 - g0) * a) / L;
    const at = (a: number, f: number) => f <= 0 ? Math.max(FOOT, g(a) - 0.8) : g(a) + f * (EAVE - g(a));
    const fv = (a: number, y: number): FacadeVertex => [a, y + 10, 6, 0.2, FacadeStyle.Panels, 3, EAVE + 10, 0.5];
    const cuts = [0, L, ...(hole ? [hole[0], hole[1]] : [])];
    for (let x = 4; x < L; x += 4) cuts.push(x);
    cuts.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
        const p = cuts[i]!, q = cuts[i + 1]!;
        if (q - p < 1e-4) continue;
        const inHole = hole && p >= hole[0] - 1e-4 && q <= hole[1] + 1e-4;
        for (const [f0, f1, col] of BANDS) {
            let p0 = at(p, f0), q0 = at(q, f0);
            const p1 = at(p, f1), q1 = at(q, f1);
            if (inHole) { if (Math.min(p1, q1) <= hole![2]) continue; p0 = q0 = Math.max(hole![2], Math.min(p0, q0)); }
            w.m.quad(w.at(p, p0), w.at(q, q0), w.at(q, q1), w.at(p, p1), col, w.n, fv(p, p0), fv(q, q0), fv(q, q1), fv(p, p1));
        }
        // the flashings where the bands meet
        for (const f of [0.34, 0.76]) w.m.quad(w.at(p, at(p, f) - 0.04, 0.04), w.at(q, at(q, f) - 0.04, 0.04), w.at(q, at(q, f) + 0.04, 0.04), w.at(p, at(p, f) + 0.04, 0.04), C.flash, w.n);
    }
    if (top) {
        const n = Math.max(1, Math.ceil(L / 4));
        for (let i = 0; i < n; i++) {
            const p = (L * i) / n, q = (L * (i + 1)) / n;
            w.m.quad(w.at(p, EAVE), w.at(q, EAVE), w.at(q, top(q)), w.at(p, top(p)), C.green, w.n, fv(p, EAVE), fv(q, EAVE), fv(q, top(q)), fv(p, top(p)));
        }
    }
    if (hole) {
        // the door's frame
        w.block(hole[0] - 0.12, hole[0], 0, hole[2] + 0.12, 0, 0.06, C.door);
        w.block(hole[1], hole[1] + 0.12, 0, hole[2] + 0.12, 0, 0.06, C.door);
        w.block(hole[0], hole[1], hole[2], hole[2] + 0.12, 0, 0.06, C.door);
    }
}

/** A box with flat walls in `col` and a flat roof, from `y0` to `y1` above the floor (its back, at
 *  u0 against the hall's gable, left out). */
function annexBox(m: MeshBuilder, f: LocalFrame, b: { u0: number; u1: number; v0: number; v1: number }, y0: number, y1: number, col: Color, roof: Color) {
    const walls = [
        Wall.between(m, f, b.u0, b.v0, b.u1, b.v0, 0, -1),
        Wall.between(m, f, b.u1, b.v0, b.u1, b.v1, 1, 0),
        Wall.between(m, f, b.u1, b.v1, b.u0, b.v1, 0, 1),
    ];
    m.quad(f.P(b.u0, b.v0, y1), f.P(b.u1, b.v0, y1), f.P(b.u1, b.v1, y1), f.P(b.u0, b.v1, y1), roof, f.N(0, 0, 1));
    frameBox(m, f, b.u0, b.u1 + 0.15, b.v0 - 0.15, b.v1 + 0.15, y1 - 0.25, y1 + 0.05, roof);
    return { walls, y0, y1, col };
}

function outside(m: MeshBuilder, f: LocalFrame, gnd: (u: number, v: number) => number) {
    const k = (RIDGE - EAVE) / HV;
    const gableTop = (v: number) => EAVE + (HV - Math.abs(v)) * k;
    // long sides: -v (the door, the high ground; not seen, it faces the flats on Svanströmsgatan) and +v
    // the ground at the four corners, a little outside them
    const gc = (su: number, sv: number) => gnd(su * (HU + 0.5), sv * (HV + 0.5));
    const south = Wall.between(m, f, -HU, -HV, HU, -HV, 0, -1);
    clad(south, gc(-1, -1), gc(1, -1), undefined, [DOOR.u - DOOR.w / 2 + HU, DOOR.u + DOOR.w / 2 + HU, DOOR.h]);
    const north = Wall.between(m, f, HU, HV, -HU, HV, 0, 1);
    clad(north, gc(1, 1), gc(-1, 1));
    // black double doors in the low band on the +v side (seen from Store Backegatan; where along it is guessed)
    for (const a of [HU - 12, HU - 40]) {
        north.block(a - 1.25, a + 1.25, gnd(HU - a, HV), gnd(HU - a, HV) + 2.4, 0, 0.05, C.doorDark);
        north.block(a - 0.02, a + 0.02, gnd(HU - a, HV), gnd(HU - a, HV) + 2.3, 0, 0.07, C.black);
    }
    // gables
    const east = Wall.between(m, f, HU, -HV, HU, HV, 1, 0);
    clad(east, gc(1, -1), gc(1, 1), (a) => gableTop(-HV + a));
    const west = Wall.between(m, f, -HU, HV, -HU, -HV, -1, 0);
    clad(west, gc(-1, 1), gc(-1, -1), (a) => gableTop(HV - a));
    // the club's badge high on the grey band of the south-west gable, between the low houses
    east.block(HV + 6.4, HV + 8.4, 1.7, 3.7, 0, 0.06, C.badge);
    east.block(HV + 6.6, HV + 8.2, 1.9, 3.5, 0, 0.08, C.badgeIn);
    // dark corner flashings and the green eave
    for (const [u, v] of [[-HU, -HV], [HU, -HV], [HU, HV], [-HU, HV]] as const) {
        frameBox(m, f, u - 0.08 * Math.sign(u), u + 0.08 * Math.sign(u), v - 0.08 * Math.sign(v), v + 0.08 * Math.sign(v), FOOT, EAVE, C.flash);
    }
    gableRoof(m, f, { u0: -HU, u1: HU, W: HV, eave: EAVE, ridge: RIDGE, over: 0.3, gableOver: [0.2, 0.2], thick: 0.3, colour: C.roof, under: C.under, fascia: C.green, steps: 0.4 });
    // the low houses at the south-west gable
    const B = ANNEX_BLACK, W = ANNEX_WHITE, X = BOX;
    const gb = Math.min(gnd(B.u1, B.v0), gnd(B.u1, B.v1)), gw = Math.min(gnd(W.u1, W.v0), gnd(W.u1, W.v1));
    const black = annexBox(m, f, B, gb - 0.4, gnd(B.u1, (B.v0 + B.v1) / 2) + B.h, C.boardBlack, C.black);
    for (const w of black.walls) { w.boards(0, w.len, black.y0, black.y1, C.boardBlack); w.done(); }
    const white = annexBox(m, f, W, gw - 0.4, gnd(W.u1, (W.v0 + W.v1) / 2) + W.h, C.render, C.roofLow);
    const [ws, we, wn] = white.walls;
    const base = gnd(W.u1, (W.v0 + W.v1) / 2);
    const win = { casing: C.winFrame, sash: C.winFrame, casingW: 0.06, crown: false, transom: null, sashes: 1 } as const;
    for (const a of [3, 7, 16.5, 20]) we!.window(a, base + 0.9, 1.6, 1.3, win);
    we!.holes.push([10.6, 11.8, base, base + 2.1]);
    we!.rect(10.6, 11.8, base, base + 2.1, -0.06, C.doorGrey);
    we!.block(10.45, 11.95, base + 2.1, base + 2.22, 0, 0.05, C.winFrame);
    ws!.window(4.6, base + 0.9, 1.6, 1.3, win);
    for (const w of white.walls) { w.plain(0, w.len, white.y0, white.y1, C.render); w.done(); }
    const gx = Math.min(gnd(X.u1, X.v0), gnd(X.u1, X.v1));
    const box = annexBox(m, f, X, gx - 0.2, gnd(X.u1, (X.v0 + X.v1) / 2) + X.h, C.box, C.box);
    for (const w of box.walls) { w.plain(0, w.len, box.y0, box.y1, C.box); w.done(); }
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

/** Glass above the boards: all round but along the benches. */
function glass(m: MeshBuilder, f: LocalFrame, run: [number, number][]) {
    for (let i = 0; i + 1 < run.length; i++) {
        const [u0, v0] = run[i]!, [u1, v1] = run[i + 1]!;
        if (v0 < -B + 0.01 && v1 < -B + 0.01 && Math.max(u0, u1) > -10.5 && Math.min(u0, u1) < 10.5) continue;
        const p = f.P;
        m.quad(p(u0, v0, BOARDS_H), p(u1, v1, BOARDS_H), p(u1, v1, BOARDS_H + GLASS_H), p(u0, v0, BOARDS_H + GLASS_H), C.ice, f.N(0, 0, 1));
    }
}

function inside(m: MeshBuilder, f: LocalFrame) {
    const iu = HU - WALL, iv = HV - WALL, g0 = f.base;
    flat(m, f, -iu, iu, -iv, iv, 0.01, C.floor);
    // the ice, its lines, the boards and the goals are the hockey court's (games.json, apps/client/src/court):
    // drawn on this floor where the old ones lay, so a match is played on what one sees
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
    // the ceiling hangs a little under the roof's own underside (0.3 m), or the two flicker
    const CEILING = 0.38, top = (v: number) => EAVE + (HV - Math.abs(v)) * k - CEILING;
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
    panels(Wall.between(m, f, HU - WALL, -iv, -HU + WALL, -iv, 0, 1), () => EAVE - CEILING, [HU - WALL - (DOOR.u + DOOR.w / 2), HU - WALL - (DOOR.u - DOOR.w / 2)]);
    panels(Wall.between(m, f, -HU + WALL, iv, HU - WALL, iv, 0, -1), () => EAVE - CEILING);
    panels(Wall.between(m, f, iu, iv, iu, -iv, -1, 0), (a) => top(iv - a));
    panels(Wall.between(m, f, -iu, -iv, -iu, iv, 1, 0), (a) => top(-iv + a));
    // the ceiling under the roof, the trusses and the lamps
    for (const s of [-1, 1]) {
        const p = f.P;
        m.quad(p(-iu, 0, RIDGE - CEILING), p(iu, 0, RIDGE - CEILING), p(iu, s * iv, top(iv)), p(-iu, s * iv, top(iv)), C.ceiling, f.N(0, -s * k, -1));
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
    const hAt = ctx.props.heightAt;
    const gnd = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return hAt(x, z) - f.base; };
    outside(out, f, gnd);
    ramp(out, f, DOOR_DROP, C.ramp);
    inside(inn, f);
    for (const run of boardRuns()) glass(pane, f, run);

    const body = new Mesh(out.geometry(), createBuildingMaterial());
    body.castShadow = body.receiveShadow = true;
    const innMat = new MeshBasicMaterial({ vertexColors: true });
    const glassMat = new MeshBasicMaterial({ color: '#dff0f7', transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false });
    const interior = new Group();
    interior.add(new Mesh(inn.geometry(), innMat), new Mesh(pane.geometry(), glassMat));

    // inside: the clock on the west end wall and a banner over the stands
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
 *  the gates) with the glass, the benches' walls, the stands' steps, the roof, the low houses at the gable. */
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
    // the low houses at the south-west gable
    for (const b of [ANNEX_BLACK, ANNEX_WHITE, BOX]) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, b.gnd - 0.5, b.gnd + b.h, k0);
    return m.trimesh();
}
