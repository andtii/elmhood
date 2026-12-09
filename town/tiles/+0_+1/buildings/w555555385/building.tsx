// Handverksgatan 16 (OSM w555555385): a yellow rendered block of flats in a 1920s classical style,
// on the east side of Hantverksgatan, north of Handverksgatan 14.
//   - Two storeys plus an attic, under a steep dark gable roof with its ridge along the street.
//   - White pilasters at the corners and either side of the central bay, and a white eave cornice.
//   - In the central bay, a portico of two white columns carries an iron-railed balcony. The balcony
//     door and the two small windows beside it have round-arched heads, an oval window sits beside
//     the entrance, and a pediment rises above the eave.
//   - The north gable has three rows of windows and two small iron balconies at the back end.
//   - A grey plinth with glass-block basement windows.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    render: new Color('#e9c27a'),
    white: new Color('#f3f1ea'),
    plinth: new Color('#a3a29c'),
    roof: new Color('#3a3c40'),
    soffit: new Color('#efede6'),
    glass: new Color('#34404b'),
    block: new Color('#c4d0cd'),
    iron: new Color('#26282a'),
    door: new Color('#4a3a2c'),
    stone: new Color('#8e8d88'),
    chimney: new Color('#9a4e38'),
};

// frame: u runs south along Hantverksgatan, v west (v = VS is the street wall)
const UN = -9.53, US = 9.53, VS = 6.55, VB = -6.55;
const PL = 0.85, F2 = 3.35, EAVE = 6.7, PITCH = 0.78, T = 0.18, BAY = 6.2;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const gs = ground(0, VS + 1.5);
    const z0 = gs + PL;
    const low = Math.min(ground(UN, VS), ground(US, VS), ground(UN, VB), ground(US, VB), gs) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VS - VB) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.09, transom: 0.3, sashes: 2, crown: false, recess: 0.18 };
    const glassBlock: WindowOptions = { casing: C.plinth, sash: C.block, casingW: 0.04, transom: 0.5, sashes: 3, crown: false, recess: 0.06 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, yy - 0.07, yy, -0.02, 0.1, C.white);
    const plainWin = (w: TileWall, a: number, yy: number, wd = 1.15, h = 1.45) => { w.window(a, yy, wd, h, win); sill(w, a, wd, yy); };
    const pilaster = (w: TileWall, a0: number, a1: number, ytop = top) => w.block(a0, a1, y(-0.05), ytop, 0, 0.07, C.white);

    const street = wall(UN, VS, 0, 1, US - UN);    // a = 0 at the north end (left, seen from the street)
    const back = wall(US, VB, 0, -1, US - UN);     // a = 0 at the south end
    const north = wall(UN, VB, -1, 0, VS - VB);    // a = 0 at the back corner
    const south = wall(US, VS, 1, 0, VS - VB);     // a = 0 at the street corner
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.render); w.plain(0, w.len, low, y(0), C.plinth); }
    for (const w of [north, south]) {
        body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.render, w.n);
        pilaster(w, 0, 0.55); pilaster(w, w.len - 0.55, w.len);
    }

    // ---- the street front ----
    const ac = street.len / 2, b0 = ac - BAY / 2, b1 = ac + BAY / 2;
    pilaster(street, 0, 0.6); pilaster(street, street.len - 0.6, street.len);
    pilaster(street, b0 - 0.45, b0); pilaster(street, b1, b1 + 0.45);
    for (const a of [(0.6 + b0 - 0.45) / 2, (b1 + 0.45 + street.len - 0.6) / 2]) {
        plainWin(street, a, y(0.85)); plainWin(street, a, y(F2 + 0.75));
        street.window(a, y(-0.6), 0.75, 0.42, glassBlock);
    }
    // central bay: door under the portico, the oval window, side windows, the arched first floor
    street.door(ac, y(0), 1.2, 2.35, { colour: C.door, casing: C.white, glazed: 0.35, sash: C.white, crown: false });
    for (const a of [ac - 2.15, ac + 2.15]) plainWin(street, a, y(0.85), 0.75, 1.45);
    oval(street, ac + 1.25, y(1.15), 0.32, 0.45);
    arched(street, ac, y(F2 + 0.15), 0.95, 2.15);
    for (const a of [ac - 1.45, ac + 1.45]) arched(street, a, y(F2 + 0.75), 0.55, 1.55);
    for (const a of [ac - 2.15, ac + 2.15]) street.window(a, y(-0.6), 0.6, 0.42, glassBlock);
    portico(ac);
    // the cornice under the eave
    for (const w of walls) {
        w.block(0, w.len, top - 0.32, top, 0, 0.14, C.white);
        w.block(0, w.len, top - 0.4, top - 0.32, 0, 0.07, C.white);
    }
    pediment();
    signs.add([street.at(ac + 0.8, y(2.6), 0.02), street.at(ac + 1.06, y(2.6), 0.02)], 0.2, { bg: '#1e2a44', fg: '#ffffff', weight: '700', lines: [{ text: '16' }] });

    // ---- the north gable: three rows of windows, two small balconies at the back end ----
    {
        const nearSt = north.len - 3.0, backA = 3.0;
        plainWin(north, nearSt, y(0.85)); plainWin(north, nearSt, y(F2 + 0.75));
        plainWin(north, backA + 2.2, y(0.85), 0.8, 1.45);
        plainWin(north, north.len / 2 + 1.2, top + 0.35, 0.8, 1.3);
        plainWin(north, north.len / 2, ridge - 1.9, 0.55, 0.8);
        for (const yy of [y(F2), top + 0.15]) {
            north.door(backA, yy + 0.05, 0.85, 2.1, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: false });
            balcony(north, backA, yy, 1.6, 0.85);
        }
        north.window(north.len / 2, y(-0.6), 0.75, 0.42, glassBlock);
    }
    // the south gable and the back: plain windows; a stair door at the back
    for (const a of [3.0, south.len - 3.0]) { plainWin(south, a, y(0.85)); plainWin(south, a, y(F2 + 0.75)); }
    plainWin(south, south.len / 2, top + 0.35, 0.8, 1.3);
    for (const a of [2.6, 6.0, back.len - 6.0, back.len - 2.6]) { plainWin(back, a, y(0.85)); plainWin(back, a, y(F2 + 0.75)); }
    back.door(ac, y(-0.4), 1.1, 2.3, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
    back.window(ac, y(F2 - 0.6), 0.9, 1.9, { ...win, sashes: 1 });
    for (const w of [back]) { pilaster(w, 0, 0.55); pilaster(w, w.len - 0.55, w.len); }
    // downpipes beside the corner pilasters
    for (const a of [0.75, street.len - 0.75]) street.block(a - 0.05, a + 0.05, low + 0.3, top - 0.3, 0.07, 0.17, C.iron);

    // ---- the roof ----
    gableRoof(body, f.sub(0, 0, 0), { u0: UN, u1: US, W, eave, ridge, over: 0.45, gableOver: [0.3, 0.3], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    frameBox(body, f, 3.2, 3.9, -0.9, -0.2, ridge - 1.0, ridge + 0.8, C.chimney);
    frameBox(body, f, -4.6, -4.0, -0.3, 0.3, ridge - 0.6, ridge + 0.7, C.chimney);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Handverksgatan 16';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;

    /** a round-arched window: a straight part and a semicircular head, white casing and sill */
    function arched(w: TileWall, a: number, y0: number, wd: number, h: number) {
        const r = wd / 2, ys = y0 + h - r, n = 10;
        w.window(a, y0, wd, h - r, { ...win, transom: null });
        sill(w, a, wd, y0);
        for (let i = 0; i < n; i++) {
            const t0 = Math.PI - (i / n) * Math.PI, t1 = Math.PI - ((i + 1) / n) * Math.PI;
            const p = (rr: number, t: number, o: number): V3 => w.at(a + rr * Math.cos(t), ys + rr * Math.sin(t), o);
            body.tri(p(0, 0, -0.1), p(r, t0, -0.1), p(r, t1, -0.1), C.glass, w.n);
            body.quad(p(r, t0, 0.02), p(r, t1, 0.02), p(r + 0.1, t1, 0.02), p(r + 0.1, t0, 0.02), C.white, w.n);
            // the reveal round the head
            body.quad(p(r, t0, -0.1), p(r, t1, -0.1), p(r, t1, 0.0), p(r, t0, 0.0), C.render, w.n);
        }
        w.block(a - 0.02, a + 0.02, ys, ys + r, -0.09, -0.06, C.white);
        // cut the head out of the flat wall: register it as an opening by drawing the wall round it
        w.holes.push([a - r, a + r, ys, ys + r]);
        for (let i = 0; i < n; i++) {
            const t0 = Math.PI - (i / n) * Math.PI, t1 = Math.PI - ((i + 1) / n) * Math.PI;
            const c0 = w.at(a + r * Math.cos(t0), ys + r * Math.sin(t0), 0), c1 = w.at(a + r * Math.cos(t1), ys + r * Math.sin(t1), 0);
            const s0 = w.at(a + r * Math.cos(t0), ys + r, 0), s1 = w.at(a + r * Math.cos(t1), ys + r, 0);
            body.quad(c0, c1, s1, s0, C.render, w.n);
        }
    }

    /** an oval window with a white ring */
    function oval(w: TileWall, a: number, yc: number, rx: number, ry: number) {
        const n = 16;
        for (let i = 0; i < n; i++) {
            const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
            const p = (k: number, t: number, o: number): V3 => w.at(a + rx * k * Math.cos(t), yc + ry * k * Math.sin(t), o);
            body.tri(p(0, 0, 0.005), p(1, t0, 0.005), p(1, t1, 0.005), C.glass, w.n);
            body.quad(p(1, t0, 0.02), p(1, t1, 0.02), p(1.28, t1, 0.02), p(1.28, t0, 0.02), C.white, w.n);
        }
    }

    /** a small iron-railed balcony on brackets */
    function balcony(w: TileWall, a: number, yy: number, wd: number, depth: number) {
        w.block(a - wd / 2, a + wd / 2, yy - 0.12, yy, 0, depth, C.stone);
        const h = 0.95;
        w.block(a - wd / 2, a + wd / 2, yy + h - 0.04, yy + h, depth - 0.04, depth, C.iron);
        for (let s = a - wd / 2; s <= a + wd / 2 + 1e-6; s += 0.12) w.block(s - 0.012, s + 0.012, yy, yy + h, depth - 0.03, depth - 0.006, C.iron);
        for (const e of [a - wd / 2, a + wd / 2 - 0.03]) {
            w.block(e, e + 0.03, yy + h - 0.04, yy + h, 0, depth, C.iron);
            for (let o = 0.1; o < depth; o += 0.12) w.block(e + 0.005, e + 0.025, yy, yy + h, o, o + 0.02, C.iron);
            w.block(e, e + 0.03, yy - 0.6, yy - 0.12, 0, 0.05, C.iron);
        }
    }

    /** the entrance portico: steps, two columns, the balcony on top */
    function portico(a: number) {
        const depth = 1.3, yb = y(2.75);
        const n = Math.max(1, Math.round((z0 - gs) / 0.17));
        for (let i = 0; i < n; i++) street.block(a - 1.5 + i * 0.05, a + 1.5 - i * 0.05, gs - 0.1, z0 - (i * (z0 - gs)) / n, 0, depth + 0.15 - i * 0.25, C.stone);
        for (const s of [-1, 1]) {
            const ca = a + s * 1.2, co = depth - 0.25, r = 0.16;
            for (let i = 0; i < 8; i++) {
                const t0 = (i / 8) * Math.PI * 2, t1 = ((i + 1) / 8) * Math.PI * 2;
                const P = (t: number, yy: number) => street.at(ca + r * Math.cos(t), yy, co + r * Math.sin(t));
                body.quad(P(t0, z0), P(t1, z0), P(t1, yb - 0.2), P(t0, yb - 0.2), C.white, street.n);
            }
            street.block(ca - 0.24, ca + 0.24, yb - 0.2, yb, co - 0.24, co + 0.24, C.white);    // capital
            street.block(ca - 0.22, ca + 0.22, z0, z0 + 0.15, co - 0.22, co + 0.22, C.white);   // base
        }
        street.block(a - 1.55, a + 1.55, yb, yb + 0.3, 0, depth, C.white);                    // the balcony slab
        balcony(street, a, yb + 0.3, 3.1, depth);
    }

    /** the pediment over the central bay, with a small roof running back into the main roof */
    function pediment() {
        const rise = (BAY / 2 + 0.45) * 0.62, yt = top + rise, ua = UN + b0 - 0.45, ub = UN + b1 + 0.45, uc = UN + ac;
        body.tri(street.at(b0 - 0.45, top), street.at(b1 + 0.45, top), street.at(ac, yt), C.render, street.n);
        // white raking cornices
        for (const [p, q] of [[b0 - 0.6, ac], [b1 + 0.6, ac]] as const) {
            const A = street.at(p, top - 0.05, 0.16), B = street.at(q, yt + 0.12, 0.16);
            body.quad(A, B, [B[0], B[1] - 0.24, B[2]], [A[0], A[1] - 0.24, A[2]], C.white, street.n);
        }
        // its roof: from the rakes back to where the ridge height meets the main roof
        const vr = W * (ridge - (yt + 0.1)) / (ridge - eave), o = 0.25;
        for (const s of [-1, 1]) {
            const ue = s < 0 ? ua - 0.15 : ub + 0.15;
            const A = f.P(uc, VS + o, yt + 0.12), B = f.P(uc, vr, yt + 0.12), Cc = f.P(ue, VS - 0.4, eave - 0.1), D = f.P(ue, VS + o, top - 0.05);
            body.quad(A, B, Cc, D, C.roof, f.N(s * 0.62, 0, 1));
            body.quad(D, Cc, B, A, C.soffit, f.N(-s * 0.62, 0, -1));
        }
    }
});
