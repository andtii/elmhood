// Köpmangatan, north side between Eriksgatan and Hantverksgatan (OSM w1421578305, "Köpmangatan 19").
// OSM draws one footprint, but it is two buildings wall to wall:
//   - west half: an old two-storey house in red render with white trim (MUFF café). It has a
//     cut-off corner onto Eriksgatan with the entrance up a few steps, a black sheet-metal roof
//     hipped towards Eriksgatan, and two wall dormers on the street side, the eastern one with a
//     white pediment. Shop windows with dark awnings on the ground floor; a garden café behind.
//   - east half: a later two-storey commercial block (Thai Palace). Beige render upstairs, dark
//     grey panels and big shop windows on the ground floor, a grey metal canopy band between the
//     floors, a rounded corner onto Hantverksgatan and a flat roof behind a metal-capped edge.
//   - a plain two-storey stair block on the north side where the two meet.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, createBuildingMaterial, frameBox, gableRoof, type GableRoofOptions, type WindowOptions, type V3 } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    red: new Color('#a8463c'),
    white: new Color('#ecebe5'),
    sash: new Color('#e4e3dd'),
    roof: new Color('#2f3236'),
    soffit: new Color('#e6e4de'),
    plinth: new Color('#8e8c86'),
    step: new Color('#9c9a94'),
    awning: new Color('#3a3d40'),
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
const VS = 5.62, VN = -3.33, VNT = -3.7;   // street wall; north wall of the red house, of the block
const UW = -14.08, UJ = 0.4, UE = 14.0;    // Eriksgatan wall, the party wall, Hantverksgatan wall
const CH = 1.2;                            // the cut-off corner at Eriksgatan
const R = 3.4;                             // radius of the block's rounded corner
const UB0 = -2.62, UB1 = 4.5, VB = -5.6;   // the stair block on the north side

