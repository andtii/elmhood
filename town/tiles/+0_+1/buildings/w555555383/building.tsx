// Handverksgatan 15 (OSM w555555383): a cream wooden house set back from Hantverksgatan behind a
// stone wall and a hedge.
//   - The main block turns its gable to the street. It is clad in horizontal panelling on a granite
//     rubble base. The ground floor has one window with a vent beside it and the house number above;
//     the attic has a twin pointed-arch window.
//   - The roof is dark tile with white barge boards, and a brick chimney stands where the main block
//     meets the wing.
//   - Behind it, the 1.5-storey north wing has small windows under its eave and a glazed porch in
//     front, with its own little roof.
// See refs.md. Solid: the generated massing and the porch.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Signs, TileWall, addBuilding, createBuildingMaterial, frameBox, gableRoof, type GenBuilding, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    wood: new Color('#ece5cf'),
    board: new Color('#cfc7ae'),
    stone: new Color('#8d8b84'),
    white: new Color('#f4f2ec'),
    roof: new Color('#3a3634'),
    soffit: new Color('#ece8de'),
    chimney: new Color('#7a4a38'),
    glass: new Color('#2f3a46'),
    door: new Color('#2c2f33'),
    vent: new Color('#d9d2bb'),
};

// frame: u runs south along Hantverksgatan, v west (negative v is the street side)
const UM = 0.98, US = 6.69, VE = -5.30, VB = 3.17;          // the main block, gable to the street
const UW = -6.69, VWE = -0.56, VWW = 5.29, UWB = 0.43;      // the north wing
const BASE = 0.55, EAVE_M = 3.3, PITCH_M = 0.98, EAVE_W = 4.25, PITCH_W = 0.62, T = 0.14;

