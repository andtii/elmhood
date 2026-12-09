// Köpmangatan 19 (OSM w1421578305), the north side of Köpmangatan from Eriksgatan: an old two-storey
// house in red render with white trim, MUFF café at the Eriksgatan end.
//   - A cut-off corner onto Eriksgatan with the entrance up a few steps.
//   - A black sheet-metal roof, hipped towards Eriksgatan, with two wall dormers on the street side,
//     the eastern one with a white pediment.
//   - Shop windows with dark awnings at the west end. Further east, ordinary windows and a second
//     door in a stone surround, up to the party wall with the cream building next door (w555555379,
//     which ends in Thai Palace on the Hantverksgatan corner).
//   - A garden café behind, and a plain stair block on the north side.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, createBuildingMaterial, frameBox, gableRoof, type GableRoofOptions, type WindowOptions, type V3 } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs, badge } from '../../signs.ts';

const C = {
    red: new Color('#a8463c'),
    white: new Color('#ecebe5'),
    sash: new Color('#e4e3dd'),
    roof: new Color('#2f3236'),
    soffit: new Color('#e6e4de'),
    plinth: new Color('#8e8c86'),
    step: new Color('#9c9a94'),
    awning: new Color('#26282b'),
    awningGrey: new Color('#55595d'),
    rail: new Color('#3f6b4c'),
    canopyGreen: new Color('#5d7a5c'),
    beige: new Color('#ddd3bf'),
    panel: new Color('#4b4e53'),
    metal: new Color('#9ea3a8'),
    frame: new Color('#5a5e63'),
    signRed: new Color('#a3282e'),
    door: new Color('#e9e8e2'),
    stair: new Color('#d9d3c6'),
};

// footprint in the frame: u runs east along Köpmangatan, v south (v = VS is the street wall)
const VS = 5.62, VN = -3.33;               // street wall, garden wall
const UW = -14.08, UE = 14.0;              // Eriksgatan wall, the party wall with the cream building
const CH = 1.2;                            // the cut-off corner at Eriksgatan
const UB0 = -2.62, UB1 = 4.5, VB = -5.6;   // the stair block on the north side

