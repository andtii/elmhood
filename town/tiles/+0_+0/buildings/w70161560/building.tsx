// Kommunhuset, Stortorget 1 (OSM w70161560): Älmhult's town hall.
//   - The west wing faces the square (Södra Esplanaden): three storeys of ochre brick on a granite
//     plinth, eleven window bays, black lattice railings at the top-floor windows, and a hipped
//     dark roof with a copper-green eave band and three chimneys. The entrance is a light stone
//     portal over the middle three bays with two glazed doors and "KOMMUNHUS" on its lintel,
//     reached by wide granite steps, with a ramp and railings on the north side. An outdoor spiral
//     steel stair climbs the south gable.
//   - A glazed link in dark teal glass, with a rounded glass stair tower on its south side, joins
//     it to the east block.
//   - The east block: two brick storeys of closely set white windows under a dark grey mansard
//     storey with a band of windows and small dormers.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, cylinder, disc, downpipe, hipRoof, latticeRail, spiralStair, steps, wallMaker, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#a98a57'),
    stone: new Color('#d8d0bd'),
    granite: new Color('#8a8884'),
    white: new Color('#efeee9'),
    glass: new Color('#2f3a42'),
    roof: new Color('#4b5449'),
    copper: new Color('#5f9c80'),
    chimney: new Color('#3b3a38'),
    lattice: new Color('#1f2022'),
    door: new Color('#4e4536'),
    teal: new Color('#2e5a60'),
    mullion: new Color('#3b4448'),
    slate: new Color('#4a4f55'),
    steel: new Color('#c3c6c8'),
    pipe: new Color('#3f5a4e'),
};

