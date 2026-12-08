// Handverksgatan 13 (OSM w555555381): a two-storey red brick house on the west side of Hantverksgatan,
// from around 1900.
//   - Every window has a light grey brick surround with stepped quoin blocks, and a toothed brick
//     cornice runs under the eave.
//   - On the ground floor there is a round-arched window over a boarded panel, and a wide arched
//     former shop opening, now two windows over vertical wood panelling. The other windows are
//     two-light with transoms. A grey plinth has basement windows.
//   - A hipped black sheet-metal roof with a snow guard, and black gutters and downpipes.
//   - At the back, on the south half, a white-rendered rear wing under a yellow corrugated roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    brick: new Color('#b5573f'),
    glass: new Color('#2f3a46'),
    trim: new Color('#c9c3b4'),
    plinth: new Color('#9a9a95'),
    white: new Color('#eeede8'),
    panel: new Color('#d8d2c2'),
    roof: new Color('#2b2d30'),
    soffit: new Color('#3a3c3f'),
    render: new Color('#ecebe6'),
    yellow: new Color('#d8b448'),
    basement: new Color('#2b2d30'),
};

// frame: u runs south along Hantverksgatan, v west (v = VE is the street wall)
const UN = -8.31, US = 8.32, VE = -6.63, VB = 2.83, VR = 6.62, UR = 0.5;
const PL = 0.5, F2 = 3.4, EAVE = 6.4, PITCH = 0.72, T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VE - 1.5) + 0.05;
    const low = Math.min(ground(UN, VB), ground(US, VR), ground(UN, VE), ground(US, VE), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VB - VE) / 2, VC = (VB + VE) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: 0.5, sashes: 2, crown: false, recess: 0.16 };
    const cellar: WindowOptions = { casing: C.plinth, sash: C.basement, casingW: 0.05, transom: null, sashes: 1, crown: false, recess: 0.08 };
    /** a window in a light brick surround with stepped quoin blocks */
    const framed = (w: TileWall, a: number, yy: number, wd: number, h: number, o: WindowOptions = win) => {
        w.window(a, yy, wd, h, o);
        const s = 0.22;
        w.block(a - wd / 2 - s, a + wd / 2 + s, yy + h, yy + h + 0.24, 0, 0.05, C.trim);         // lintel
        w.block(a - wd / 2 - s, a + wd / 2 + s, yy - 0.12, yy, 0, 0.08, C.trim);                  // sill
        for (const side of [-1, 1]) {
            const e = a + side * (wd / 2);
            for (let i = 0, yb = yy; yb < yy + h - 0.05; i++, yb += 0.28) {
                const wide = i % 2 === 0 ? s : s * 0.55;
                const a0 = side < 0 ? e - wide : e, a1 = side < 0 ? e : e + wide;
                w.block(a0, a1, yb, Math.min(yb + 0.26, yy + h), 0, 0.04, C.trim);
            }
        }
    };

    // ---- the main block ----
    const street = wall(US, VE, 0, -1, US - UN);   // a = 0 at the south end (left, seen from the street)
    const north = wall(UN, VE, -1, 0, VB - VE);    // a = 0 at the street corner
    const back = wall(UN, VB, 0, 1, UR - UN);      // the back north of the rear wing, a = 0 at the north end
    const south = wall(US, VR, 1, 0, VR - VE);     // the south side, main block and rear wing in one plane
    for (const w of [street, north, back]) w.plain(0, w.len, y(PL), top, C.brick);
    south.plain(VR - VB, south.len, y(PL), top, C.brick);
    for (const w of [street, north, back, south]) w.plain(0, w.len, low, y(PL), C.plinth);
    // toothed cornice under the eave
    for (const w of [street, north, back]) {
        w.block(0, w.len, top - 0.3, top, 0, 0.06, C.brick);
        for (let a = 0.1; a < w.len - 0.1; a += 0.32) w.block(a, a + 0.16, top - 0.42, top - 0.3, 0, 0.08, C.brick);
    }

    // street front, ground floor (a from the south): windows, the arched window, the wide arched opening
    for (const a of [1.3, 3.2]) framed(street, a, y(PL + 0.65), 1.0, 1.6);
    {
        // round-arched window over a boarded panel (an old door)
        const a = 6.0;
        street.window(a, y(PL + 1.25), 1.0, 1.25, { ...win, transom: null });
        street.rect(a - 0.5, a + 0.5, y(PL + 0.05), y(PL + 1.2), 0.02, C.panel);
        for (let i = 1; i < 6; i++) street.block(a - 0.5 + i * 0.167 - 0.01, a - 0.5 + i * 0.167 + 0.01, y(PL + 0.05), y(PL + 1.2), 0.02, 0.04, C.trim);
        archRing(street, a, y(PL + 2.5), 0.5, 0.72, 0.5, C.glass);
        for (const s of [-1, 1]) street.block(a + s * 0.5 - (s < 0 ? 0.22 : 0), a + s * 0.5 + (s > 0 ? 0.22 : 0), y(PL), y(PL + 2.5), 0, 0.04, C.trim);
    }
    {
        // the wide arched former shop opening: two windows over wood panelling
        const a = 9.3, hw = 1.45;
        for (const d of [-0.72, 0.72]) street.window(a + d, y(PL + 1.25), 1.3, 1.35, { ...win, sashes: 1, transom: null });
        street.rect(a - hw, a + hw, y(PL + 0.05), y(PL + 1.2), 0.02, C.panel);
        for (let i = 1; i < 16; i++) street.block(a - hw + i * (2 * hw / 16) - 0.01, a - hw + i * (2 * hw / 16) + 0.01, y(PL + 0.05), y(PL + 1.2), 0.02, 0.04, C.trim);
        street.block(a - hw, a + hw, y(PL + 2.6), y(PL + 2.9), 0.02, 0.04, C.panel);
        archRing(street, a, y(PL + 2.9), hw, hw + 0.25, 0.35, C.panel);
        for (const s of [-1, 1]) street.block(a + s * hw - (s < 0 ? 0.25 : 0), a + s * hw + (s > 0 ? 0.25 : 0), y(PL), y(PL + 2.9), 0, 0.04, C.trim);
        signs.add([street.at(a - 0.11, y(F2 + 0.15), 0.03), street.at(a + 0.11, y(F2 + 0.15), 0.03)], 0.2, { bg: '#1e2a44', fg: '#ffffff', weight: '700', lines: [{ text: '13' }] });
    }
    framed(street, 13.4, y(PL + 0.65), 1.2, 1.6);
    // upper floor
    for (const [a, wd] of [[1.6, 0.95], [3.5, 0.95], [6.3, 1.0], [9.3, 1.1], [13.0, 1.2]] as const) framed(street, a, y(F2 + 0.75), wd, 1.55);
    for (const a of [1.6, 3.5, 6.0, 9.3, 13.4]) street.window(a, y(0.08), 0.7, 0.32, cellar);
    // north side and back: framed windows
    for (const a of [2.4, 6.8]) { framed(north, a, y(PL + 0.65), 1.0, 1.6); framed(north, a, y(F2 + 0.75), 1.0, 1.55); }
    for (const a of [2.6, 6.4]) { framed(back, a, y(PL + 0.65), 1.0, 1.6); framed(back, a, y(F2 + 0.75), 1.0, 1.55); }
    for (const a of [VR - VB + 2.3, VR - VB + 6.4]) { framed(south, a, y(PL + 0.65), 1.0, 1.6); framed(south, a, y(F2 + 0.75), 1.0, 1.55); }
    // downpipes
    for (const a of [0.12, street.len - 0.12]) street.block(a - 0.05, a + 0.05, low + 0.3, top - 0.2, 0.08, 0.18, C.roof);

    // ---- the rear wing: white render, a yellow corrugated roof falling to the west ----
    {
        const yw = y(5.5), yh = top - 0.05;
        const rw = wall(US, VR, 1, 0, VR - VB);                 // overlaps the south wall's first stretch: render
        walls.pop(); void rw;
        south.plain(0, VR - VB, y(PL), yw, C.render);
        body.tri(south.at(0, yw), south.at(VR - VB, yw), south.at(VR - VB, yh), C.render, south.n);
        const wW = wall(UR, VR, 0, 1, US - UR);                  // west wall, a = 0 at the north end
        const wN = wall(UR, VB, -1, 0, VR - VB);                 // north wall facing the yard
        for (const w of [wW, wN]) { w.plain(0, w.len, y(PL), w === wW ? yw : yw, C.render); w.plain(0, w.len, low, y(PL), C.plinth); }
        body.tri(wN.at(0, yh), wN.at(wN.len, yw), wN.at(0, yw), C.render, wN.n);
        wW.door(2.0, ground(UR + 2, VR + 1) + 0.05, 0.95, 2.1, { colour: C.white, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
        for (const a of [4.6, 6.6]) wW.window(a, y(PL + 0.9), 1.0, 1.2, { ...win, transom: null });
        for (const a of [2.0, 4.6, 6.6]) wW.window(a, y(F2 + 0.7), 1.0, 1.2, { ...win, transom: null });
        // the corrugated roof
        const o = 0.3, k = (yh - yw) / (VR - VB);
        const A = f.P(UR - o, VB, yh), B = f.P(US + o, VB, yh), Cc = f.P(US + o, VR + o, yw - o * k), D = f.P(UR - o, VR + o, yw - o * k);
        body.quad(A, B, Cc, D, C.yellow, f.N(0, k, 1));
        for (let u = UR; u < US + o; u += 0.25) body.quad(f.P(u, VB, yh), f.P(u, VR + o, yw - o * k), f.P(u, VR + o, yw - o * k + 0.03), f.P(u, VB, yh + 0.03), C.yellow.clone().multiplyScalar(0.85), f.N(0, 0, 1));
    }

    // ---- the hipped roof ----
    hipRoof(body, f, UN, US, VC, W, eave, ridge, 0.4, C.roof, C.soffit);
    // snow guard along the street side
    {
        const v = VC - W + 1.0, yy = eave + (1.0 - 0.4) * PITCH + 0.12;
        frameBox(body, f, UN + 1.2, US - 1.2, v - 0.02, v + 0.02, yy, yy + 0.2, C.roof);
    }
    frameBox(body, f, -2.4, -1.8, VC - 0.3, VC + 0.3, ridge - 1.0, ridge + 0.75, new Color('#7a3a2c'));
    for (const s of [-1, 1]) frameBox(body, f, UN - 0.4, US + 0.4, VC + s * (W + 0.4) - 0.07, VC + s * (W + 0.4) + 0.07, eave - 0.4 * PITCH - T - 0.12, eave - 0.4 * PITCH - T + 0.02, C.roof);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Handverksgatan 13';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;

    /** a ring of light brick round an arch: centre a, springing at ys, inner and outer radius */
    function archRing(w: TileWall, a: number, ys: number, r0: number, r1: number, rise: number, fill: Color) {
        const n = 10, k = rise / r0;
        for (let i = 0; i < n; i++) {
            const t0 = Math.PI - (i / n) * Math.PI, t1 = Math.PI - ((i + 1) / n) * Math.PI;
            const p = (r: number, t: number): V3 => w.at(a + r * Math.cos(t), ys + r * k * Math.sin(t), 0.05);
            body.quad(p(r0, t0), p(r0, t1), p(r1, t1), p(r1, t0), C.trim, w.n);
            // fill the wall between the arch and the opening below it
            body.quad(p(r0, t0), w.at(a + r0 * Math.cos(t0), ys, 0.03), w.at(a + r0 * Math.cos(t1), ys, 0.03), p(r0, t1), fill, w.n);
        }
    }
});