/** The generated block, and the glazed porch before the wing. */
export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(g), z = (g.ground ?? g.base) - g.base;
    addBuilding(m, g);
    frameBox(m, f, UM - 3.1, UM, VWE - 1.7, VWE, z - 1, z + BASE + 2.6, C.wood);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = Math.max(ground(US, VE), ground(UM, VE), ground(0, VWE)) + BASE;
    const low = Math.min(ground(US, VE), ground(UM, VE), ground(UW, VWE), ground(UW, VWW), ground(US, VB)) - 0.3;
    const y = (h: number) => z0 + h;

    const walls: TileWall[] = [];
    const holes = new Map<TileWall, [number, number, number, number][]>();
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        holes.set(w, []);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.1, transom: 0.35, sashes: 2, crown: true, recess: 0.1 };
    const small: WindowOptions = { ...win, transom: null, crown: false };
    const opening = (w: TileWall, a: number, yy: number, wd: number, h: number) => holes.get(w)!.push([a - wd / 2 - 0.12, a + wd / 2 + 0.12, yy - 0.1, yy + h + 0.2]);
    const window = (w: TileWall, a: number, yy: number, wd: number, h: number, o: WindowOptions = win) => {
        w.window(a, yy, wd, h, o);
        w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, yy - 0.07, yy, 0, 0.08, C.white);
        opening(w, a, yy, wd, h);
    };
    /** horizontal panel shadow lines, split round the openings */
    const boards = (w: TileWall, y0: number, y1: number, a0 = 0, a1 = w.len, top?: (a: number) => number) => {
        for (let yy = y0 + 0.19; yy < y1 - 0.05; yy += 0.19) {
            let s0 = a0, s1 = a1;
            if (top) {
                // in a gable triangle: the line ends where it meets the roof slope
                const mid = (a0 + a1) / 2, half = (a1 - a0) / 2, h = top(0) - y0;
                const k = Math.max(0, 1 - (yy - y0) / h);
                s0 = mid - half * k; s1 = mid + half * k;
                if (s1 - s0 < 0.1) break;
            }
            const cuts = holes.get(w)!.filter((h) => yy > h[2] && yy < h[3]).sort((p, q) => p[0] - q[0]);
            let a = s0;
            for (const h of cuts) { if (h[0] > a) w.block(a, Math.min(h[0], s1), yy, yy + 0.022, 0, 0.012, C.board); a = Math.max(a, h[1]); }
            if (a < s1) w.block(a, s1, yy, yy + 0.022, 0, 0.012, C.board);
        }
    };
    const corner = (w: TileWall, top: number) => {
        for (const a of [0, w.len]) w.block(Math.max(0, a - 0.14), Math.min(w.len, a + 0.14), y(0), top, 0, 0.04, C.white);
        w.block(0, w.len, y(0) - 0.02, y(0) + 0.18, 0, 0.04, C.white);      // sill board
    };

    // ---- main block -------------------------------------------------------------------------
    const eM = y(EAVE_M), WM = (US - UM) / 2, UC = (US + UM) / 2, ridgeM = eM + WM * PITCH_M, topM = eM - T;
    const street = wall(US, VE, 0, -1, US - UM);    // the street gable, a = 0 at the south corner
    const back = wall(UWB, VB, 0, 1, US - UWB);     // a = 0 at the north end
    const southM = wall(US, VB, 1, 0, VB - VE);     // a = 0 at the back corner
    const northM = wall(UM, VE, -1, 0, VWE - VE);   // the part in front of the wing, a = 0 at the street corner
    for (const w of [street, back, southM, northM]) { w.plain(0, w.len, y(0), topM, C.wood); w.plain(0, w.len, low, y(0), C.stone); }
    body.tri(street.at(0, topM), street.at(street.len, topM), street.at(WM, ridgeM - T), C.wood, street.n);
    body.tri(back.at(UM - UWB, topM), back.at(back.len, topM), back.at(back.len - WM, ridgeM - T), C.wood, back.n);

    // street gable: ground-floor window, a louvred vent, the house number, the twin pointed-arch attic window
    window(street, 3.25, y(0.85), 1.0, 1.4);
    street.rect(1.0, 1.6, y(1.25), y(1.75), 0.03, C.vent);
    opening(street, 1.3, y(1.25), 0.6, 0.5);
    for (let i = 0; i < 6; i++) street.block(1.02, 1.58, y(1.29 + i * 0.075), y(1.31 + i * 0.075), 0.03, 0.06, C.board);
    signs.add([street.at(3.13, y(2.55), 0.02), street.at(3.37, y(2.55), 0.02)], 0.16, { bg: '#1e2a44', fg: '#ffffff', weight: '700', lines: [{ text: '15' }] });
    pointedPair(street, WM, topM + 0.35, 0.36, 0.95);
    // the other sides
    window(northM, 1.5, y(0.85), 0.75, 1.35, { ...win, sashes: 1 });
    for (const a of [2.6, 6.0]) window(southM, a, y(0.85), 1.0, 1.35);
    window(back, back.len - 2.8, y(0.85), 1.0, 1.35);
    pointedPair(back, back.len - WM, topM + 0.35, 0.36, 0.95);
    for (const w of [street, back, southM, northM]) {
        corner(w, topM);
        if (w === street || w === back) boards(w, topM, ridgeM - T - 0.1, w === back ? w.len - 2 * WM : 0, w.len, () => ridgeM - T);
        boards(w, y(0.18), topM);
    }
    street.block(street.len - 0.2, street.len - 0.1, low + 0.3, topM - 0.05, 0.08, 0.17, C.white);   // downpipe

    gableRoof(body, f.sub(UC, 0, Math.PI / 2), { u0: VE, u1: VB, W: WM, eave: eM, ridge: ridgeM, over: 0.35, gableOver: [0.3, 0.1], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    // white barge boards on the street gable
    {
        const o = 0.3, k = PITCH_M, p = (u: number, yy: number): V3 => f.P(u, VE - o - 0.02, yy);
        for (const s of [-1, 1]) {
            const ue = UC + s * (WM + 0.35), ye = eM - 0.35 * k;
            body.quad(p(UC, ridgeM + 0.02), p(ue, ye + 0.02), p(ue, ye - 0.2), p(UC, ridgeM - 0.2), C.white, f.N(0, -1, 0));
        }
    }

    // ---- north wing -------------------------------------------------------------------------
    const eW = y(EAVE_W), WW = (VWW - VWE) / 2, VC = (VWW + VWE) / 2, ridgeW = eW + WW * PITCH_W, topW = eW - T;
    const east = wall(UM, VWE, 0, -1, UM - UW);     // a = 0 at the main block
    const north = wall(UW, VWE, -1, 0, VWW - VWE);  // a = 0 at the street corner
    const west = wall(UW, VWW, 0, 1, UWB - UW);     // a = 0 at the north end
    const step = wall(UWB, VWW, 1, 0, VWW - VB);    // the short south face behind the main block
    for (const w of [east, north, west, step]) { w.plain(0, w.len, y(0), topW, C.wood); w.plain(0, w.len, low, y(0), C.stone); }
    body.tri(north.at(0, topW), north.at(north.len, topW), north.at(north.len / 2, ridgeW - T), C.wood, north.n);
    // under the eave on the street side: three small windows; below them the glazed porch
    for (const a of [1.4, 2.4, 3.4]) window(east, a, y(2.85), 0.55, 0.85, small);
    window(east, 5.6, y(0.85), 1.0, 1.35);
    window(east, 5.6, y(2.85), 0.55, 0.85, small);
    for (const a of [1.8, 4.1]) { window(north, a, y(0.85), 1.0, 1.35); }
    window(north, WW, topW + 0.3, 0.8, 0.9, small);
    for (const a of [1.5, 3.8, 6.0]) window(west, a, y(0.85), 1.0, 1.35);
    for (const w of [east, north, west]) { corner(w, topW); boards(w, y(0.18), topW); }
    boards(north, topW, ridgeW - T - 0.1, 0, north.len, () => ridgeW - T);
    gableRoof(body, f.sub(0, VC, 0), { u0: UW, u1: UM + 1.2, W: WW, eave: eW, ridge: ridgeW, over: 0.35, gableOver: [0.3, 0], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });

    // the glazed porch in front of the wing
    {
        const u0 = UM, u1 = UM - 3.1, v0 = VWE, v1 = VWE - 1.7, top = y(2.35);
        const pe = wall(u0, v1, 0, -1, u0 - u1);       // its front, a = 0 at the south end
        const pn = wall(u1, v1, -1, 0, v0 - v1);
        pe.plain(0, pe.len, y(0), top, C.wood); pe.plain(0, pe.len, low, y(0), C.stone);
        pn.plain(0, pn.len, y(0), top, C.wood); pn.plain(0, pn.len, low, y(0), C.stone);
        pe.door(0.75, y(0), 0.85, 2.05, { colour: C.door, casing: C.white, glazed: 0.6, sash: C.white, crown: false });
        for (const a of [1.75, 2.6]) pe.window(a, y(0.8), 0.75, 1.3, { ...small, sashes: 1 });
        pn.window(pn.len / 2, y(0.8), 0.9, 1.3, { ...small, sashes: 1 });
        for (const w of [pe, pn]) corner(w, top);
        // steps
        const gd = ground(u0 - 0.75, v1 - 1);
        const n = Math.max(1, Math.round((z0 - gd) / 0.17));
        for (let i = 0; i < n; i++) pe.block(0.25, 1.25, gd, z0 - (i * (z0 - gd)) / n, 0, 1.0 - i * (0.7 / n), C.stone);
        // a shallow roof falling to the street
        const yb = top + 0.55, ys = top + 0.05, o = 0.25;
        const A = f.P(u0 + o, v0, yb), B = f.P(u1 - o, v0, yb), Cc = f.P(u1 - o, v1 - o, ys - 0.08), D = f.P(u0 + o, v1 - o, ys - 0.08);
        body.quad(D, Cc, B, A, C.roof, f.N(0, -0.3, 1));
        body.quad(A, B, Cc, D, C.soffit, f.N(0, 0.3, -1));
        body.quad(D, Cc, [Cc[0], Cc[1] - 0.15, Cc[2]], [D[0], D[1] - 0.15, D[2]], C.white, f.N(0, -1, 0));
        body.tri(f.P(u0, v0, top), f.P(u0, v0, yb), f.P(u0, v1, top), C.wood, f.N(1, 0, 0));
        body.tri(f.P(u1, v1, top), f.P(u1, v0, yb), f.P(u1, v0, top), C.wood, f.N(-1, 0, 0));
    }

    // the chimneys: one at the junction, a smaller one on the wing
    frameBox(body, f, UM + 0.6, UM + 1.25, -0.9, -0.25, ridgeM - 1.7, ridgeM + 0.55, C.chimney);
    frameBox(body, f, UM + 0.5, UM + 1.35, -1.0, -0.15, ridgeM + 0.55, ridgeM + 0.65, C.chimney.clone().multiplyScalar(0.8));
    frameBox(body, f, -1.6, -1.1, VC - 0.25, VC + 0.25, ridgeW - 0.6, ridgeW + 0.55, C.chimney);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Handverksgatan 15';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;

    /** a pair of pointed-arch attic windows, centred at a */
    function pointedPair(w: TileWall, a: number, y0: number, wd: number, h: number) {
        for (const d of [-0.24, 0.24]) {
            const c = a + d, sp = y0 + h - wd * 0.6;
            w.rect(c - wd / 2, c + wd / 2, y0, sp, 0.02, C.glass);
            body.tri(w.at(c - wd / 2, sp, 0.02), w.at(c + wd / 2, sp, 0.02), w.at(c, y0 + h, 0.02), C.glass, w.n);
            // casing
            w.block(c - wd / 2 - 0.06, c - wd / 2, y0, sp, 0, 0.05, C.white);
            w.block(c + wd / 2, c + wd / 2 + 0.06, y0, sp, 0, 0.05, C.white);
            const L = w.at(c - wd / 2 - 0.06, sp, 0.05), R = w.at(c + wd / 2 + 0.06, sp, 0.05), Tp = w.at(c, y0 + h + 0.08, 0.05);
            const Li = w.at(c - wd / 2, sp, 0.05), Ri = w.at(c + wd / 2, sp, 0.05), Ti = w.at(c, y0 + h, 0.05);
            body.quad(L, Li, Ti, Tp, C.white, w.n);
            body.quad(Ri, R, Tp, Ti, C.white, w.n);
            w.block(c - 0.02, c + 0.02, y0, sp + 0.1, 0.02, 0.05, C.white);       // glazing bar
        }
        w.block(a - 0.55, a + 0.55, y0 - 0.07, y0, 0, 0.08, C.white);
        holes.get(w)!.push([a - 0.55, a + 0.55, y0 - 0.1, y0 + h + 0.12]);
    }
});
