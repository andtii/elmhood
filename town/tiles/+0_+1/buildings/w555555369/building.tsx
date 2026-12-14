// Eriksgatan 21A, 21B, 21C and 23 (OSM w555555369): a three-storey block of flats from the 1940s
// in cream brick, on the west side of Eriksgatan, north of Kvarngatan.
//   - The long street block has three entrances (21A, 21B, 21C) in yellow-brown brick portals, with
//     dark flat canopies and railings. Small round windows sit high up by the stairs.
//   - White two-light windows, black downpipes, and a grey plinth with basement windows.
//   - A dark gable roof with a white soffit, and a round window in each gable.
//   - At the north end, a wing runs west, set back from the street. It turns its gable to Eriksgatan
//     and has four garage doors under two storeys of flats.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    brick: new Color('#f4d8ae'),
    portal: new Color('#a87a45'),
    plinth: new Color('#9a9993'),
    white: new Color('#f3f2ed'),
    roof: new Color('#3d3f43'),
    soffit: new Color('#f0eee8'),
    pipe: new Color('#2a2c2e'),
    canopy: new Color('#2f3134'),
    rail: new Color('#c9cbcc'),
    door: new Color('#6b5a45'),
    garage: new Color('#5a3b2c'),
    glass: new Color('#34404b'),
};