// frame: u runs east, v south. West wing u ∈ [UW0, UW1], v ∈ [VN, VS]; east block u ∈ [UE0, UE1], v ∈ [VEN, VES]
const UW0 = -28.59, UW1 = -13.2, VN = -18.1, VS = 18.1;
const UE0 = -7.2, UE1 = 28.58, VEN = -6.63, VES = 12.97;
const PL = 0.9, F1 = 3.4, F = 3.1, WEAVE = PL + F1 + 2 * F + 0.45;      // west wing heights above the square
const EEAVE = PL + 2 * 3.1 + 0.3, MANS = 2.4;                          // east block

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UW0 - 3, 0);
    const low = Math.min(ground(UW0, VN), ground(UW0, VS), ground(UE1, VEN), ground(UE1, VES), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const { walls, wall } = wallMaker(body, f);
    const signs = new Signs();

    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.16 };
    const win3: WindowOptions = { ...win, sashes: 3, transom: 0.72 };
    const sill = (w: Parameters<typeof windowWithSill>[0], a: number, yy: number, wd: number, h: number, o = win) => windowWithSill(w, a, yy, wd, h, o, C.stone);

    // ================================ the west wing ================================
    const WW = (UW1 - UW0) / 2, UWC = (UW0 + UW1) / 2;
    const eave = y(WEAVE), ridge = eave + WW * 0.5, top = eave - 0.18;
    const front = wall(UW0, VN, -1, 0, VS - VN);                  // the square, a = 0 at the north end
    const south = wall(UW0, VS, 0, 1, UW1 - UW0);                 // a = 0 at the square
    const north = wall(UW1, VN, 0, -1, UW1 - UW0);                // a = 0 at the east corner
    const eastN = wall(UW1, -4.4, 1, 0, -4.4 - VN);               // the courtyard side north of the link
    const eastS = wall(UW1 - 1.45, VS, 1, 0, VS - 7.25);          // and south of it
    const wing = [front, south, north, eastN, eastS];
    for (const w of wing) {
        w.plain(0, w.len, y(PL), top, C.brick);
        w.plain(0, w.len, low, y(PL), C.granite);
        w.block(0, w.len, y(PL) - 0.04, y(PL) + 0.06, 0, 0.06, C.granite);
        w.block(0, w.len, top - 0.12, top, 0, 0.05, C.brick.clone().multiplyScalar(0.9));
    }
    const yG = y(PL + 0.75), y2 = y(PL + F1 + 0.8), y3 = y(PL + F1 + F + 0.65);
    const bay = front.len / 11, bc = (i: number) => (i + 0.5) * bay;
    for (let i = 0; i < 11; i++) {
        sill(front, bc(i), y2, 1.2, 1.5);
        sill(front, bc(i), y3, 1.2, 1.75);
        latticeRail(body, front, bc(i), y3, 1.3, 0.62, C.lattice, 0.12);
        if (i < 4 || i > 6) sill(front, bc(i), yG, 1.6, 1.85, win3);
        front.window(bc(i), y(PL - 0.7), 0.9, 0.42, { ...win, sashes: 1, casingW: 0.05 });
    }
    // the stone portal over the middle bays: two glazed doors, a glazed panel between, the name on the lintel
    {
        const p0 = bc(4) - 1.15, p1 = bc(6) + 1.15, yd = y(PL);
        for (const a of [bc(4), bc(6)]) front.door(a, yd, 1.5, 2.55, { colour: C.door, casing: C.door, glazed: 0.85, sash: C.door, crown: false });
        front.window(bc(5), yd + 0.35, 1.3, 2.2, { ...win, casing: C.door, sash: C.door, sashes: 1 });
        front.block(p0, p0 + 0.45, yd, yd + 3.55, 0, 0.28, C.stone);
        front.block(p1 - 0.45, p1, yd, yd + 3.55, 0, 0.28, C.stone);
        for (const a of [bc(4) + 0.75 + 0.05, bc(6) - 0.75 - 0.4]) front.block(a, a + 0.35, yd, yd + 2.9, 0, 0.2, C.stone);
        front.block(p0, p1, yd + 2.75, yd + 3.55, 0, 0.3, C.stone);
        front.block(p0 - 0.1, p1 + 0.1, yd + 3.55, yd + 3.68, 0, 0.36, C.stone);
        signs.add([front.at(bc(5) - 1.6, yd + 2.92, 0.31), front.at(bc(5) + 1.6, yd + 2.92, 0.31)], 0.48, { bg: null, fg: '#2a2622', font: 'Georgia, "Times New Roman", serif', weight: '600', spacing: 0.12, lines: [{ text: 'KOMMUNHUS' }] });
        // wide granite steps across the portal, a ramp with railings to the north
        const gs = ground(UW0 - 4, bc(5) + VN);
        steps(front, p0 - 2.2, p1 + 1.2, gs, yd - 0.02, C.granite, 0.36);
        const ra0 = bc(1) - 1.0, ra1 = p0 - 2.3, rd = 1.6;
        const P = (a: number, o: number, yy: number) => front.at(a, yy, o);
        body.quad(P(ra0, 0.02, gs + 0.02), P(ra1, 0.02, yd - 0.05), P(ra1, rd, yd - 0.05), P(ra0, rd, gs + 0.02), C.granite, f.N(0, 0, 1));
        front.block(ra0, ra1, low, gs, 0, rd, C.granite);
        for (const o of [rd - 0.05, rd + 0.9]) {
            for (let a = ra0; a <= ra1 + 1e-6; a += (ra1 - ra0) / 5) {
                const yy = gs + ((a - ra0) / (ra1 - ra0)) * (yd - gs);
                front.block(a - 0.025, a + 0.025, Math.min(yy, gs + 0.02), yy + 0.95, o - 0.025, o + 0.025, C.lattice);
            }
            body.quad(P(ra0, o, gs + 0.9), P(ra1, o, yd + 0.9), P(ra1, o, yd + 0.95), P(ra0, o, gs + 0.95), C.lattice, front.n);
        }
    }
    for (const a of [0.35, front.len - 0.35]) downpipe(front, a, low + 0.3, top, C.pipe);
    // the gables and the courtyard side
    for (const a of [3.4, 7.7]) for (const yy of [yG, y2, y3]) sill(south, a, yy, 1.2, 1.5);
    south.door(12.4, y(PL + F1 + F + 0.05), 0.9, 2.2, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
    south.window(12.4, y2, 0.9, 1.5, win);
    for (const a of [3.5, 7.7, 11.9]) for (const yy of [yG, y2, y3]) sill(north, a, yy, 1.2, 1.5);
    for (const w of [eastN, eastS]) for (let a = 1.6; a < w.len - 0.8; a += 3.29) for (const yy of [yG, y2, y3]) sill(w, a, yy, 1.2, 1.5);
    // the spiral stair at the south gable, up to a platform at the top-floor door
    {
        const su = UW1 - 2.8, sv = VS + 1.5, yt = y(PL + F1 + F);
        spiralStair(body, f, su, sv, 1.15, low + 0.3, yt, C.steel, 2.6, Math.PI);
        frameBox(body, f, su - 1.4, su + 1.2, VS, VS + 1.2, yt - 0.08, yt, C.steel);
        for (const [u0, u1, v0, v1] of [[su - 1.4, su + 1.2, VS + 1.15, VS + 1.2], [su - 1.4, su - 1.35, VS, VS + 1.2]] as const) frameBox(body, f, u0, u1, v0, v1, yt, yt + 1.0, C.steel);
    }
    hipRoof(body, f.sub(UWC, 0, Math.PI / 2), { u0: VN, u1: VS, W: WW, eave, ridge, over: 0.55, thick: 0.18, colour: C.roof, under: C.white, fascia: C.copper });
    // copper gutters round the eave, chimneys and a roof light
    {
        const ye = eave - 0.55 * 0.5 - 0.2, o = 0.6;
        frameBox(body, f, UW0 - o, UW1 + o, VN - o, VN - o + 0.14, ye - 0.14, ye + 0.02, C.copper);
        frameBox(body, f, UW0 - o, UW1 + o, VS + o - 0.14, VS + o, ye - 0.14, ye + 0.02, C.copper);
        frameBox(body, f, UW0 - o, UW0 - o + 0.14, VN - o, VS + o, ye - 0.14, ye + 0.02, C.copper);
        frameBox(body, f, UW1 + o - 0.14, UW1 + o, VN - o, VS + o, ye - 0.14, ye + 0.02, C.copper);
    }
    for (const v of [-11, 0, 11]) frameBox(body, f, UWC - 1.0, UWC - 0.1, v - 0.5, v + 0.5, ridge - 1.6, ridge + 0.9, C.chimney);
    frameBox(body, f, UW0 + 3.2, UW0 + 4.2, -0.5, 0.5, eave + 1.3, eave + 1.45, C.white);

    // ================================ the glazed link ================================
    {
        const lu0 = UW1, lu1 = UE0, lv0 = -4.4, lv1 = 9.6, lt = y(WEAVE - 1.0);
        const lS = wall(lu0, lv1, 0, 1, lu1 - lu0), lN = wall(lu1, lv0, 0, -1, lu1 - lu0);
        for (const w of [lS, lN]) {
            w.plain(0, w.len, low, lt, C.teal);
            for (let a = 0; a <= w.len + 1e-6; a += w.len / 4) w.block(a - 0.05, a + 0.05, low, lt, 0, 0.08, C.mullion);
            for (const yy of [y(PL), y(PL + F1), y(PL + F1 + F)]) w.block(0, w.len, yy - 0.08, yy + 0.08, 0, 0.08, C.mullion);
            w.block(0, w.len, lt - 0.3, lt, 0, 0.1, C.mullion);
        }
        lS.door(lS.len / 2 + 1.2, y(PL), 1.8, 2.3, { colour: C.mullion, casing: C.mullion, glazed: 0.9, sash: C.mullion, crown: false });
        frameBox(body, f, lu0, lu1, lv0, lv1, lt - 0.12, lt, C.mullion);
        // the rounded glass stair tower on its south side
        const tu = (lu0 + lu1) / 2 - 0.6, tv = lv1, tr = 2.6, th = y(WEAVE - 0.4);
        cylinder(body, f, tu, tv, tr, low, th, -0.05, Math.PI + 0.05, C.teal, 18);
        for (let i = 0; i <= 8; i++) {
            const a = (i / 8) * Math.PI, cu = tu + (tr + 0.03) * Math.cos(a), cv = tv + (tr + 0.03) * Math.sin(a);
            frameBox(body, f, cu - 0.05, cu + 0.05, cv - 0.05, cv + 0.05, low, th, C.mullion);
        }
        for (const yy of [y(PL + 1.9), y(PL + F1 + 1.6), y(PL + F1 + F + 1.6)]) cylinder(body, f, tu, tv, tr + 0.04, yy - 0.06, yy + 0.06, -0.05, Math.PI + 0.05, C.mullion, 18);
        disc(body, f, tu, tv, tr + 0.15, th, -0.05, Math.PI + 0.05, C.mullion, 18);
    }

    // ================================ the east block ================================
    {
        const t1 = y(EEAVE), sideN = wall(UE1, VEN, 0, -1, UE1 - UE0), sideS = wall(UE0, VES, 0, 1, UE1 - UE0), endE = wall(UE1, VES, 1, 0, VES - VEN);
        const blk = [sideN, sideS, endE];
        for (const w of blk) {
            w.plain(0, w.len, y(PL), t1, C.brick);
            w.plain(0, w.len, low, y(PL), C.granite);
            w.block(0, w.len, t1 - 0.25, t1, 0, 0.06, C.white);
        }
        for (const w of [sideN, sideS]) {
            for (let a = 1.3; a < w.len - 0.8; a += 1.85) {
                sill(w, a, y(PL + 0.8), 1.2, 1.4);
                sill(w, a, y(PL + 3.1 + 0.8), 1.2, 1.4);
            }
        }
        for (let a = 1.6; a < endE.len - 0.8; a += 2.4) { sill(endE, a, y(PL + 0.8), 1.2, 1.4); sill(endE, a, y(PL + 3.1 + 0.8), 1.2, 1.4); }
        // three round windows low on the south side, near the east end
        for (const a of [3.0, 4.2, 5.4]) {
            const n = 12, r = 0.3, yc = y(PL + 0.3), A = (t: number, k: number, o: number) => sideS.at(a + k * Math.cos(t), yc + k * Math.sin(t), o);
            for (let i = 0; i < n; i++) {
                const t0 = (i / n) * Math.PI * 2, t2 = ((i + 1) / n) * Math.PI * 2;
                body.tri(A(0, 0, 0.01), A(t0, r, 0.01), A(t2, r, 0.01), C.glass, sideS.n);
                body.quad(A(t0, r, 0.02), A(t2, r, 0.02), A(t2, r + 0.08, 0.02), A(t0, r + 0.08, 0.02), C.white, sideS.n);
            }
        }
        // the mansard storey: a dark apron, a set-back wall with a band of windows, a low hipped top
        const inset = 0.7, ym = t1 + MANS, uA = UE0 + 0.01;
        const mN = wall(UE1 - inset, VEN + inset, 0, -1, UE1 - uA - inset), mS = wall(uA, VES - inset, 0, 1, UE1 - uA - inset), mE = wall(UE1 - inset, VES - inset, 1, 0, VES - VEN - 2 * inset);
        for (const w of [mN, mS, mE]) w.plain(0, w.len, t1 + 0.5, ym, C.slate);
        for (const w of [mN, mS]) for (let a = 1.3; a < w.len - 0.8; a += 1.85) w.window(a, t1 + 0.85, 1.1, 1.15, win);
        for (let a = 1.6; a < mE.len - 0.8; a += 2.4) mE.window(a, t1 + 0.85, 1.1, 1.15, win);
        // the apron from the brick eave up to the set-back wall
        const P = (u: number, v: number, yy: number) => f.P(u, v, yy);
        const ap = (a: [number, number], b: [number, number], c: [number, number], d: [number, number], n: [number, number]) => body.quad(P(a[0], a[1], t1), P(b[0], b[1], t1), P(c[0], c[1], t1 + 0.5), P(d[0], d[1], t1 + 0.5), C.slate, f.N(n[0], n[1], 1));
        ap([UE1 + 0.15, VEN - 0.15], [uA, VEN - 0.15], [uA, VEN + inset], [UE1 - inset, VEN + inset], [0, -1]);
        ap([uA, VES + 0.15], [UE1 + 0.15, VES + 0.15], [UE1 - inset, VES - inset], [uA, VES - inset], [0, 1]);
        ap([UE1 + 0.15, VES + 0.15], [UE1 + 0.15, VEN - 0.15], [UE1 - inset, VEN + inset], [UE1 - inset, VES - inset], [1, 0]);
        const MW = (VES - VEN) / 2 - inset, MC = (VES + VEN) / 2;
        hipRoof(body, f.sub(0, MC, 0), { u0: uA, u1: UE1 - inset, W: MW, eave: ym + 0.15, ridge: ym + 0.15 + MW * 0.12, over: 0.3, thick: 0.15, colour: C.slate, under: C.white, fascia: C.white });
        // small dormers in the top slope
        for (const side of [-1, 1]) for (let u = uA + 4; u < UE1 - 4; u += 6) {
            const vv = MC + side * (MW - 1.4), yb = ym + 0.15 + 1.4 * 0.12;
            frameBox(body, f, u - 0.55, u + 0.55, vv - 0.4, vv + 0.4, yb - 0.3, yb + 0.6, C.slate);
            const dw = wall(u - side * 0.45, vv + side * 0.4, 0, side, 0.9);
            dw.plain(0, 0.9, yb - 0.3, yb + 0.6, C.slate);
            dw.window(0.45, yb - 0.15, 0.6, 0.6, { ...win, sashes: 1 });
        }
        for (const a of [0.3, sideS.len - 0.3]) { downpipe(sideS, a, low + 0.3, t1, C.pipe); downpipe(sideN, a, low + 0.3, t1, C.pipe); }
        sideN.door(9.0, y(PL), 1.2, 2.3, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
        steps(sideN, 8.2, 9.8, ground(UE0 + 9, VEN - 1), y(PL - 0.02), C.granite);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Kommunhuset';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
