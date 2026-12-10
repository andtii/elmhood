// IKEA Museum, IKEAgatan 5 (OSM w343319385): IKEA's first shop, from 1958, put back as it was in
// 2016. A long white box on a dark ground floor. Along its west front runs a raised gallery behind
// a white parapet, with V-shaped pillars carrying the wall above, and a white stair comes down
// from it to the square. North of the stair the ground floor is glass, set back behind more V
// pillars: the way in. A thin band of windows and the sign sit high on the north end. See refs.md.
//
// You can climb the stair and walk the gallery: collider() follows the same shapes.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Signs, createBuildingMaterial, flatRoof, frameBox, recess, steps, wallMaker, type GenBuilding, type V3, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { ikeaLogo } from '../../ikea.ts';

const C = {
    white: new Color('#ecebe6'),
    parapet: new Color('#f1f0ec'),
    dark: new Color('#2e3134'),
    panel: new Color('#26292c'),
    frame: new Color('#1d1f21'),
    floor: new Color('#8d8b86'),
    roof: new Color('#6d7072'),
    steel: new Color('#3a3d40'),
};

// Frame: u runs south, v west. The footprint (u, v): its north end is not quite square.
const N = -43.1, S = 43.5, W = 9.4, E = -9.4;
const RING: [number, number][] = [[N, W], [-43.5, -7.4], [37.3, E], [S, E], [S, W]];
/** heights above the building's base (the ground is about 1.3 m below it) */
const LOW = -2.2, TOP = 7.3, GROUND = -1.32, FLOOR = 1.15, PARAPET = 2.3, SOFFIT = 4.0;
/** along the west front, metres from the north end: the glass ground floor, the stair, the gallery */
const GLASS: [number, number] = [0.5, 24], FOOT = 25, LAND: [number, number] = [30.2, 32], GAL: [number, number] = [30.2, 86.2];
const DEEP = 2.2, OUT = 1.6;

const ribbon: WindowOptions = { casing: C.frame, casingW: 0.05, sash: C.frame, sashes: 4, transom: null, crown: false, recess: 0.15 };

/** A V-shaped pillar on wall w: two legs from one foot at (a, y0), spreading to `spread` apart at y1. */
function vee(m: MeshBuilder, w: Wall, a: number, y0: number, y1: number, spread: number, out: number) {
    const thick = 0.3, foot = 0.22, head = 0.34;
    for (const s of [-1, 1]) {
        const A0 = a + s * 0.02 - foot * (s < 0 ? 1 : 0), B0 = A0 + foot;
        const A1 = a + s * (spread / 2) - head / 2, B1 = A1 + head;
        const P = (x: number, y: number, o: number): V3 => w.at(x, y, o);
        for (const [o, n] of [[out, 1], [out - thick, -1]] as const)
            m.quad(P(A0, y0, o), P(B0, y0, o), P(B1, y1, o), P(A1, y1, o), C.parapet, [w.n[0] * n, 0, w.n[2] * n]);
        for (const [x0, x1, k] of [[A0, A1, -1], [B0, B1, 1]] as const)
            m.quad(P(x0, y0, out), P(x0, y0, out - thick), P(x1, y1, out - thick), P(x1, y1, out), C.parapet, w.f.N(w.tu * k, w.tv * k, 0));
    }
}