// red house, heights above its own ground-floor zero (z0, set from the terrain below)
const PLINTH = 0.7, FLOOR2 = 3.75, EAVE = 6.7, PITCH = 0.78, T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const low = (g.ground ?? g.base) - g.base - 0.3;
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    // the street falls towards Eriksgatan: each building keeps its floors level from its own end
    const z0 = ground(UW + CH / 2 - 0.8, VS - CH / 2 + 0.8) + 0.05;   // at the corner door

    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
    const win: WindowOptions = { casing: C.white, sash: C.sash, casingW: 0.11, transom: 0.7, sashes: 2, crown: true };
    const winT: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.06, transom: null, sashes: 1, crown: false, recess: 0.12 };
    const walls: Wall[] = [];
    const signs = new Signs();
    /** a flat sign centred at a on wall w, bottom at y */
    const flat = (w: Wall, a: number, y0: number, wd: number, h: number, style: Parameters<Signs['add']>[2], out = 0.03) =>
        signs.add([w.at(a - wd / 2, y0, out), w.at(a + wd / 2, y0, out)], h, style);
    /** a fabric awning hood over a window: sloping top, a front valance and side cheeks */
    const awning = (w: Wall, a0: number, a1: number, yTop: number, depth: number, drop: number, col: Color) => {
        const A = w.at(a0, yTop, 0.02), B = w.at(a1, yTop, 0.02), Cc = w.at(a1, yTop - drop, depth), D = w.at(a0, yTop - drop, depth);
        const up = f.N(0, 0, 1), n = w.n, k = drop / depth;
        const slope: [number, number, number] = [n[0] * k + up[0], k * 0 + up[1], n[2] * k + up[2]];
        body.quad(A, B, Cc, D, col, slope);
        body.quad(D, Cc, w.at(a1, yTop - drop - 0.28, depth), w.at(a0, yTop - drop - 0.28, depth), col, n);
        for (const [a, s] of [[a0, -1], [a1, 1]] as const) {
            const side = f.N(w.tu * s, w.tv * s, 0);
            const P = w.at(a, yTop, 0.02), Q = w.at(a, yTop - drop, depth), Rr = w.at(a, yTop - drop - 0.28, depth), S = w.at(a, yTop - drop - 0.28, 0.02);
            if (s < 0) { body.tri(P, Rr, Q, col, side); body.tri(P, S, Rr, col, side); } else { body.tri(P, Q, Rr, col, side); body.tri(P, Rr, S, col, side); }
        }
    };
    const shopWin: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.17, transom: null, sashes: 1, crown: false, recess: 0.12 };

    // =============================== red house ===============================
    const y = (h: number) => z0 + h;
    const W = (VS - VN) / 2, VC = (VS + VN) / 2;
    const eave = y(EAVE), ridge = eave + W * PITCH;

    const south = wall(UW + CH, VS, 0, 1, UE - (UW + CH));
    const corner = Wall.between(body, f, UW, VS - CH, UW + CH, VS, -Math.SQRT1_2, Math.SQRT1_2);
    const west = wall(UW, VN, -1, 0, VS - CH - VN);
    const north = wall(UB0, VN, 0, -1, UB0 - UW);
    const northE = wall(UE, VN, 0, -1, UE - UB1);
    const gableE = wall(UE, VS, 1, 0, VS - VN);
    walls.push(south, corner, west, north, northE, gableE);
    const top = eave - T;
    for (const w of [south, corner, west, north, northE]) w.plain(0, w.len, y(PLINTH), top, C.red);
    // the party wall: plain red render, mostly hidden by the cream building next door
    gableE.plain(0, gableE.len, low, top, C.red);
    body.tri(gableE.at(0, top), gableE.at(gableE.len, top), gableE.at(W, ridge - T), C.red, gableE.n);

    // windows: south (street), from the corner eastwards; a = u - (UW + CH)
    const sa = (u: number) => u - (UW + CH);
    for (const u of [-11.0, -8.6, -6.5, -4.4, -2.2, 1.2, 3.7, 6.2, 8.7, 11.2, 13.0]) south.window(sa(u), y(FLOOR2 + 0.8), 1.0, 1.45, win);
    // the east half: a second door in a grey stone surround, then ordinary windows
    south.door(sa(1.2), y(PLINTH), 1.05, 2.25, { colour: C.awningGrey, casing: C.white, glazed: 0, sash: C.white, fanlight: 0.3 });
    south.block(sa(1.2) - 0.85, sa(1.2) - 0.6, y(PLINTH), y(PLINTH + 2.75), 0, 0.1, C.plinth);
    south.block(sa(1.2) + 0.6, sa(1.2) + 0.85, y(PLINTH), y(PLINTH + 2.75), 0, 0.1, C.plinth);
    south.block(sa(1.2) - 0.85, sa(1.2) + 0.85, y(PLINTH + 2.6), y(PLINTH + 2.85), 0, 0.12, C.plinth);
    for (const u of [3.7, 6.2, 8.7, 11.2]) south.window(sa(u), y(PLINTH + 0.8), 1.0, 1.45, win);
    // two big shop windows in broad white frames under black awnings, a painted wall between them
    south.window(sa(-10.0), y(PLINTH + 0.3), 2.6, 2.1, shopWin);
    south.window(sa(-4.2), y(PLINTH + 0.3), 2.4, 2.1, shopWin);
    south.door(sa(-1.4), y(PLINTH), 1.0, 2.2, { colour: C.door, casing: C.white, glazed: 0.6, sash: C.white, fanlight: 0.35 });
    for (const [u, w] of [[-10.0, 2.9], [-4.2, 2.7]] as const) awning(south, sa(u) - w / 2, sa(u) + w / 2, y(PLINTH + 2.75), 0.8, 0.55, C.awning);
    awning(south, sa(-1.4) - 0.75, sa(-1.4) + 0.75, y(PLINTH + 2.75), 0.6, 0.4, C.awning);
    flat(south, sa(-7.1), y(PLINTH + 0.25), 2.2, 2.0, {
        fg: 'rgba(241,217,227,0.75)', font: 'Impact, "Arial Black", sans-serif', weight: '400',
        lines: [{ text: 'THE FUTURE', size: 1 }, { text: 'IS VEGAN', size: 1 }, { text: ' ', size: 2.2 }],
        draw: (c, w, h) => {   // the painted rainbow under the words
            const cols = ['#e6a0b8', '#f0c99a', '#efe3a0', '#a9d3b0', '#9fc0e3'];
            c.lineWidth = h * 0.045;
            c.globalAlpha = 0.7; cols.forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.arc(w / 2, h * 1.02, h * (0.5 - i * 0.055), Math.PI, 0); c.stroke(); });
        },
    }, 0.01);
    // west (Eriksgatan) and the corner with the entrance
    for (const a of [2.0, 4.9]) west.window(a, y(FLOOR2 + 0.8), 0.95, 1.45, win);
    west.window(1.9, y(PLINTH + 0.8), 0.95, 1.45, win);
    west.window(5.2, y(PLINTH + 0.3), 2.3, 2.1, shopWin);                        // MUFF's window
    awning(west, 5.2 - 1.35, 5.2 + 1.35, y(PLINTH + 2.75), 0.8, 0.55, C.awningGrey);
    flat(west, 5.2, y(PLINTH + 0.95), 1.55, 1.1, badge('Muff', 'ALLT MELLAN FRUKOST OCH FIKA'), 0.02);
    flat(west, 7.05, y(PLINTH + 2.5), 0.85, 0.17, { bg: '#1d3f8f', fg: '#ffffff', weight: '600', lines: [{ text: 'Köpmangatan' }] }, 0.04);
    // the corner entrance: a double door in a white surround, a cornice and a green dome awning
    {
        const ca = corner.len / 2;
        corner.door(ca, y(PLINTH), 1.25, 2.2, { colour: C.door, casing: C.white, glazed: 0.6, sash: C.white, fanlight: 0.4 });
        corner.block(ca - 0.78, ca + 0.78, y(PLINTH + 2.62), y(PLINTH + 2.78), 0, 0.14, C.white);
        corner.block(ca - 0.62, ca + 0.62, y(PLINTH + 2.82), y(PLINTH + 3.12), 0, 0.42, C.white);
        const yb = y(PLINTH + 3.12), R0 = 0.48, N0 = 6;
        for (let i = 0; i < N0; i++) {
            const t0 = (i / N0) * Math.PI / 2, t1 = ((i + 1) / N0) * Math.PI / 2;
            const o0 = 0.02 + R0 * Math.sin(t0) * 0.95, o1 = 0.02 + R0 * Math.sin(t1) * 0.95;
            const h0 = yb + R0 * Math.cos(t0) * 0.75, h1 = yb + R0 * Math.cos(t1) * 0.75;
            const nn = f.N(corner.nu * Math.sin((t0 + t1) / 2), corner.nv * Math.sin((t0 + t1) / 2), Math.cos((t0 + t1) / 2));
            body.quad(corner.at(ca - 0.62, h0, o0), corner.at(ca + 0.62, h0, o0), corner.at(ca + 0.62, h1, o1), corner.at(ca - 0.62, h1, o1), C.canopyGreen, nn);
        }
        // green handrails beside the steps
        for (const s of [-1, 1]) {
            const a = ca + s * 0.85;
            corner.block(a - 0.025, a + 0.025, y(PLINTH) - 0.6, y(PLINTH) + 0.9, 1.1, 1.15, C.rail);
            corner.block(a - 0.025, a + 0.025, y(PLINTH) + 0.85, y(PLINTH) + 0.9, 0.05, 1.15, C.rail);
        }
    }
    corner.window(corner.len / 2, y(FLOOR2 + 0.8), 0.8, 1.45, win);
    for (const a of [0, corner.len - 0.18]) corner.block(a, a + 0.18, y(PLINTH), top, 0, 0.06, C.white);         // pilasters
    // north (garden side)
    for (const u of [-12.4, -9.6, -6.8, -4.0]) north.window(UB0 - u, y(FLOOR2 + 0.8), 0.95, 1.45, win);
    for (const u of [-12.4, -9.6, -6.8]) north.window(UB0 - u, y(PLINTH + 0.8), 0.95, 1.45, win);
    north.door(UB0 - -4.0, y(PLINTH), 0.95, 2.1, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white });
    for (const a of [2.2, 5.0, 7.8]) { northE.window(a, y(FLOOR2 + 0.8), 0.95, 1.45, win); northE.window(a, y(PLINTH + 0.8), 0.95, 1.45, win); }

    // trim: plinth, corner boards, cornice under the eave, a belt between the floors
    for (const w of [south, corner, west, north, northE]) {
        w.block(0, w.len, y(PLINTH) - 0.08, y(PLINTH), 0, 0.05, C.plinth);
        w.belt(0, w.len, y(FLOOR2) - 0.12, 0.12, C.white);
        w.block(0, w.len, top - 0.35, top, 0, 0.08, C.white);
        w.block(0, w.len, top - 0.12, top, 0.08, 0.16, C.white);
    }
    for (const w of [south, west, north, northE]) { w.block(0, 0.16, y(PLINTH), top, 0, 0.05, C.white); w.block(w.len - 0.16, w.len, y(PLINTH), top, 0, 0.05, C.white); }
    // plinth down to the ground, and the steps up to the corner door
    frameBox(body, f, UW - 0.05, UE, VN - 0.05, VS + 0.05, low, y(PLINTH) - 0.08, C.plinth);
    {
        const da = corner.len / 2, [gu, gv] = corner.uv(da, 1.2);
        const drop = y(PLINTH) - ground(gu, gv), n = Math.max(1, Math.round(drop / 0.17));
        for (let i = 0; i < n; i++) corner.block(da - 0.8, da + 0.8, low, y(PLINTH) - 0.02 - (i * drop) / n, 0, 0.3 * (i + 1), C.step);
    }

    // roof: hipped towards Eriksgatan, a plain gable against the block in the east
    hipRoof(body, f.sub(0, VC, 0), { u0: UW, u1: UE, W, eave, ridge, over: 0.45, eastOver: 0.05, thick: T, colour: C.roof, under: C.soffit });
    // two wall dormers on the street side, flush with the wall: render, white trim, small roofs
    const k = PITCH;
    const wallDormer = (u: number, hw: number, wallTop: number, pitch: number, pediment: boolean) => {
        const front = wall(u - hw, VS, 0, 1, 2 * hw);
        walls.push(front);
        front.plain(0, 2 * hw, top, wallTop, C.red);
        front.window(hw, top + 0.35, 1.0, 1.25, win);
        const dr = wallTop + T + hw * pitch;
        body.tri(front.at(0, wallTop), front.at(2 * hw, wallTop), front.at(hw, dr - T), pediment ? C.white : C.red, front.n);
        front.block(0, 2 * hw, wallTop - 0.25, wallTop, 0, 0.08, C.white);
        front.block(0, 0.14, top, wallTop, 0, 0.05, C.white);
        front.block(2 * hw - 0.14, 2 * hw, top, wallTop, 0, 0.05, C.white);
        // its roof runs back until it meets the main roof
        const back = (dr - eave) / k + 0.3;
        const r: GableRoofOptions = { u0: 0, u1: back, W: hw, eave: wallTop + T, ridge: dr, over: 0.25, gableOver: [0.3, 0], thick: T, colour: C.roof, under: C.soffit };
        gableRoof(body, f.sub(u, VS, -Math.PI / 2), r);
        // cheeks: from the wall top down to the main roof
        for (const s of [-1, 1]) {
            const cu = u + s * hw, d = (wallTop - eave) / k;
            body.tri(f.P(cu, VS, top), f.P(cu, VS, wallTop), f.P(cu, VS - d, wallTop), C.red, f.N(s, 0, 0));
        }
    };
    wallDormer(-6.5, 1.75, eave + 1.75, 0.3, false);
    wallDormer(-2.1, 1.45, eave + 1.6, 0.55, true);
    // chimneys
    frameBox(body, f, -9.4, -8.7, VC - 0.35, VC + 0.35, ridge - 1, ridge + 0.9, new Color('#3a3a3a'));
    frameBox(body, f, -3.8, -3.1, VC - 0.35, VC + 0.35, ridge - 1, ridge + 0.75, new Color('#3a3a3a'));
    frameBox(body, f, 7.6, 8.3, VC - 0.35, VC + 0.35, ridge - 1, ridge + 0.75, new Color('#3a3a3a'));
    // gutters
    for (const s of [-1, 1]) frameBox(body, f, UW - 0.4, UE, VC + s * (W + 0.5) - 0.07, VC + s * (W + 0.5) + 0.07, eave - 0.45 * k - T - 0.12, eave - 0.45 * k - T + 0.02, C.roof);
    for (const [w, a] of [[south, 0.25], [south, sa(-5.3)], [south, sa(13.75)], [north, 0.3], [north, north.len - 0.3], [northE, 0.3]] as const) w.block(a - 0.05, a + 0.05, low + 0.3, top, 0.14, 0.24, C.roof);

    // north stair block: red render, flat roof below the main eave
    {
        const n = wall(UB1, VB, 0, -1, UB1 - UB0), e = wall(UB1, VN, 1, 0, VN - VB), wv = wall(UB0, VB, -1, 0, VN - VB);
        walls.push(n, e, wv);
        const st = y(EAVE - 0.6);
        for (const w of [n, e, wv]) { w.plain(0, w.len, y(PLINTH), st, C.red); w.plain(0, w.len, low, y(PLINTH), C.plinth); w.block(0, w.len, st - 0.04, st + 0.08, 0, 0.1, C.white); }
        n.window(n.len / 2, y(PLINTH + 1.3), 0.8, 1.5, win);
        n.window(n.len / 2, y(FLOOR2 + 0.9), 0.8, 1.4, win);
        frameBox(body, f, UB0, UB1, VB, VN, st - 0.1, st, C.roof);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Köpmangatan 19 (MUFF)';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

type HipRoof = { u0: number; u1: number; W: number; eave: number; ridge: number; over: number; eastOver: number; thick: number; colour: Color; under: Color };

/** A roof hipped at u0 (west) and gabled at u1 (east), ridge along u, frame centred across. */
function hipRoof(m: MeshBuilder, f: LocalFrame, o: HipRoof) {
    const k = (o.ridge - o.eave) / o.W, ve = o.W + o.over, ye = o.eave - o.over * k;
    const ua = o.u0 - o.over, ub = o.u1 + o.eastOver, ur = o.u0 + o.W;
    const p = f.P;
    for (const dy of [0, -o.thick]) {
        const col = dy === 0 ? o.colour : o.under, up = dy === 0 ? 1 : -1;
        const A = p(ua, -ve, ye + dy), B = p(ub, -ve, ye + dy), Cc = p(ub, ve, ye + dy), D = p(ua, ve, ye + dy);
        const R0 = p(ur, 0, o.ridge + dy), R1 = p(ub, 0, o.ridge + dy);
        const q = (a: V3, b: V3, c: V3, d: V3, n: V3) => (up > 0 ? m.quad(a, b, c, d, col, n) : m.quad(d, c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        q(A, B, R1, R0, f.N(0, -k, 1));
        q(Cc, D, R0, R1, f.N(0, k, 1));
        if (up > 0) m.tri(D, A, R0, col, f.N(-k, 0, 1)); else m.tri(R0, A, D, col, f.N(k, 0, -1));
    }
    // fascia round the eaves
    for (const [a, b, n] of [[p(ua, -ve, ye), p(ub, -ve, ye), f.N(0, -1, 0)], [p(ub, ve, ye), p(ua, ve, ye), f.N(0, 1, 0)], [p(ua, ve, ye), p(ua, -ve, ye), f.N(-1, 0, 0)]] as const) {
        m.quad(a, b, [b[0], b[1] - o.thick - 0.06, b[2]], [a[0], a[1] - o.thick - 0.06, a[2]], o.under, n);
    }
    // ridge and hip caps
    const cap = o.colour.clone().multiplyScalar(0.8);
    frameBox(m, f, ur, ub, -0.1, 0.1, o.ridge - 0.02, o.ridge + 0.06, cap);
}
