// Eriksgatan 18 (OSM w555555376): a red brick villa from the 1910s on the east side of Eriksgatan.
//   - A tall grey concrete plinth with grid basement windows, and a tall ground floor.
//   - A steep roof of dark red pantiles along the street, with flared eaves and red-brown gutters
//     and downpipes.
//   - On the street front, a brick cross gable with pale stone coping, a narrow–wide–narrow triple
//     window on both floors and a round oculus near the apex. South of it are a large ground-floor
//     window and a tile-hung dormer.
//   - In the south gable, a round-arched entrance door and two narrow arched windows, with an oculus
//     at the top.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';

const C = {
    brick: new Color('#94422f'),
    plinth: new Color('#959590'),
    stone: new Color('#cdbf9e'),
    white: new Color('#f1f0eb'),
    roof: new Color('#8a3d2b'),
    soffit: new Color('#7a3a2a'),
    copper: new Color('#9c4b33'),
    glass: new Color('#34404b'),
    grid: new Color('#e9e7e1'),
    door: new Color('#5a4030'),
};

// frame: u runs south along Eriksgatan, v west (v = VS is the street wall)
const UN = -8.18, US = 8.19, VS = 6.52, VB = -6.52;
const PL = 0.9, F2 = 3.9, EAVE = 5.2, PITCH = 0.62, T = 0.14, FLARE = 0.75;
const GA0 = 2.2, GA1 = 9.0, GSH = 5.8, GPITCH = 1.0;          // the cross gable along the street (a from the north)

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
    const GW = (GA1 - GA0) / 2, uG = UN + (GA0 + GA1) / 2, gEave = y(GSH), gRidge = gEave + GW * GPITCH;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: 0.25, sashes: 2, crown: false, recess: 0.2 };
    const one: WindowOptions = { ...win, sashes: 1 };
    const cellar: WindowOptions = { casing: C.white, sash: C.grid, casingW: 0.06, transom: 0.5, sashes: 4, crown: false, recess: 0.08 };
    /** a window with a brick soldier-course head and a sloping sill */
    const brickWin = (w: TileWall, a: number, yy: number, wd: number, h: number, o: WindowOptions = win) => {
        w.window(a, yy, wd, h, o);
        w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, yy + h, yy + h + 0.24, 0, 0.03, C.brick.clone().multiplyScalar(0.9));
        w.block(a - wd / 2 - 0.06, a + wd / 2 + 0.06, yy - 0.07, yy, -0.02, 0.09, C.white);
    };
    const triple = (w: TileWall, a: number, yy: number, h: number, recess = 0.2) => {
        brickWin(w, a - 1.15, yy, 0.5, h, { ...one, recess }); brickWin(w, a, yy, 1.3, h, { ...win, recess }); brickWin(w, a + 1.15, yy, 0.5, h, { ...one, recess });
    };
    /** a round window with a stone ring */
    const oculus = (w: TileWall, a: number, yc: number, r: number) => {
        const n = 16;
        for (let i = 0; i < n; i++) {
            const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
            const p = (k: number, t: number, o: number): V3 => w.at(a + r * k * Math.cos(t), yc + r * k * Math.sin(t), o);
            body.tri(p(0, 0, 0.005), p(1, t0, 0.005), p(1, t1, 0.005), C.glass, w.n);
            body.quad(p(1, t0, 0.03), p(1, t1, 0.03), p(1.35, t1, 0.03), p(1.35, t0, 0.03), C.stone, w.n);
        }
        w.block(a - 0.02, a + 0.02, yc - r, yc + r, 0.01, 0.04, C.white);
        w.block(a - r, a + r, yc - 0.02, yc + 0.02, 0.01, 0.04, C.white);
    };
    /** pale stone coping along a gable's rakes from its shoulders to the apex */
    const coping = (w: TileWall, a0: number, a1: number, yS: number, yA: number) => {
        const ac = (a0 + a1) / 2;
        for (const [p, q] of [[a0 - 0.15, ac], [a1 + 0.15, ac]] as const) {
            const A = w.at(p, yS + 0.05, 0.08), B = w.at(q, yA + 0.15, 0.08);
            body.quad(A, B, [B[0], B[1] - 0.28, B[2]], [A[0], A[1] - 0.28, A[2]], C.stone, w.n);
        }
        for (const s of [a0 - 0.25, a1 - 0.25]) w.block(s, s + 0.5, yS - 0.3, yS + 0.08, 0, 0.18, C.stone);
    };

    const street = wall(UN, VS, 0, 1, US - UN);    // a = 0 at the north end (left, seen from the street)
    const back = wall(US, VB, 0, -1, US - UN);     // a = 0 at the south end
    const north = wall(UN, VB, -1, 0, VS - VB);    // a = 0 at the back corner
    const south = wall(US, VS, 1, 0, VS - VB);     // a = 0 at the street corner
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.brick); w.plain(0, w.len, low, y(0), C.plinth); w.block(0, w.len, y(-0.08), y(0.04), 0, 0.06, C.plinth); }
    for (const w of [north, south]) {
        body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.brick, w.n);
        coping(w, 0, w.len, top, ridge - T);
        oculus(w, w.len / 2, ridge - 1.4, 0.32);
    }

    // ---- the street front ----
    // the cross gable: the street wall continues up into it
    {
        const gw = wall(UN + GA0, VS, 0, 1, GA1 - GA0);
        gw.plain(0, gw.len, top, gEave, C.brick);
        body.tri(gw.at(0, gEave), gw.at(gw.len, gEave), gw.at(GW, gRidge - T), C.brick, gw.n);
        coping(gw, 0, gw.len, gEave, gRidge - T);
        oculus(gw, GW, gRidge - 1.0, 0.3);
        triple(gw, GW, y(F2 + 0.85), 1.45, 0.025);   // shallow: the main roof slab runs just behind this wall
        gableRoof(body, f.sub(uG, VS / 2, Math.PI / 2), { u0: -VS / 2, u1: VS / 2, W: GW, eave: gEave, ridge: gRidge, over: 0.15, gableOver: [0, 0.1], thick: T, colour: C.roof, under: C.soffit, fascia: C.roof });
    }
    triple(street, (GA0 + GA1) / 2, y(1.2), 2.0);
    brickWin(street, 0.95, y(1.2), 1.0, 2.0, one);
    brickWin(street, 11.1, y(1.2), 1.8, 2.0);
    for (const a of [0.6, 5.1, 11.4]) street.window(a, y(-0.75), 1.0, 0.55, cellar);
    street.block(street.len - 0.15, street.len - 0.05, low + 0.3, top - 0.1, 0.1, 0.2, C.copper);
    // the tile-hung dormer south of the gable
    {
        const ud = UN + 12.6, hw = 1.0, vf = VS - 0.75, yb = eave + 0.75 * PITCH - 0.05, yt = y(EAVE + 1.75);
        const dorm = wall(ud - hw, vf, 0, 1, 2 * hw);
        dorm.plain(0, dorm.len, yb, yt, C.roof);
        dorm.window(hw, yb + 0.15, 1.0, 1.15, { ...win, sashes: 2, transom: null });
        const back0 = vf - (yt - yb) / PITCH - 0.2;
        for (const [u, n] of [[ud - hw, -1], [ud + hw, 1]] as const) {
            const P = (v: number, yy: number) => f.P(u, v, yy);
            body.tri(P(vf, yb), P(vf, yt), P(back0, yt), C.roof, f.N(n, 0, 0));
            body.tri(P(back0, yt), P(vf, yt), P(vf, yb), C.roof, f.N(-n, 0, 0));
        }
        gableRoof(body, f.sub(ud, (vf + back0) / 2, Math.PI / 2), { u0: -(vf - back0) / 2, u1: (vf - back0) / 2, W: hw, eave: yt, ridge: yt + hw * 0.9, over: 0.15, gableOver: [0, 0.2], thick: T, colour: C.roof, under: C.soffit, fascia: C.roof });
    }

    // ---- the south gable: the round-arched entrance, narrow arched windows; the north gable and the back ----
    {
        const yd = y(0);
        const gd = ground(US + 1.2, VS - 3.3);
        south.door(3.3, yd, 1.0, 1.9, { colour: C.door, casing: C.white, glazed: 0.3, sash: C.white, crown: false });
        arch(south, 3.3, yd + 1.9, 0.5, C.door);
        const n = Math.max(1, Math.round((yd - gd) / 0.17));
        for (let i = 0; i < n; i++) south.block(2.5, 4.1, gd, yd - (i * (yd - gd)) / n, 0, 1.1 - i * (0.8 / n), C.plinth);
        for (const a of [5.9, 7.0]) { south.window(a, y(1.4), 0.4, 1.4, one); arch(south, a, y(2.8), 0.2, C.glass); }
        brickWin(south, 10.2, y(1.2), 1.2, 2.0);
        for (const a of [4.6, 8.4]) brickWin(south, a, y(F2 + 0.85), 0.9, 1.3, one);
    }
    for (const a of [3.4, 9.6]) { brickWin(north, a, y(1.2), 1.2, 2.0); brickWin(north, a, y(F2 + 0.85), 0.9, 1.3, one); }
    for (const a of [2.6, 7.0, 13.4]) brickWin(back, a, y(1.2), 1.2, 2.0);

    // ---- the main roof with flared eaves ----
    gableRoof(body, f.sub(0, 0, 0), { u0: UN, u1: US, W, eave, ridge, over: -0.03, gableOver: [0.35, 0.35], thick: T, colour: C.roof, under: C.soffit, fascia: C.roof });
    for (const s of [-1, 1]) {
        const v0 = s * W, v1 = s * (W + FLARE), y1 = eave - FLARE * 0.3;
        const spans: [number, number][] = s > 0 ? [[UN - 0.35, UN + GA0 - 0.1], [UN + GA1 + 0.1, US + 0.35]] : [[UN - 0.35, US + 0.35]];
        for (const [u0, u1] of spans) {
            body.quad(f.P(u0, v0, eave + 0.01), f.P(u1, v0, eave + 0.01), f.P(u1, v1, y1), f.P(u0, v1, y1), C.roof, f.N(0, s * 0.3, 1));
            body.quad(f.P(u1, v1, y1 - 0.08), f.P(u1, v0, top - 0.05), f.P(u0, v0, top - 0.05), f.P(u0, v1, y1 - 0.08), C.soffit, [0, -1, 0]);
            frameBox(body, f, u0, u1, v1 - 0.07, v1 + 0.07, y1 - 0.16, y1, C.copper);
        }
    }
    frameBox(body, f, 2.2, 2.8, -1.3, -0.7, ridge - 1.2, ridge + 0.7, C.brick);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 18';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;

    /** a semicircular head over an opening, with a brick ring */
    function arch(w: TileWall, a: number, ys: number, r: number, fill: Color) {
        const n = 10;
        for (let i = 0; i < n; i++) {
            const t0 = Math.PI - (i / n) * Math.PI, t1 = Math.PI - ((i + 1) / n) * Math.PI;
            const p = (k: number, t: number, o: number): V3 => w.at(a + k * Math.cos(t), ys + k * Math.sin(t), o);
            body.tri(p(0, 0, 0.01), p(r, t0, 0.01), p(r, t1, 0.01), fill, w.n);
            body.quad(p(r, t0, 0.03), p(r, t1, 0.03), p(r + 0.2, t1, 0.03), p(r + 0.2, t0, 0.03), C.brick.clone().multiplyScalar(0.88), w.n);
        }
    }
});