// frame: u runs south along Eriksgatan, v west (v = VE is the street wall)
const UN = -15.69, US = 28.51, VE = -13.80, VB = -1.67;          // the street block
const WU0 = -28.52, WU1 = -13.19, WV0 = -5.26, WV1 = 13.81;      // the north wing
const PL = 0.7, F = 2.85, EAVE = 3 * F + 0.3, PITCH = 0.5, T = 0.16;
const ENTRANCES: [number, string][] = [[8.0, '21 A'], [23.0, '21 B'], [38.0, '21 C']];

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const gs = ground(6, VE - 2);
    const z0 = gs + PL;
    const low = Math.min(ground(UN, VE), ground(US, VE), ground(US, VB), ground(WU0, WV0), ground(WU0, WV1), gs) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VB - VE) / 2, VC = (VB + VE) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.15 };
    const cellar: WindowOptions = { casing: C.white, sash: C.glass, casingW: 0.06, transom: null, sashes: 1, crown: false, recess: 0.08 };
    const window = (w: TileWall, a: number, yy: number, wd = 1.15, h = 1.25, o: WindowOptions = win) => {
        w.window(a, yy, wd, h, o);
        w.block(a - wd / 2 - 0.05, a + wd / 2 + 0.05, yy - 0.06, yy, -0.02, 0.08, C.white);
    };
    const oculus = (w: TileWall, a: number, yc: number, r: number) => {
        const n = 14;
        for (let i = 0; i < n; i++) {
            const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
            const p = (k: number, t: number, o: number): V3 => w.at(a + r * k * Math.cos(t), yc + r * k * Math.sin(t), o);
            body.tri(p(0, 0, 0.005), p(1, t0, 0.005), p(1, t1, 0.005), C.glass, w.n);
            body.quad(p(1, t0, 0.02), p(1, t1, 0.02), p(1.3, t1, 0.02), p(1.3, t0, 0.02), C.white, w.n);
        }
    };

    // built a part a frame (world/steps.ts): all of it at once was a stall of its own
    const group = new Group(), mat = createBuildingMaterial(), made: { dispose(): void }[] = [];
    void inParts(ctx, group, (function* () {
        // ---- the street block ----
        const street = wall(US, VE, 0, -1, US - UN);    // a = 0 at the south end (left, seen from the street)
        const back = wall(UN, VB, 0, 1, US - UN);       // a = 0 at the north end
        const south = wall(US, VB, 1, 0, VB - VE);      // a = 0 at the back corner
        const north = wall(UN, VE, -1, 0, WV0 - VE);    // the part in front of the wing, a = 0 at the street corner
        for (const w of walls) { w.plain(0, w.len, y(0), top, C.brick); w.plain(0, w.len, low, y(0), C.plinth); }
        body.tri(south.at(0, top), south.at(south.len, top), south.at(south.len / 2, ridge - T), C.brick, south.n);
        oculus(south, south.len / 2, ridge - 1.3, 0.3);
        {
            // the north gable: its triangle spans the whole block width, partly above the wing's roof
            const P = (v: number, yy: number) => f.P(UN, v, yy);
            body.tri(P(VE, top), P(VB, top), P(VC, ridge - T), C.brick, f.N(-1, 0, 0));
            const nW = new TileWall(body, f, UN, VC, 0, 1, -1, 0, 0.001);
            oculus(nW, 0, ridge - 1.3, 0.3);
        }

        yield;
        // the street front: window columns, three entrances with portals, canopies, railings, stair windows
        for (let a = 2.0; a < street.len - 1.2; a += 3.0) {
            if (ENTRANCES.some(([e]) => Math.abs(e - a) < 1.6)) continue;
            for (let lv = 0; lv < 3; lv++) window(street, a, y(lv * F + 0.85));
            street.window(a, y(-0.6), 0.75, 0.42, cellar);
        }
        for (const [e, label] of ENTRANCES) {
            const yd = y(-0.25);
            street.door(e, yd, 1.1, 2.2, { colour: C.door, casing: C.white, glazed: 0.55, sash: C.white, crown: false });
            // the brick portal round the door
            street.block(e - 0.95, e - 0.55, yd, yd + 2.45, 0, 0.12, C.portal);
            street.block(e + 0.55, e + 0.95, yd, yd + 2.45, 0, 0.12, C.portal);
            street.block(e - 0.95, e + 0.95, yd + 2.2, yd + 2.45, 0, 0.12, C.portal);
            street.block(e - 1.1, e + 1.1, yd + 2.45, yd + 2.6, 0, 1.2, C.canopy);
            signs.add([street.at(e - 0.9, yd + 2.75, 0.02), street.at(e - 0.35, yd + 2.75, 0.02)], 0.16, { bg: null, fg: '#2b2b2b', weight: '700', lines: [{ text: label }] });
            // stair windows at the half-landings and the round window at the top
            for (let lv = 1; lv < 3; lv++) window(street, e, y(lv * F - 0.75), 0.7, 1.0, { ...win, sashes: 1 });
            oculus(street, e + 1.4, y(2 * F + 1.55), 0.22);
            // the steps and a railing
            const gd = ground(US - e, VE - 1.5);
            const n = Math.max(1, Math.round((yd - gd) / 0.16));
            for (let i = 0; i < n; i++) street.block(e - 1.0, e + 1.0, gd - 0.05, yd - (i * (yd - gd)) / n, 0, 1.3 - i * (0.8 / n), C.plinth);
            street.block(e + 1.15, e + 3.2, gd + 0.9, gd + 0.95, 1.4, 1.45, C.rail);
            for (const p of [e + 1.15, e + 2.2, e + 3.2]) street.block(p - 0.025, p + 0.025, gd, gd + 0.95, 1.4, 1.45, C.rail);
        }
        for (const a of [ENTRANCES[0][0] + 5.2, ENTRANCES[1][0] + 5.2, ENTRANCES[2][0] + 5.2]) street.block(a - 0.05, a + 0.05, low + 0.3, top - 0.1, 0.08, 0.18, C.pipe);
        yield;
        // the back and the south gable: windows and balconies' doors facing the yard
        for (let a = 2.0; a < back.len - 1.2; a += 3.0) for (let lv = 0; lv < 3; lv++) window(back, a, y(lv * F + 0.85));
        for (const a of [3.0, south.len - 3.0]) for (let lv = 0; lv < 3; lv++) window(south, a, y(lv * F + 0.85));
        for (let lv = 0; lv < 3; lv++) window(north, 3.5, y(lv * F + 0.85));

        gableRoof(body, f.sub(0, VC, 0), { u0: UN, u1: US, W, eave, ridge, over: 0.55, gableOver: [0.3, 0.3], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
        for (const s of [-1, 1]) {
            const v = VC + s * (W + 0.55), ye = eave - 0.55 * PITCH - T;
            frameBox(body, f, UN - 0.3, US + 0.3, v - 0.07, v + 0.07, ye - 0.13, ye + 0.01, C.pipe);
        }
        for (const u of [-5, 15]) frameBox(body, f, u, u + 0.7, VC - 0.35, VC + 0.35, ridge - 0.8, ridge + 0.7, C.brick);

        yield;
        // ---- the north wing: garages under two storeys, its gable to the street ----
        {
            const WW = (WU1 - WU0) / 2, UCw = (WU0 + WU1) / 2;
            const zW = ground(UCw, WV0 - 1.5) + 0.05;                 // the garages open straight onto the yard
            const eW = zW + 2.4 + 2 * F + 0.2, rW = eW + WW * 0.55, tW = eW - T;
            const front = wall(UN, WV0, 0, -1, UN - WU0);             // its east face, a = 0 at the main block, running north
            const wN = wall(WU0, WV0, -1, 0, WV1 - WV0);              // its north side, a = 0 at the east corner
            const wW = wall(WU0, WV1, 0, 1, WU1 - WU0);               // its west gable, a = 0 at the north corner
            const wS = wall(WU1, WV1, 1, 0, WV1 - VB);                // the south side behind the main block, a = 0 at the west corner
            for (const w of [front, wN, wW, wS]) { w.plain(0, w.len, zW, tW, C.brick); w.plain(0, w.len, low, zW, C.plinth); }
            // the east gable: the triangle over the full wing width
            {
                const P = (u: number, yy: number) => f.P(u, WV0, yy);
                body.tri(P(WU0, tW), P(UN, tW), P(UCw, rW - T), C.brick, f.N(0, -1, 0));
                body.tri(P(UN, tW), P(WU1, tW), P(UCw, rW - T), C.brick, f.N(0, -1, 0));
            }
            body.tri(wW.at(0, tW), wW.at(wW.len, tW), wW.at(WW, rW - T), C.brick, wW.n);
            // four garage doors, windows above
            for (let i = 0; i < 4; i++) {
                const a = 1.6 + i * 2.95;
                front.door(a, zW, 2.4, 2.1, { colour: C.garage, casing: C.white, glazed: 0, sash: C.white, crown: false });
                for (let k = 1; k < 6; k++) front.block(a - 1.2, a + 1.2, zW + k * 0.35, zW + k * 0.35 + 0.02, 0.005, 0.02, C.garage.clone().multiplyScalar(0.8));
            }
            for (const lv of [0, 1]) for (const a of [1.6, 4.4, 7.4, 10.4]) window(front, a, zW + 2.4 + 0.75 + lv * F, a === 4.4 ? 0.55 : 1.15, a === 4.4 ? 0.6 : 1.25);
            for (const lv of [0, 1]) for (let a = 2.2; a < wN.len - 1; a += 3.2) window(wN, a, zW + 2.4 + 0.75 + lv * F);
            for (const lv of [0, 1]) for (const a of [3.0, wW.len - 3.0]) window(wW, a, zW + 2.4 + 0.75 + lv * F);
            gableRoof(body, f.sub(UCw, (WV0 + WV1) / 2, Math.PI / 2), { u0: -(WV1 - WV0) / 2, u1: (WV1 - WV0) / 2, W: WW, eave: eW, ridge: rW, over: 0.5, gableOver: [0.3, 0.3], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        yield;
        const geo = body.geometry();
        made.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Eriksgatan 21–23';
        group.add(mesh, ...signs.meshes);
    })(), 'w555555369').catch((e: unknown) => console.warn('w555555369: not built', e));
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