/** What you bump into and stand on. The ground floor, the room behind the gallery, stair and parapet. */
export function collider(gen: GenBuilding) {
    const f = LocalFrame.of(gen), m = new MeshBuilder();
    const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => frameBox(m, f, u0, u1, v0, v1, y0, y1, C.white);
    const g0 = N + GAL[0], g1 = N + GAL[1];
    box(-43.4, S, E, W, LOW, FLOOR);
    box(-43.4, g0, E, W, FLOOR, TOP);
    box(g0, S, E, W - DEEP, FLOOR, TOP);
    box(g1, S, W - DEEP, W, FLOOR, TOP);
    box(g0, g1, W - DEEP, W, SOFFIT, TOP);
    box(N + LAND[1], g1, W - 0.2, W, FLOOR, PARAPET);
    // the stair: a ramp, the landing, and the wall beside them
    const u0 = N + FOOT, u1 = N + LAND[0], u2 = N + LAND[1], p = f.P, slope = f.N(-1, 0, 1);
    m.quad(p(u0, W, GROUND), p(u1, W, FLOOR), p(u1, W + OUT, FLOOR), p(u0, W + OUT, GROUND), C.white, slope);
    box(u1, u2, W, W + OUT, LOW, FLOOR);
    for (const v of [W + OUT - 0.12, W + OUT])
        m.quad(p(u0, v, GROUND - 0.5), p(u1, v, FLOOR - 0.5), p(u1, v, FLOOR + 1.1), p(u0, v, GROUND + 1.1), C.white, f.N(0, v > W + OUT - 0.1 ? 1 : -1, 0));
    box(u1, u2, W + OUT - 0.12, W + OUT, FLOOR, PARAPET);
    box(u2 - 0.12, u2, W, W + OUT, FLOOR, PARAPET);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const f = LocalFrame.of(ctx.props.gen);
    const body = new MeshBuilder(), signs = new Signs();
    const { walls, wall } = wallMaker(body, f);
    const west = wall(N, W, 0, 1, S - N), south = wall(S, W, 1, 0, W - E), north = wall(N - 0.2, -7.4, -1, 0, W + 7.4);
    const east = wall(37.3, E, 0, -1, 80.8);

    // ---- the walls: white over a dark ground floor -------------------------------------------
    for (const w of [west, south, north, east]) {
        w.plain(0, w.len, FLOOR, TOP, C.white);
        w.plain(0, w.len, LOW, FLOOR, C.dark);
        w.block(0, w.len, TOP - 0.1, TOP + 0.12, 0, 0.06, C.roof);
    }
    // joints in the dark cladding, and the doors of the stores behind it
    for (let a = 33; a < west.len; a += 2.4) west.block(a - 0.015, a + 0.015, GROUND - 0.4, FLOOR, 0, 0.012, C.frame);
    for (const a of [38, 52.4, 66.8, 78.8]) west.block(a - 0.9, a + 0.9, GROUND - 0.4, 0.85, 0, 0.03, C.panel);
    for (let a = 2.4; a < south.len; a += 2.4) south.block(a - 0.015, a + 0.015, GROUND - 0.4, FLOOR, 0, 0.012, C.frame);

    // ---- the glass ground floor at the north end ---------------------------------------------
    {
        const [a0, a1] = GLASS, y0 = GROUND - 0.1, y1 = 1.45;
        const back = recess(body, f, west, a0, a1, y0, y1, 0.6, C.dark, C.floor);
        const bay = 1.9, door = 6.6 - a0;
        for (let a = bay / 2; a + bay / 2 <= a1 - a0; a += bay) {
            if (Math.abs(a - door) < bay * 0.9) continue;
            back.window(a, GROUND + 0.1, bay - 0.1, y1 - GROUND - 0.25, { ...ribbon, sashes: 1, recess: 0.05, casingW: 0.04 });
        }
        back.door(door, GROUND, 2.0, 2.3, { colour: C.frame, casing: C.frame, double: true, glazed: 0.88, sash: C.frame, crown: false });
        back.done();
        for (const a of [3.4, 11.4, 19.4]) vee(body, west, a, y0, y1, 1.7, 0);
        // the corner's north side: two glass bays
        for (const a of [north.len - 2.2, north.len - 5.4]) north.window(a, GROUND + 0.1, 2.9, y1 - GROUND - 0.25, { ...ribbon, sashes: 2, recess: 0.08 });
    }
    // the thin band of windows above it
    for (let i = 0; i < 4; i++) west.window(4.4 + i * 5.4, 2.55, 5.1, 0.85, ribbon);
    for (let i = 0; i < 2; i++) north.window(9.4 + i * 4.4, 2.55, 4.1, 0.85, ribbon);

    // ---- the gallery -------------------------------------------------------------------------
    {
        const [a0, a1] = GAL;
        const back = recess(body, f, west, a0, a1, FLOOR, SOFFIT, DEEP, C.dark, C.floor);
        for (let a = 1.6; a + 1.5 < a1 - a0; a += 3.1) back.window(a, FLOOR + 0.35, 2.9, SOFFIT - FLOOR - 0.6, { ...ribbon, sashes: 2, recess: 0.06 });
        back.done();
        west.block(LAND[1], a1, FLOOR - 0.25, PARAPET, -0.2, 0.05, C.parapet);
        west.rect(a0, a1, FLOOR - 0.25, FLOOR, 0.02, C.parapet);
        // the parapet's inner face
        body.quad(west.at(LAND[1], FLOOR, -0.2), west.at(a1, FLOOR, -0.2), west.at(a1, PARAPET, -0.2), west.at(LAND[1], PARAPET, -0.2), C.parapet, f.N(0, -1, 0));
        for (let a = a0 + 5; a < a1 - 1; a += 7.2) vee(body, west, a, FLOOR, SOFFIT, 2.1, -0.02);
        west.block(LAND[1], a1, PARAPET + 0.22, PARAPET + 0.26, -0.1, -0.06, C.steel);
    }
    // the band carries on round the south end: big windows, then small ones
    south.block(0, south.len, FLOOR - 0.25, PARAPET, 0, 0.05, C.parapet);
    south.window(2.4, PARAPET, 4.0, SOFFIT - PARAPET - 0.1, { ...ribbon, sashes: 3 });
    for (let i = 0; i < 3; i++) south.window(7.2 + i * 4.3, PARAPET + 0.3, 4.0, 0.85, ribbon);

    // ---- the stair down from the gallery -----------------------------------------------------
    {
        const n = 15, run = (LAND[0] - FOOT) / n, rise = (FLOOR - GROUND) / n;
        for (let i = 0; i < n; i++) {
            const a = FOOT + i * run, y = GROUND + (i + 1) * rise;
            west.block(a, a + run + 0.02, y - rise - 0.25, y, 0, OUT - 0.1, C.floor);
            body.quad(west.at(a, y - rise, 0), west.at(a, y, 0), west.at(a, y, OUT), west.at(a, y - rise, OUT), C.floor, f.N(-1, 0, 0));
        }
        west.block(LAND[0], LAND[1], FLOOR - 0.3, FLOOR, 0, OUT - 0.1, C.floor);
        // the white stair wall: the outer face, its inner face and its top
        const p = (a: number, y: number, o: number) => west.at(a, y, o);
        const slab = (o: number, n1: number) => {
            body.quad(p(FOOT, GROUND - 0.3, o), p(LAND[0], FLOOR - 0.5, o), p(LAND[0], FLOOR + 0.75, o), p(FOOT, GROUND + 0.75, o), C.parapet, f.N(0, n1, 0));
            body.quad(p(LAND[0], FLOOR - 0.5, o), p(LAND[1], FLOOR - 0.5, o), p(LAND[1], PARAPET, o), p(LAND[0], FLOOR + 0.75, o), C.parapet, f.N(0, n1, 0));
        };
        slab(OUT, 1); slab(OUT - 0.14, -1);
        body.quad(p(FOOT, GROUND + 0.75, OUT), p(LAND[0], FLOOR + 0.75, OUT), p(LAND[0], FLOOR + 0.75, OUT - 0.14), p(FOOT, GROUND + 0.75, OUT - 0.14), C.parapet, [0, 1, 0]);
        body.quad(p(FOOT, GROUND - 0.3, OUT), p(FOOT, GROUND + 0.75, OUT), p(FOOT, GROUND + 0.75, OUT - 0.14), p(FOOT, GROUND - 0.3, OUT - 0.14), C.parapet, f.N(-1, 0, 0));
        body.quad(p(LAND[1], FLOOR - 0.5, 0), p(LAND[1], FLOOR - 0.5, OUT), p(LAND[1], PARAPET, OUT), p(LAND[1], PARAPET, 0), C.parapet, f.N(1, 0, 0));
        body.quad(p(LAND[1] - 0.12, FLOOR, 0), p(LAND[1] - 0.12, FLOOR, OUT), p(LAND[1] - 0.12, PARAPET, OUT), p(LAND[1] - 0.12, PARAPET, 0), C.parapet, f.N(-1, 0, 0));
        // its handrail
        body.quad(p(FOOT, GROUND + 0.98, OUT), p(LAND[0], FLOOR + 0.98, OUT), p(LAND[0], FLOOR + 1.03, OUT), p(FOOT, GROUND + 1.03, OUT), C.steel, f.N(0, 1, 0));
        for (const k of [0.02, 0.35, 0.68, 0.98]) {
            const a = FOOT + k * (LAND[0] - FOOT), y = GROUND + k * (FLOOR - GROUND);
            west.block(a - 0.02, a + 0.02, y + 0.75, y + 1.0, OUT - 0.09, OUT - 0.05, C.steel);
        }
    }
    // a low step along the foot of the wall, south of the stair
    steps(west, LAND[1] + 0.2, west.len, GROUND - 0.4, GROUND + 0.02, C.floor, 0.5, 0.3);

    // ---- the roof: flat, with a long glazed lantern ------------------------------------------
    flatRoof(body, f, RING, TOP - 0.02, 0, 0.02, C.roof, C.roof, C.white);
    frameBox(body, f, -36, 36, -5, 2.5, TOP, TOP + 1.3, C.white);
    for (const [v, n] of [[2.5, 1], [-5, -1]] as const) {
        const w = wall(n > 0 ? -35 : 35, v, 0, n, 70);
        for (let a = 2.5; a < 69; a += 5) w.pane(a - 2.2, a + 2.2, TOP + 0.45, TOP + 1.05, 0.02, (a * 0.137) % 1);
    }
    frameBox(body, f, -39.4, -38.8, 5.2, 5.8, TOP, TOP + 2.2, C.roof);

    // ---- the signs ---------------------------------------------------------------------------
    const sign = (w: Wall, a: number) => {
        signs.add([w.at(a, 5.2, 0.08), w.at(a + 2.6, 5.2, 0.08)], 1.1, ikeaLogo);
        signs.add([w.at(a, 4.5, 0.08), w.at(a + 2.6, 4.5, 0.08)], 0.62, { bg: null, fg: '#26292c', lines: [{ text: 'Museum' }] });
    };
    sign(west, 1.4);
    sign(south, 1.4);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'IKEA Museum';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