// red house, heights above its own ground-floor zero (z0, set from the terrain below)
const PLINTH = 0.7, FLOOR2 = 3.75, EAVE = 6.7, PITCH = 0.78, T = 0.16;
// commercial block, heights above its zero (zt)
const SHOP = 3.3, BAND = 3.55, TOP = 6.6, EDGE = 6.95;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const low = (g.ground ?? g.base) - g.base - 0.3;
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    // the street falls towards Eriksgatan: each building keeps its floors level from its own end
    const z0 = ground(UW + CH / 2 - 0.8, VS - CH / 2 + 0.8) + 0.05;   // at the corner door
    const zt = Math.max(ground(UE + 1, 0), ground(UJ + 2, VS + 1)) + 0.05;

    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => new Wall(body, f, ou, ov, nv, -nu, nu, nv, len);
    const win: WindowOptions = { casing: C.white, sash: C.sash, casingW: 0.11, transom: 0.7, sashes: 2, crown: true };
    const winT: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.06, transom: null, sashes: 1, crown: false, recess: 0.12 };
    const walls: Wall[] = [];

    // =============================== red house ===============================
    const y = (h: number) => z0 + h;
    const W = (VS - VN) / 2, VC = (VS + VN) / 2;
    const eave = y(EAVE), ridge = eave + W * PITCH;

    const south = wall(UW + CH, VS, 0, 1, UJ - (UW + CH));
    const corner = Wall.between(body, f, UW, VS - CH, UW + CH, VS, -Math.SQRT1_2, Math.SQRT1_2);
    const west = wall(UW, VN, -1, 0, VS - CH - VN);
    const north = wall(UB0, VN, 0, -1, UB0 - UW);
    const gableE = wall(UJ, VS, 1, 0, VS - VN);
    walls.push(south, corner, west, north, gableE);
    const top = eave - T;
    for (const w of [south, corner, west, north]) w.plain(0, w.len, y(PLINTH), top, C.red);
    // the party wall shows only above the block's roof: rendered red, up to the gable
    gableE.plain(0, gableE.len, zt + EDGE, top, C.red);
    body.tri(gableE.at(0, top), gableE.at(gableE.len, top), gableE.at(W, ridge - T), C.red, gableE.n);

    // windows: south (street), from the corner eastwards; a = u - (UW + CH)
    const sa = (u: number) => u - (UW + CH);
    for (const u of [-11.0, -8.6, -6.5, -4.4, -2.2]) south.window(sa(u), y(FLOOR2 + 0.8), 1.0, 1.45, win);
    south.window(sa(-10.0), y(PLINTH + 0.55), 2.4, 1.85, { ...win, sashes: 1, transom: null, crown: false });   // shop window
    south.window(sa(-7.2), y(PLINTH + 0.8), 0.95, 1.45, win);
    south.window(sa(-4.2), y(PLINTH + 0.5), 1.8, 1.9, { ...win, sashes: 1, transom: null, crown: false });     // shop window
    south.door(sa(-1.4), y(PLINTH), 1.0, 2.15, { colour: C.door, casing: C.white, glazed: 0.55, sash: C.white, fanlight: 0.35 });
    for (const [u, w] of [[-10.0, 2.9], [-4.2, 2.3]] as const) {                                                     // awnings
        south.block(sa(u) - w / 2, sa(u) + w / 2, y(PLINTH + 2.55), y(PLINTH + 2.7), 0, 0.75, C.awning);
    }
    // west (Eriksgatan) and the corner with the entrance
    for (const a of [2.0, 4.9]) { west.window(a, y(PLINTH + 0.8), 0.95, 1.45, win); west.window(a, y(FLOOR2 + 0.8), 0.95, 1.45, win); }
    corner.door(corner.len / 2, y(PLINTH), 0.95, 2.15, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white, fanlight: 0.3 });
    corner.window(corner.len / 2, y(FLOOR2 + 0.8), 0.8, 1.45, win);
    corner.block(corner.len / 2 - 0.6, corner.len / 2 + 0.6, y(PLINTH + 2.75), y(PLINTH + 2.95), 0, 0.5, C.canopyGreen);
    for (const a of [0, corner.len - 0.18]) corner.block(a, a + 0.18, y(PLINTH), top, 0, 0.06, C.white);         // pilasters
    // north (garden side)
    for (const u of [-12.4, -9.6, -6.8, -4.0]) north.window(UB0 - u, y(FLOOR2 + 0.8), 0.95, 1.45, win);
    for (const u of [-12.4, -9.6, -6.8]) north.window(UB0 - u, y(PLINTH + 0.8), 0.95, 1.45, win);
    north.door(UB0 - -4.0, y(PLINTH), 0.95, 2.1, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white });

    // trim: plinth, corner boards, cornice under the eave, a belt between the floors
    for (const w of [south, corner, west, north]) {
        w.block(0, w.len, y(PLINTH) - 0.08, y(PLINTH), 0, 0.05, C.plinth);
        w.belt(0, w.len, y(FLOOR2) - 0.12, 0.12, C.white);
        w.block(0, w.len, top - 0.35, top, 0, 0.08, C.white);
        w.block(0, w.len, top - 0.12, top, 0.08, 0.16, C.white);
    }
    for (const w of [south, west, north]) { w.block(0, 0.16, y(PLINTH), top, 0, 0.05, C.white); w.block(w.len - 0.16, w.len, y(PLINTH), top, 0, 0.05, C.white); }
    // plinth down to the ground, and the steps up to the corner door
    frameBox(body, f, UW - 0.05, UJ, VN - 0.05, VS + 0.05, low, y(PLINTH) - 0.08, C.plinth);
    {
        const da = corner.len / 2, [gu, gv] = corner.uv(da, 1.2);
        const drop = y(PLINTH) - ground(gu, gv), n = Math.max(1, Math.round(drop / 0.17));
        for (let i = 0; i < n; i++) corner.block(da - 0.8, da + 0.8, low, y(PLINTH) - 0.02 - (i * drop) / n, 0, 0.3 * (i + 1), C.step);
    }

    // roof: hipped towards Eriksgatan, a plain gable against the block in the east
    hipRoof(body, f.sub(0, VC, 0), { u0: UW, u1: UJ, W, eave, ridge, over: 0.45, eastOver: 0.05, thick: T, colour: C.roof, under: C.soffit });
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
    // gutters
    for (const s of [-1, 1]) frameBox(body, f, UW - 0.4, UJ, VC + s * (W + 0.5) - 0.07, VC + s * (W + 0.5) + 0.07, eave - 0.45 * k - T - 0.12, eave - 0.45 * k - T + 0.02, C.roof);
    for (const [w, a] of [[south, 0.25], [south, sa(-5.3)], [north, 0.3], [north, north.len - 0.3]] as const) w.block(a - 0.05, a + 0.05, low + 0.3, top, 0.14, 0.24, C.roof);

    // =============================== commercial block ===============================
    const t = (h: number) => zt + h;
    const cu = UE - R, cv = VS - R;
    const southT = wall(UJ, VS, 0, 1, cu - UJ);
    const eastT = wall(UE, cv, 1, 0, cv - VNT);
    const northT = wall(UE, VNT, 0, -1, UE - UB1);
    walls.push(southT, eastT, northT);
    // the rounded corner as six straight pieces, a running left (south) to right (east)
    const arc: Wall[] = [];
    const N = 6;
    for (let i = 0; i < N; i++) {
        const a0 = Math.PI / 2 - (i * Math.PI) / 2 / N, a1 = Math.PI / 2 - ((i + 1) * Math.PI) / 2 / N, am = (a0 + a1) / 2;
        arc.push(Wall.between(body, f, cu + R * Math.cos(a0), cv + R * Math.sin(a0), cu + R * Math.cos(a1), cv + R * Math.sin(a1), Math.cos(am), Math.sin(am)));
    }
    walls.push(...arc);
    const shopWalls = [southT, ...arc, eastT];
    for (const w of [...shopWalls, northT]) {
        w.plain(0, w.len, t(BAND), t(TOP), C.beige);
        w.block(0, w.len, t(TOP), t(EDGE), 0, 0.02, C.beige);
        w.block(0, w.len, t(EDGE) - 0.06, t(EDGE) + 0.04, -0.02, 0.12, C.metal);              // metal coping
        w.block(0, w.len, t(BAND), t(BAND) + 0.18, 0, 0.55, C.metal);                          // canopy band
        w.block(0, w.len, t(SHOP), t(BAND), 0, 0.03, C.panel);
    }
    // ground floor: shop glazing in a dark frame on the street and round the corner
    const glazing = (w: Wall, a0: number, a1: number, bay = 2.2) => {
        const n = Math.max(1, Math.round((a1 - a0) / bay)), b = (a1 - a0) / n;
        for (let i = 0; i < n; i++) {
            const g0 = a0 + i * b + 0.06, g1 = a0 + (i + 1) * b - 0.06;
            w.holes.push([g0, g1, t(0.35), t(SHOP - 0.15)]);
            w.pane(g0, g1, t(0.35), t(SHOP - 0.15), -0.08, 0.2 + i * 0.13);
            w.block(g0 - 0.06, g0, t(0.35), t(SHOP - 0.15), -0.08, 0.02, C.frame);
            w.block(g1, g1 + 0.06, t(0.35), t(SHOP - 0.15), -0.08, 0.02, C.frame);
        }
        w.block(a0, a1, t(SHOP - 0.15), t(SHOP - 0.1), -0.08, 0.02, C.frame);
        w.block(a0, a1, low, t(0.35), 0, 0.03, C.panel);
    };
    const panelled = (w: Wall, a0: number, a1: number) => w.plain(a0, a1, low, t(SHOP), C.panel);
    glazing(southT, 0.1, southT.len);
    for (const w of arc) glazing(w, 0, w.len, w.len);
    glazing(eastT, 0, 2.4);
    panelled(eastT, 2.4, eastT.len);
    eastT.door(4.2, t(0.05), 1.0, 2.2, { colour: C.panel, casing: C.frame, glazed: 0, crown: false });
    eastT.window(6.6, t(1.3), 0.9, 1.0, { ...winT, casing: C.frame });
    panelled(northT, 0, northT.len);
    northT.door(3.0, t(0.05), 1.0, 2.2, { colour: C.panel, casing: C.frame, glazed: 0, crown: false });
    // green awning over the café part of the street front
    southT.block(0.3, 5.6, t(SHOP - 0.55), t(SHOP - 0.2), 0, 0.9, C.canopyGreen);
    // upper floor windows
    for (const a of [1.6, 4.4, 7.2]) southT.window(a, t(BAND + 0.85), 1.25, 1.3, winT);
    for (const i of [1, 3, 5]) arc[i].window(arc[i].len / 2, t(BAND + 0.75), Math.min(1.35, arc[i].len - 0.25), 1.4, winT);
    for (const a of [1.6, 5.4]) eastT.window(a, t(BAND + 0.85), 1.2, 1.3, winT);
    for (const a of [2.0, 5.0, 8.0]) northT.window(a, t(BAND + 0.85), 1.1, 1.2, winT);
    // the sign on the corner fascia: red letters on the beige band
    for (const i of [2, 3]) {
        const w = arc[i];
        w.block(0.02, w.len - 0.02, t(SHOP - 0.05), t(BAND), 0.03, 0.06, C.beige);
        for (let j = 0; j < 4; j++) w.block(0.12 + j * (w.len - 0.24) / 4, 0.12 + (j + 0.7) * (w.len - 0.24) / 4, t(SHOP + 0.02), t(BAND - 0.04), 0.06, 0.08, C.signRed);
    }
    // flat roof with a raised edge
    const roofPts: [number, number][] = [[UJ, VNT], [UJ, VS]];
    for (let i = 0; i <= N; i++) { const a = Math.PI / 2 - (i * Math.PI) / 2 / N; roofPts.push([cu + R * Math.cos(a), cv + R * Math.sin(a)]); }
    roofPts.push([UE, VNT]);
    const yr = t(EDGE) - 0.25;
    for (let i = 1; i + 1 < roofPts.length; i++) body.tri(f.P(...roofPts[0], yr), f.P(...roofPts[i + 1], yr), f.P(...roofPts[i], yr), C.roof, [0, 1, 0]);
    // north stair block: plain, flat roof
    {
        const n = wall(UB1, VB, 0, -1, UB1 - UB0), e = wall(UB1, VNT, 1, 0, VNT - VB), wv = wall(UB0, VB, -1, 0, VN - VB);
        walls.push(n, e, wv);
        for (const w of [n, e, wv]) { w.plain(0, w.len, low, t(TOP), C.stair); w.block(0, w.len, t(TOP) - 0.04, t(TOP) + 0.08, 0, 0.1, C.metal); }
        n.window(n.len / 2, t(1.8), 0.8, 1.6, winT);
        n.window(n.len / 2, t(4.4), 0.8, 1.4, winT);
        frameBox(body, f, UB0, UB1, VB, Math.max(VN, VNT), t(TOP) - 0.1, t(TOP), C.roof);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    for (const w of arc) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Köpmangatan 19 (MUFF, Thai Palace)';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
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
