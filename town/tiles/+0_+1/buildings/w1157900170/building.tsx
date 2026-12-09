// The heating plant west of the tracks, north of the station (OSM w1157900170), seen from the car
// park at Eriksgatan 19 across the railway:
//   - a long white two-storey block faces the tracks: a grid of dark green multi-pane windows, about
//     every 4 m in two rows, a few boarded with brown panels, under a flat roof;
//   - behind it a set-back storey in grey cladding, and at the south end the tall grey-clad boiler
//     house (the 13 m wing to the west), with a small red-brick block on top;
//   - a grey dome-topped tank on the roof towards the north end, and the tall grey steel chimney
//     with a railed platform part way up.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { cylinder, disc, flatRoof, ringWalls, windowWithSill } from '../../../+0_+0/kit.ts';

const C = {
    render: new Color('#eeede8'),
    plinth: new Color('#8f8c86'),
    clad: new Color('#a3a7aa'),
    cladDark: new Color('#8b9095'),
    brick: new Color('#9a4a36'),
    roof: new Color('#5b5e61'),
    frame: new Color('#2f4a3c'),
    board: new Color('#6e4a34'),
    steel: new Color('#7d848a'),
    tank: new Color('#a9adb0'),
};

// frame: u runs south, v west. The white block faces the tracks on the east (v = VE).
const UN = -34.05, US = 34.04, VE = -28.69, VB = -14.69, VW = 28.69, UWING = 13.33;
const BLOCK = 8.0, SET = 11.4, TALL = 13.0;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VE - 1) + 0.05, y = (h: number) => z0 + h;
    const low = Math.min(ground(UN, VE), ground(US, VE), ground(US, VW), ground(UWING, VW)) - 0.3;
    // a wall's position a for a frame u (walls along u)
    const aAt = (w: ReturnType<typeof ringWalls>[number], u: number) => { const u0 = w.uv(0, 0)[0], u1 = w.uv(w.len, 0)[0]; return (w.len * (u - u0)) / (u1 - u0); };

    // ---- the white block along the tracks ----
    const blockRing: [number, number][] = [[US, VB], [UN, VB], [UN, VE], [US, VE]];
    const block = ringWalls(body, f, blockRing);
    for (const w of block) { w.plain(0, w.len, low, y(0.4), C.plinth); w.plain(0, w.len, y(0.4), y(BLOCK), C.render); w.block(0, w.len, y(BLOCK - 0.35), y(BLOCK), 0, 0.06, C.cladDark); }
    const east = block.find((w) => w.nv < -0.9)!;
    const win: WindowOptions = { casing: C.frame, sash: C.frame, casingW: 0.06, transom: 0.4, sashes: 3, crown: false, recess: 0.1 };
    const boarded = new Set([1, 4, 7]);
    for (let i = 0; i < 16; i++) {
        const u = US - 2.4 - i * 4.0;
        if (u < UN + 1.5) break;
        const a = aAt(east, u);
        for (const [k, sill] of [[0, 1.0], [1, 4.3]] as const) {
            if (boarded.has(i)) east.block(a - 0.95, a + 0.95, y(sill), y(sill + 1.9), 0, 0.03, C.board);
            else windowWithSill(east, a, y(sill), 1.9, 1.9, { ...win, seed: i * 2 + k }, C.render);
        }
    }
    flatRoof(body, f, blockRing, y(BLOCK), 0.15, 0.2, C.roof, C.render, C.cladDark);

    // ---- the set-back grey storey behind it ----
    frameBox(body, f, -11.8, UWING, -24.0, VB, y(BLOCK), y(SET), C.clad);
    frameBox(body, f, -11.9, UWING, -24.1, VB, y(SET), y(SET + 0.25), C.cladDark);

    // ---- the tall boiler house: the wing to the west at the south end ----
    const wingRing: [number, number][] = [[US, VB], [US, VW], [UWING, VW], [UWING, VB]];
    const wing = ringWalls(body, f, wingRing);
    for (const w of wing) { w.plain(0, w.len, low, y(0.4), C.plinth); w.boards(0, w.len, y(0.4), y(TALL), C.clad, 0.6); w.block(0, w.len, y(TALL - 0.4), y(TALL), 0, 0.08, C.cladDark); }
    flatRoof(body, f, wingRing, y(TALL), 0.1, 0.2, C.roof, C.clad, C.cladDark);
    // the red-brick block on the roof behind the white block
    frameBox(body, f, 6.3, 15.3, -22.0, -15.0, y(SET), y(14.6), C.brick);
    frameBox(body, f, 6.2, 15.4, -22.1, -14.9, y(14.6), y(14.8), C.roof);

    // ---- the dome tank on the roof, north end ----
    const TU = -19.8, TV = -21.0, TR = 3.8;
    cylinder(body, f, TU, TV, TR, y(BLOCK), y(BLOCK + 4.6), 0, Math.PI * 2, C.tank, 24);
    for (let i = 0; i < 6; i++) {
        const p0 = (i / 6) * (Math.PI / 2), p1 = ((i + 1) / 6) * (Math.PI / 2);
        const r0 = TR * Math.cos(p0), r1 = TR * Math.cos(p1), h0 = y(BLOCK + 4.6) + TR * 0.7 * Math.sin(p0), h1 = y(BLOCK + 4.6) + TR * 0.7 * Math.sin(p1);
        for (let j = 0; j < 24; j++) {
            const a = (j / 24) * Math.PI * 2, b = ((j + 1) / 24) * Math.PI * 2, P = (r: number, t: number, h: number): V3 => f.P(TU + r * Math.cos(t), TV + r * Math.sin(t), h);
            body.quad(P(r0, a, h0), P(r0, b, h0), P(r1, b, h1), P(r1, a, h1), C.tank, f.N(Math.cos((a + b) / 2) * Math.cos(p0), Math.sin((a + b) / 2) * Math.cos(p0), Math.sin(p0)));
        }
    }

    // ---- the chimney: a grey steel stack with a railed platform ----
    const CU = -27.2, CV = -19.0, CR = 1.25, TOP = 45;
    cylinder(body, f, CU, CV, CR, y(BLOCK), y(TOP), 0, Math.PI * 2, C.steel, 20);
    cylinder(body, f, CU, CV, CR + 0.12, y(TOP - 0.6), y(TOP), 0, Math.PI * 2, C.cladDark, 20);
    disc(body, f, CU, CV, CR + 0.12, y(TOP), 0, Math.PI * 2, C.cladDark, 20);
    const PL = 15.0;
    disc(body, f, CU, CV, CR + 1.0, y(PL), 0, Math.PI * 2, C.cladDark, 20);
    for (let j = 0; j < 12; j++) {
        const t = (j / 12) * Math.PI * 2, pu = CU + (CR + 0.95) * Math.cos(t), pv = CV + (CR + 0.95) * Math.sin(t);
        frameBox(body, f, pu - 0.03, pu + 0.03, pv - 0.03, pv + 0.03, y(PL), y(PL + 1.1), C.cladDark);
    }
    cylinder(body, f, CU, CV, CR + 0.95, y(PL + 1.05), y(PL + 1.12), 0, Math.PI * 2, C.cladDark, 20);
    // lattice legs bracing the stack from the roof up to the platform
    for (const t of [0.4, 2.5, 4.6]) {
        const pu = CU + (CR + 0.8) * Math.cos(t), pv = CV + (CR + 0.8) * Math.sin(t);
        frameBox(body, f, pu - 0.08, pu + 0.08, pv - 0.08, pv + 0.08, y(BLOCK), y(PL), C.cladDark);
    }

    for (const w of [...block, ...wing]) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Heating plant by the railway';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});
