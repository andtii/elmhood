// Pingstkyrkan, Eriksgatan 15 (OSM w555555364): the Pentecostal church on the west side of Eriksgatan.
// Red brick throughout:
//   - a low entrance wing along the street with a steep black standing-seam roof edge: wooden
//     double doors with glazed side lights under a flat black canopy, the green PINGSTKYRKAN
//     lettering, a dark cross on the wall, and three tall narrow windows;
//   - behind it the taller church hall, ridge east-west under a grey roof, its brick gable peak
//     showing over the entrance wing, and tall narrow windows on its north side;
//   - a small low annex at the back (south-west).
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, addFlatRoof, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    brick: new Color('#b65a3f'),
    plinth: new Color('#8a8a86'),
    white: new Color('#efeee9'),
    black: new Color('#26282b'),
    roof: new Color('#6a6d70'),
    flat: new Color('#55585b'),
    soffit: new Color('#e2ded6'),
    wood: new Color('#7a4a2c'),
    cross: new Color('#2a2b2c'),
    board: new Color('#e8e6df'),
    metal: new Color('#9ea3a8'),
    basement: new Color('#2b2d30'),
};

// frame: u runs east (towards Eriksgatan), v south
const UW = -13.87, UH = -9.62, UF = 8.0, UE = 13.87;   // annex west wall, hall west gable, hall east gable, street wall
const VN = -9.19, VS = 9.18, VA = 0.06, VH = 5.0;      // north, south, annex north wall, hall south wall
const LOW = 4.0, SKIRT = 1.5, HALL = 5.4, PITCH = 0.42, T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UE + 2, 0) + 0.05;                     // the forecourt in front of the doors
    const low = Math.min(ground(UW, VS), ground(UW, VN), ground(UE, VN), ground(UE, VS), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const yl = y(LOW), ys = yl + SKIRT;                      // low wing: wall top, top of the black skirt

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const tall: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes: 1, crown: false, recess: 0.14 };
    const cellar: WindowOptions = { casing: C.white, sash: C.basement, casingW: 0.05, transom: null, sashes: 1, crown: false, recess: 0.08 };

    // ---- low wing and annex: brick walls up to LOW ----
    const front = wall(UE, VS, 1, 0, VS - VN);                // a = 0 at the south corner (left, seen from the street)
    const northLow = wall(UE, VN, 0, -1, UE - UF);            // a = 0 at the street corner
    const south = wall(UW, VS, 0, 1, UE - UW);                // a = 0 at the west end
    const annexW = wall(UW, VA, -1, 0, VS - VA);
    const annexN = wall(UH, VA, 0, -1, UH - UW);
    for (const w of [front, northLow, south, annexW, annexN]) {
        w.plain(0, w.len, y(0.45), yl, C.brick);
        w.plain(0, w.len, low, y(0.45), C.plinth);
    }

    // ---- the hall: taller brick walls, gable roof east-west ----
    const W = (VH - VN) / 2, VC = (VN + VH) / 2, eave = y(HALL), ridge = eave + W * PITCH;
    const hallN = wall(UF, VN, 0, -1, UF - UH);               // north wall, a = 0 at the east end
    const hallW = wall(UH, VN, -1, 0, VH - VN);               // west gable, a = 0 at the north corner
    const hallS = wall(UH, VH, 0, 1, UF - UH);                // south wall over the low roof, a = 0 at the west end
    const hallE = wall(UF, VH, 1, 0, VH - VN);                // east gable over the entrance wing's roof
    hallN.plain(0, hallN.len, y(0.45), eave - T, C.brick);
    hallN.plain(0, hallN.len, low, y(0.45), C.plinth);
    hallW.plain(0, hallW.len, low, eave - T, C.brick);
    hallS.plain(0, hallS.len, yl, eave - T, C.brick);
    hallE.plain(0, hallE.len, ys - 0.2, eave - T, C.brick);
    for (const w of [hallW, hallE]) body.tri(w.at(0, eave - T), w.at(w.len, eave - T), w.at(w.len / 2, ridge - T), C.brick, w.n);
    gableRoof(body, f.sub(0, VC, 0), { u0: UH, u1: UF, W, eave, ridge, over: 0.35, gableOver: [0.25, 0.25], thick: T, colour: C.roof, under: C.soffit, fascia: C.black });

    // tall narrow windows: the hall's north side, and high up on its south side over the low roof
    for (let i = 0; i < 5; i++) {
        const a = 4.0 + i * 2.4;
        hallN.window(a, y(1.3), 0.85, 3.2, tall);
        hallN.window(a, y(0.12), 0.7, 0.32, cellar);
    }
    for (let i = 0; i < 5; i++) hallS.window(4.0 + i * 2.4, yl + 0.35, 0.85, eave - T - yl - 0.65, tall);
    hallW.window(hallW.len / 2, y(2.2), 1.2, 1.2, tall);

    // ---- the street front ----
    for (const a of [3.1, 4.8, 7.7]) { front.window(a, y(1.2), 0.85, 2.15, tall); front.window(a, y(0.12), 0.7, 0.3, cellar); }
    {
        const a = 12.5;
        // double wooden doors with glazed side lights, a step
        front.door(a, y(0.02), 1.7, 2.35, { colour: C.wood, casing: C.black, glazed: 0, crown: false });
        for (const s of [-1, 1]) front.window(a + s * 1.15, y(0.1), 0.45, 2.25, { ...tall, casing: C.black, sash: C.black });
        front.block(a - 1.6, a + 1.6, low, y(0.02), 0, 1.2, C.plinth);
        // the flat black canopy, running on past the north corner
        const c0 = 10.1, c1 = front.len + 1.2, yc = y(2.95);
        front.block(c0, c1, yc, yc + 0.2, 0, 1.0, C.black);
        // the name in green letters on the brick just above the canopy
        signs.add([front.at(10.6, yc + 0.42, 0.03), front.at(16.6, yc + 0.42, 0.03)], 0.46, { fg: '#355f45', weight: '700', spacing: 0.08, lines: [{ text: 'PINGSTKYRKAN' }] });
    }
    // the dark cross on the wall, and the notice board
    front.block(9.55, 9.75, y(1.0), y(3.2), 0, 0.1, C.cross);
    front.block(9.0, 10.3, y(2.4), y(2.6), 0, 0.1, C.cross);
    front.block(15.7, 16.8, y(1.45), y(2.25), 0, 0.06, C.board);
    // the low wing's north end: a side door under a small canopy
    northLow.door(2.4, ground(UE - 2.4, VN - 1) + 0.05, 1.0, 2.15, { colour: C.white, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
    northLow.block(1.6, 3.2, y(2.45), y(2.6), 0, 0.9, C.black);
    // south side and the annex: a few windows
    for (const a of [3.0, 6.0, 20.0, 23.5]) south.window(a, y(1.2), 0.9, 1.6, tall);
    annexW.window(annexW.len / 2, y(1.2), 1.0, 1.4, tall);

    // ---- low roofs: flat, with the steep black standing-seam skirt round the entrance wing ----
    addFlatRoof(body, g.footprint, g.holes ?? [], g.base + ys - 0.05, C.flat);
    const skirt = (a: V3, b: V3, c: V3, d: V3, n: V3) => {
        body.quad(a, b, c, d, C.black, n);
        // standing seams
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n0 = Math.floor(L / 0.5);
        for (let i = 1; i < n0; i++) {
            const t = i / n0, lerp = (p: V3, q: V3): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
            const p0 = lerp(a, b), p1 = lerp(d, c);
            body.quad(p0, [p0[0] + n[0] * 0.03, p0[1] + n[1] * 0.03, p0[2] + n[2] * 0.03], [p1[0] + n[0] * 0.03, p1[1] + n[1] * 0.03, p1[2] + n[2] * 0.03], p1, C.black.clone().multiplyScalar(0.8), f.N(1, 0, 0));
        }
    };
    {
        const o = 0.3, d = 0.55;   // overhang beyond the wall; how far in the skirt reaches at its top
        // east (street), north end of the wing, and the south side
        skirt(f.P(UE + o, VS + o, yl - 0.05), f.P(UE + o, VN - o, yl - 0.05), f.P(UE - d, VN + d, ys), f.P(UE - d, VS - d, ys), f.N(1, 0, 0.6));
        skirt(f.P(UE + o, VN - o, yl - 0.05), f.P(UF, VN - o, yl - 0.05), f.P(UF, VN + d, ys), f.P(UE - d, VN + d, ys), f.N(0, -1, 0.6));
        skirt(f.P(UH, VS + o, yl - 0.05), f.P(UE + o, VS + o, yl - 0.05), f.P(UE - d, VS - d, ys), f.P(UH, VS - d, ys), f.N(0, 1, 0.6));
        // fascia under the skirt's lower edge
        frameBox(body, f, UE, UE + o, VN - o, VS + o, yl - 0.25, yl - 0.05, C.black);
        frameBox(body, f, UH, UE + o, VS, VS + o, yl - 0.25, yl - 0.05, C.black);
        frameBox(body, f, UF, UE + o, VN - o, VN, yl - 0.25, yl - 0.05, C.black);
    }
    // the annex: a plain flat roof edge
    frameBox(body, f, UW - 0.1, UH, VA - 0.1, VS + 0.1, yl - 0.05, yl + 0.15, C.black);
    // chimney at the west gable
    frameBox(body, f, UH + 0.6, UH + 1.3, VC - 2.6, VC - 1.9, ridge - 1.6, ridge + 0.6, C.brick);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Pingstkyrkan';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
