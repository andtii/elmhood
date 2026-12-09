// Eriksgatan 17 (OSM w555555365): a red brick house from around 1900 on the west side of Eriksgatan,
// north of Pingstkyrkan.
//   - The street block has a tall ground floor with six windows in light brick surrounds with
//     stepped quoins, on a tall grey-green rendered plinth with basement windows.
//   - The roof is a dark corrugated mansard. A brick cross gable runs through the whole depth over
//     the middle, with pale stone coping, two attic windows on the street and a gable at the back.
//   - Behind it, along the north, a lower brick wing runs west.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    brick: new Color('#b35a3f'),
    trim: new Color('#c9c0a8'),
    plinth: new Color('#a9b8ae'),
    white: new Color('#f1f0eb'),
    roof: new Color('#2d3532'),
    soffit: new Color('#3a413e'),
    pipe: new Color('#2a2c2e'),
    basement: new Color('#d8c48a'),
    door: new Color('#4b3a2c'),
};

// frame: u runs east (towards Eriksgatan), v south (u = UF is the street front)
const UB = 6.72, UF = 15.96, VN = -8.02, VS = 10.58;            // the street block
const PL = 1.2, EAVE = 4.7, KNEE = 2.4, TOPR = 1.1, INSET = 0.55, T = 0.14;
const GA0 = 5.6, GA1 = 12.9;                                     // the cross gable along the street (a from the south)

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const gs = ground(UF + 1.5, 0);
    const z0 = gs + PL;
    const low = Math.min(ground(UF, VN), ground(UF, VS), ground(UB, VS), ground(-15.9, -10.5), gs) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (UF - UB) / 2, UC = (UF + UB) / 2, eave = y(EAVE), top = eave - T, knee = y(EAVE + KNEE), ridge = knee + TOPR;
    const GW = (GA1 - GA0) / 2, gVC = VS - (GA0 + GA1) / 2, gRidge = knee + GW * 0.72;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: 0.28, sashes: 2, crown: false, recess: 0.18 };
    const cellar: WindowOptions = { casing: C.white, sash: C.basement, casingW: 0.06, transom: null, sashes: 2, crown: false, recess: 0.08 };
    /** a window in a light brick surround with stepped quoins */
    const framed = (w: TileWall, a: number, yy: number, wd: number, h: number, o: WindowOptions = win) => {
        w.window(a, yy, wd, h, o);
        const s = 0.22;
        w.block(a - wd / 2 - s, a + wd / 2 + s, yy + h, yy + h + 0.22, 0, 0.05, C.trim);
        w.block(a - wd / 2 - s, a + wd / 2 + s, yy - 0.14, yy, 0, 0.08, C.trim);
        for (const side of [-1, 1]) {
            const e = a + side * (wd / 2);
            for (let i = 0, yb = yy; yb < yy + h - 0.05; i++, yb += 0.3) {
                const wide = i % 2 === 0 ? s : s * 0.55;
                w.block(side < 0 ? e - wide : e, side < 0 ? e : e + wide, yb, Math.min(yb + 0.28, yy + h), 0, 0.04, C.trim);
            }
        }
    };
    const band = (w: TileWall, a0: number, a1: number, yy: number, h = 0.16, o = 0.07) => w.block(a0, a1, yy, yy + h, 0, o, C.trim);

    // ---- the street block ----
    const street = wall(UF, VS, 1, 0, VS - VN);     // a = 0 at the south end (left, seen from the street)
    const back = wall(UB, VN, -1, 0, VS - VN);      // a = 0 at the north end
    const north = wall(UF, VN, 0, -1, UF - UB);     // a = 0 at the street corner
    const south = wall(UB, VS, 0, 1, UF - UB);      // a = 0 at the back corner
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.brick); w.plain(0, w.len, low, y(0), C.plinth); band(w, 0, w.len, y(-0.12), 0.14, 0.06); band(w, 0, w.len, top - 0.3, 0.3, 0.12); }
    // the gable ends in the mansard profile
    for (const w of [north, south]) {
        const L = w.len, P = (a: number, yy: number) => w.at(a, yy);
        body.tri(P(0, top), P(L, top), P(INSET, knee), C.brick, w.n);
        body.tri(P(INSET, knee), P(L, top), P(L - INSET, knee), C.brick, w.n);
        body.tri(P(INSET, knee), P(L - INSET, knee), P(L / 2, ridge - T), C.brick, w.n);
        framed(w, 2.2, y(1.4), 1.15, 1.8); framed(w, L - 2.2, y(1.4), 1.15, 1.8);
        for (const d of [-1.3, 1.3]) framed(w, L / 2 + d, y(EAVE + 0.35), 0.85, 1.35, { ...win, transom: null });
    }
    // the street front: six windows, three basement windows, downpipes, the house number
    for (let i = 0; i < 6; i++) framed(street, 1.5 + i * 3.1, y(1.4), 1.2, 1.8);
    for (const a of [1.5, 7.7, 13.9]) street.window(a, y(-0.95), 0.85, 0.5, cellar);
    for (const a of [0.12, street.len - 0.12]) street.block(a - 0.05, a + 0.05, low + 0.3, top - 0.1, 0.12, 0.22, C.pipe);
    signs.add([street.at(4.55, y(3.55), 0.03), street.at(4.85, y(3.55), 0.03)], 0.22, { bg: '#1e2a44', fg: '#ffffff', weight: '700', lines: [{ text: '17' }] });
    // the back: windows and a door into the yard
    for (const a of [9.8, 12.9, 16.2]) framed(back, a, y(1.4), 1.15, 1.8);
    back.door(6.6, ground(UB - 1, VN + 6.6) + 0.05, 1.0, 2.3, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.white, crown: false });

    // ---- the cross gable through the whole depth ----
    for (const w0 of [street, back]) {
        const gw = wall(w0 === street ? UF : UB, w0 === street ? VS - GA0 : VS - GA1, w0 === street ? 1 : -1, 0, GA1 - GA0);
        gw.plain(0, gw.len, top, knee, C.brick);
        body.tri(gw.at(0, knee), gw.at(gw.len, knee), gw.at(GW, gRidge - T), C.brick, gw.n);
        for (const d of [-1.55, 1.55]) framed(gw, GW + d, y(EAVE + 0.35), 0.9, 1.45, { ...win, transom: null });
        // pale coping along the rakes and the shoulder blocks
        for (const s of [-1, 1]) {
            const A = gw.at(GW + s * (GW + 0.25), knee - 0.05, 0.1), B = gw.at(GW, gRidge + 0.08, 0.1);
            body.quad(A, B, [B[0], B[1] - 0.3, B[2]], [A[0], A[1] - 0.3, A[2]], C.trim, gw.n);
            gw.block(s < 0 ? -0.25 : gw.len - 0.15, s < 0 ? 0.15 : gw.len + 0.25, knee - 0.35, knee + 0.05, 0, 0.2, C.trim);
        }
        gw.block(0, gw.len, knee - 0.45, knee - 0.3, 0, 0.1, C.trim);
        // cheeks where the mansard's lower face slopes back behind the gable's sides
        for (const v of [VS - GA0, VS - GA1]) {
            const uO = w0 === street ? UF : UB, uI = w0 === street ? UF - INSET - 0.05 : UB + INSET + 0.05;
            const n: V3 = f.N(0, v === VS - GA0 ? 1 : -1, 0);
            body.tri(f.P(uO, v, top), f.P(uO, v, knee), f.P(uI, v, knee), C.brick, n);
            body.tri(f.P(uI, v, knee), f.P(uO, v, knee), f.P(uO, v, top), C.brick, [-n[0], 0, -n[2]]);
        }
    }
    gableRoof(body, f.sub(UC, gVC, 0), { u0: UB - UC, u1: UF - UC, W: GW, eave: knee, ridge: gRidge, over: 0.25, gableOver: [0.35, 0.35], thick: T, colour: C.roof, under: C.soffit, fascia: C.roof });

    // ---- the mansard roof over the street block, ridge along the street ----
    {
        const o = 0.3, k1 = KNEE / INSET, ye = eave - o * k1 * 0.12;
        const vA = VN - 0.25, vB = VS + 0.25;
        for (const s of [-1, 1]) {
            const uE = UC + s * (W + o), uK = UC + s * (W - INSET);
            const n1 = f.N(s * k1, 0, 1), n2 = f.N(s * (TOPR / (W - INSET)), 0, 1);
            const P = f.P;
            // the lower face, gutter and soffit stop either side of the cross gable
            const spans: [number, number][] = [[vA, VS - GA1], [VS - GA0, vB]];
            for (const [v0, v1] of spans) {
                body.quad(P(uE, v1, ye), P(uE, v0, ye), P(uK, v0, knee), P(uK, v1, knee), C.roof, n1);
                for (let v = v0 + 0.15; v < v1 - 0.05; v += 0.3) body.quad(P(uE + s * 0.01, v, ye + 0.01), P(uE + s * 0.01, v + 0.05, ye + 0.01), P(uK + s * 0.01, v + 0.05, knee + 0.01), P(uK + s * 0.01, v, knee + 0.01), C.soffit, n1);
                body.quad(P(uE, v0, ye - 0.05), P(uE, v1, ye - 0.05), P(UC + s * W, v1, top), P(UC + s * W, v0, top), C.soffit, [0, -1, 0]);
                frameBox(body, f, uE - 0.07, uE + 0.07, v0, v1, ye - 0.15, ye, C.pipe);
            }
            body.quad(P(uK, vB, knee), P(uK, vA, knee), P(UC, vA, ridge), P(UC, vB, ridge), C.roof, n2);
        }
        // the mansard's end faces over the gables
        for (const [v, sn] of [[vA, -1], [vB, 1]] as const) {
            const P = (u: number, yy: number) => f.P(u, v, yy);
            const n = f.N(0, sn, 0);
            body.quad(P(UC - W - o, ye), P(UC - W + INSET, knee), P(UC - W + INSET, knee + 0.12), P(UC - W - o, ye + 0.12), C.roof, n);
            body.quad(P(UC + W - INSET, knee), P(UC + W + o, ye), P(UC + W + o, ye + 0.12), P(UC + W - INSET, knee + 0.12), C.roof, n);
        }
    }
    frameBox(body, f, UC - 0.3, UC + 0.3, -5.6, -5.0, ridge - 0.8, ridge + 0.8, C.brick);

    // ---- the lower wing to the west along the north ----
    {
        const yw = y(3.4), WW = (10.56 - 4.29) / 2, VW = -(10.56 + 4.29) / 2, wr = yw + WW * 0.55;
        const n = wall(-2.96, -10.56, 0, -1, 12.99);   // north side, a = 0 at its east end
        const s = wall(-15.97, -4.29, 0, 1, 12.99);    // south side, a = 0 at the west end
        const e = wall(-15.97, -10.56, -1, 0, 6.27);   // west gable, a = 0 at the north corner
        const cN = wall(UB, VN, 0, -1, UB + 2.96);     // the link's north side, flush with the street block
        const cS = wall(-2.96, -4.29, 0, 1, UB + 2.96);
        const cE = wall(-2.96, -8.0, 1, 0, 2.56);     // the wing's short east end beside the link
        for (const w of [n, s, e, cN, cS, cE]) { w.plain(0, w.len, y(0), yw, C.brick); w.plain(0, w.len, low, y(0), C.plinth); band(w, 0, w.len, yw - 0.25, 0.25, 0.1); }
        body.tri(e.at(0, yw), e.at(e.len, yw), e.at(e.len / 2, wr), C.brick, e.n);
        for (const a of [2.2, 5.4, 8.6, 11.4]) { framed(n, a, y(1.0), 1.0, 1.5); framed(s, a, y(1.0), 1.0, 1.5); }
        framed(e, e.len / 2, y(1.0), 1.0, 1.5);
        for (const a of [2.5, 6.5]) framed(cS, a, y(1.0), 1.0, 1.5);
        s.door(12.0, ground(-4.0, -3.3) + 0.05, 0.95, 2.1, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
        gableRoof(body, f.sub(-9.465, VW, 0), { u0: -6.5, u1: 6.5 + 0.2, W: WW, eave: yw, ridge: wr, over: 0.35, gableOver: [0.3, 0], thick: T, colour: C.roof, under: C.soffit, fascia: C.roof });
        frameBox(body, f, -2.96, UB, -8.25, -4.05, yw, yw + 0.25, C.roof);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 17';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