/** A roof hipped at both ends, ridge along u, centred at v = vc. */
function hipRoof(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, vc: number, W: number, eave: number, ridge: number, over: number, col: Color, under: Color) {
    const k = (ridge - eave) / W, ve = W + over, ye = eave - over * k;
    const p = (u: number, v: number, yy: number) => f.P(u, vc + v, yy);
    const ua = u0 - over, ub = u1 + over, r0 = u0 + W, r1 = u1 - W;
    const A = p(ua, -ve, ye), B = p(ub, -ve, ye), Cc = p(ub, ve, ye), D = p(ua, ve, ye), R0 = p(r0, 0, ridge), R1 = p(r1, 0, ridge);
    m.quad(A, B, R1, R0, col, f.N(0, -k, 1));
    m.quad(Cc, D, R0, R1, col, f.N(0, k, 1));
    m.tri(D, A, R0, col, f.N(-k, 0, 1));
    m.tri(B, Cc, R1, col, f.N(k, 0, 1));
    // underside
    m.quad(D, Cc, B, A, under, [0, -1, 0]);
    // fascia
    const dn = (q: V3): V3 => [q[0], q[1] - 0.2, q[2]];
    m.quad(A, B, dn(B), dn(A), col, f.N(0, -1, 0));
    m.quad(B, Cc, dn(Cc), dn(B), col, f.N(1, 0, 0));
    m.quad(Cc, D, dn(D), dn(Cc), col, f.N(0, 1, 0));
    m.quad(D, A, dn(A), dn(D), col, f.N(-1, 0, 0));
    // ridge and hip caps
    frameBox(m, f, r0, r1, vc - 0.08, vc + 0.08, ridge - 0.02, ridge + 0.06, col.clone().multiplyScalar(0.8));
}
