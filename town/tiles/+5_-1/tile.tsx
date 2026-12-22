// Hand-placed things for tile +5_-1, the south-west half of Handelsplatsen: the car parks round Lidl,
// McDonald's and Sibylla (lamps, boards, trolley shelters), the centre's and the shops' tall signs,
// Sibylla's tables and drive-in, the restaurant house's terrace, the covered walk to IKEA and the
// boulder wall by it. Sources and guesses in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import {
    LocalFrame, MeshBuilder, Stamps, bar, bench, billboard, bollard, boulder, flagpole, frameBox, lathe, picnicTable, placeChance, planter, tallLamp,
    trolleyShelter, type V3, type Yard,
} from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { beachFlag, bigM, ikeaFlag, lidl, lidlPoster, menu, sibyllaIn, sibyllaPillar, sibyllaWhite, totem } from './marks.ts';

type XZ = [number, number];
const GALV = new Color('#a3a9ac'), BLACK = new Color('#232426'), RED = new Color('#d2232a'), GREY = new Color('#8d9296'), BLUE = new Color('#0050aa'), WHITE = new Color('#eeeeea'), CANOPY = new Color('#3f444a'), UNDER = new Color('#6b7076'), POST = new Color('#80868b'), WOOD = new Color('#9a938a'), BARK = new Color('#d8d4ca'), KERB = new Color('#b3b0a9'), GRASS = new Color('#66823f'), TRUNK = new Color('#6b5544'), YOUNG = new Color('#8f8a46'), BAG = new Color('#33523a'), FIR = new Color('#3f5a38'), GREEN = new Color('#3d8f4a');
const STONES = ['#a39a8e', '#8d857c', '#b3aa9e', '#968c80', '#bdb4a8'].map((c) => new Color(c));

/** The two faces of an upright sign at f's origin, w wide, its bottom at y, t thick. */
const faces = (f: LocalFrame, w: number, t: number, y: number): [V3, V3][] => [[f.P(-w / 2, t, y), f.P(w / 2, t, y)], [f.P(w / 2, -t, y), f.P(-w / 2, -t, y)]];

/** A parasol, red and folded or grey and open. */
function parasol(b: Yard, x: number, z: number, colour: Color, open: boolean) {
    const f = new LocalFrame(x, z, 0, b.y(x, z));
    bar(b.m, f.P(0, 0, 0), f.P(0, 0, 2.6), 0.025, GALV, 4);
    frameBox(b.m, f, -0.3, 0.3, -0.3, 0.3, 0, 0.1, GREY);
    if (open) lathe(b.m, f, 0, 0, [[1.5, 2.15], [0.02, 2.75]], colour, 8); else lathe(b.m, f, 0, 0, [[0.24, 1.15], [0.16, 1.9], [0.02, 2.7]], colour, 8);
}

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.topAt, month: Number(environment.date.slice(5, 7)) };
    /** the same, laid on the terrain as before: what follows the ground along a line or over an area (paving, paint, fences, rails), so a kerb doesn't step it */
    const lay: Yard = { ...b, y: ctx.props.heightAt };
    const sheet = new MeshBuilder(), signs = new Stamps(), lamps: Lamp[] = [];
    const at = (x: number, z: number, angle: number) => new LocalFrame(x, z, angle, b.y(x, z));
    const A = 0.16;

    // ---- lamps over the car parks
    for (const [x, z] of [[1377.6, 123.6], [1348.2, 112], [1381, 101.5], [1379, 70.5], [1356, 56], [1312, 150.5], [1340, 155], [1441, 70.5], [1438, 99.5], [1436, 128], [1474.6, 22], [1466.5, 45.5], [1489, 60.5], [1449, 207], [1471, 218], [1494, 203], [1441, 225]] as XZ[]) tallLamp(b, x, z, A, lamps);

    // ---- Lidl's boards, its sign and the centre's by the lane
    signs.add([[1365, 70, A], [1363.4, 96.6, A + 1.2], [1306, 135.4, A], [1358, 137.5, A]].flatMap(([x, z, a]) => billboard(b, x, z, a, 4.4, 2)), 1.88, lidlPoster);
    {
        const g = at(1377, 144.4, A);
        for (const u of [-0.85, 0.85]) frameBox(b.m, g, u - 0.1, u + 0.1, -0.1, 0.1, -0.3, 5.6, GREY);
        frameBox(b.m, g, -1.3, 1.3, -0.18, 0.18, 2.9, 5.6, BLUE); frameBox(b.m, g, -1.3, 1.3, -0.16, 0.16, 1.7, 2.8, BLACK);
        frameBox(b.solid, g, -1, 1, -0.15, 0.15, -0.3, 4, GREY);
        signs.add(faces(g, 2.5, 0.19, 2.98), 2.54, lidl);
    }
    {
        const g = at(1388.4, 129.6, A);
        for (const u of [-1.35, 1.35]) frameBox(b.m, g, u - 0.16, u + 0.16, -0.2, 0.2, -0.3, 14.2, GREY);
        frameBox(b.m, g, -1.25, 1.25, -0.2, 0.2, 2.2, 14, BLACK);
        frameBox(b.solid, g, -1.5, 1.5, -0.2, 0.2, -0.3, 5, GREY);
        signs.add(faces(g, 2.46, 0.22, 2.3), 11.6, totem);
    }

    // ---- trolley shelters on the strip between the lanes
    trolleyShelter(b, sheet, 1433, 126, A, 11, 2.6); trolleyShelter(b, sheet, 1449, 128.6, A, 9, 2.6);

    // ---- McDonald's: along the drive-through, u from the north corner, v out; the terrace; the M
    const M = new LocalFrame(1477.2, 176.7, Math.atan2(20.1, -20.2), 0), Q = (u: number, v: number): XZ => { const [x, , z] = M.P(u, v, 0); return [x, z]; };
    for (const [u, v] of [[-4, 1.8], [9, 2.1], [16.8, 2.1], [25.8, 2.1]]) {
        const [x, z] = Q(u, v), g = at(x, z, M.angle);
        frameBox(b.m, g, -0.55, 0.55, -0.35, 0.35, 0.25, 0.75, BLACK); for (const d of [-0.5, 0.42]) frameBox(b.m, g, d, d + 0.08, -0.32, 0.32, -0.1, 0.25, BLACK);
        lathe(b.m, g, 0, 0, [[0.28, 0.75], [0.24, 1.2], [0.03, 2]], FIR, 7);
        frameBox(b.solid, g, -0.55, 0.55, -0.35, 0.35, -0.2, 1, BLACK);
    }
    for (const u of [0.4, 6.5, 13, 18.4, 23, 28.2]) bollard(b, ...Q(u, 1.2));
    for (const v of [-3.2, -13.4, -17.6, -27]) { picnicTable(b, ...Q(31, v), M.angle + Math.PI / 2); if (v !== -13.4) parasol(b, ...Q(31, v + 1.9), BLACK, true); }
    {
        const [x, z] = Q(32.8, -21.5), g = at(x, z, M.angle + Math.PI / 2);
        frameBox(b.m, g, -0.9, 0.9, -0.15, 0.15, 0, 3, BLACK); frameBox(b.solid, g, -0.9, 0.9, -0.15, 0.15, -0.2, 3, BLACK);
        signs.add(faces(g, 1.6, 0.165, 0.5), 2.3, menu);
    }
    {
        const g = at(1494.5, 211, M.angle);
        bar(b.m, g.P(0, 0, -0.3), g.P(0, 0, 11.4), 0.22, GALV, 10); frameBox(b.m, g, -0.9, 0.9, -0.12, 0.12, 10.2, 11.2, RED);
        frameBox(b.solid, g, -0.25, 0.25, -0.25, 0.25, -0.3, 4, GALV);
        signs.add(faces(g, 3, 0.05, 11.5), 2.6, bigM);
    }
    for (const u of [8, 11, 14]) flagpole(b, ...Q(u, -35.5), M.angle, RED, 9, 1.5, 1);

    // ---- IKEA's flags on the grass by the roundabout
    const flags: XZ[] = [[1429.6, 168.6], [1430.4, 172.4], [1430.8, 176.2], [1430.6, 180], [1429.4, 183.6], [1427.2, 187]];
    signs.add(flags.slice(0, 3).flatMap(([x, z]) => flagpole(b, x, z, 0.4, new Color('#f2c400'), 9, 1.2, 3.6)), 3.4, ikeaFlag('#f2c400', '#0a4f9e'));
    signs.add(flags.slice(3).flatMap(([x, z]) => flagpole(b, x, z, 0.4, new Color('#0a4f9e'), 9, 1.2, 3.6)), 3.4, ikeaFlag('#0a4f9e', '#f2c400'));

    // ---- Sibylla: the tall sign, the way in, the drive-in's pillars, the flags, and the tables in the sun
    {
        const g = at(1326.6, 223, 0.2);
        frameBox(b.m, g, -0.45, 0.45, -0.22, 0.22, -0.3, 6.4, RED); frameBox(b.m, g, -2, 2, -0.3, 0.3, 6.2, 8.2, WHITE);
        frameBox(b.solid, g, -0.45, 0.45, -0.22, 0.22, -0.3, 6, RED);
        signs.add(faces(g, 3.9, 0.31, 6.28), 1.84, sibyllaWhite);
    }
    {
        const g = at(1316.4, 180, A + Math.PI / 2);
        frameBox(b.m, g, -1.15, 1.15, -0.25, 0.25, -0.2, 0.35, GREY); frameBox(b.m, g, -1.15, 1.15, -0.25, 0.25, 0.35, 2.4, RED); frameBox(b.solid, g, -1.15, 1.15, -0.25, 0.25, -0.2, 2.4, RED);
        signs.add(faces(g, 2.26, 0.262, 0.38), 2, sibyllaIn);
    }
    {
        const pillars = ([[1303.4, 193], [1302.4, 199.4]] as XZ[]).map(([x, z]) => at(x, z, 1.9));
        for (const g of pillars) { frameBox(b.m, g, -0.42, 0.42, -0.15, 0.15, -0.2, 2.6, RED); frameBox(b.solid, g, -0.42, 0.42, -0.15, 0.15, -0.2, 2.6, RED); }
        signs.add(pillars.flatMap((g) => faces(g, 0.8, 0.162, 0.1)), 2.46, sibyllaPillar);
    }
    {
        const fl = ([[1352.2, 219.4], [1355.6, 217.4]] as XZ[]).map(([x, z]) => at(x, z, 0.5));
        for (const g of fl) { bar(b.m, g.P(-0.42, 0, 0), g.P(-0.42, 0, 4.1), 0.02, BLACK); frameBox(b.m, g, -0.75, -0.1, -0.3, 0.3, 0, 0.12, BLACK); }
        signs.add(fl.flatMap((g) => faces(g, 0.8, 0.02, 0.9)), 3.1, beachFlag);
    }
    for (const [x, z] of [[1340.4, 204], [1342, 208.4], [1341, 212.2]] as XZ[]) { picnicTable(b, x, z, A); parasol(b, x + 0.2, z - 1.9, RED, false); }
    for (const [x, z] of [[1330.4, 198.2], [1326.4, 197.4]] as XZ[]) picnicTable(b, x, z, 0.2);
    for (const [x, z] of [[1338.6, 200.4], [1334.4, 198.6], [1320, 195.6]] as XZ[]) bollard(b, x, z);
    for (const [x, z] of [[1340.8, 199.4], [1343, 200.4]] as XZ[]) { const g = at(x, z, 0.9); for (const u of [-0.5, 0.5]) frameBox(b.m, g, u - 0.05, u + 0.05, -0.05, 0.05, -0.1, 1.1, WOOD); frameBox(b.m, g, -0.5, 0.5, -0.03, 0.03, 0.25, 1, GREEN); frameBox(b.solid, g, -0.5, 0.5, -0.05, 0.05, -0.1, 1.1, GREEN); }
    for (const [i, [x, z]] of ([[1338.6, 180.4], [1342, 181.6]] as XZ[]).entries()) planter(b, x, z, A, i);

    // ---- the restaurant house's terrace: a pergola along the glass, tables and grey parasols
    {
        const f = new LocalFrame(1379.6, -2.7, 0.165, 0), P = (u: number, v: number): XZ => { const [x, , z] = f.P(u, v, 0); return [x, z]; }, y = b.y(...P(6, 3)), g = new LocalFrame(1379.6, -2.7, 0.165, y);
        for (const v of [1.2, 5.2]) { for (const u of [0.6, 3.5, 6.4, 9.3, 12.2]) { frameBox(b.m, g, u - 0.08, u + 0.08, v - 0.08, v + 0.08, -0.4, 2.75, WOOD); frameBox(b.solid, g, u - 0.08, u + 0.08, v - 0.08, v + 0.08, -0.4, 2.75, WOOD); } frameBox(b.m, g, 0.3, 12.5, v - 0.06, v + 0.06, 2.6, 2.82, WOOD); }
        for (let u = 0.6; u < 12.4; u += 0.85) frameBox(b.m, g, u - 0.04, u + 0.04, 0.9, 5.5, 2.82, 2.98, WOOD);
        for (let v = 1.35; v < 5.1; v += 0.36) frameBox(b.m, g, 12.16, 12.24, v, v + 0.12, 0.1, 2.6, WOOD);
        frameBox(b.solid, g, 12.14, 12.26, 1.2, 5.2, -0.4, 2.6, WOOD);
        for (const u of [2, 4.6, 10.6]) picnicTable(b, ...P(u, 3.4), f.angle + Math.PI / 2);
        for (const u of [2, 4.9, 10.2]) parasol(b, ...P(u, 6.6), GREY, true);
    }

    // ---- the ground before the restaurant house: grass plots with young trees on stakes, painted bays
    {
        const patch = (pts: XZ[], c: Color, up: number) => { for (let i = 1; i + 1 < pts.length; i++) { const [p, q, r] = [pts[0], pts[i], pts[i + 1]].map(([x, z]): V3 => [x, lay.y(x, z) + up, z]); b.m.tri(p, q, r, c, [0, 1, 0]); } };
        const f = new LocalFrame(1379.6, -2.7, 0.165, 0), P = (u: number, v: number): XZ => { const [x, , z] = f.P(u, v, 0); return [x, z]; };
        for (const [u0, u1, v0, v1] of [[13.2, 25.6, 0.9, 2.6], [12.6, 15.4, 8.5, 13], [27, 33.4, 0.4, 4], [33.4, 35.6, -11, 0.4]]) {
            patch([P(u0 - 0.15, v0 - 0.15), P(u1 + 0.15, v0 - 0.15), P(u1 + 0.15, v1 + 0.15), P(u0 - 0.15, v1 + 0.15)], KERB, 0.05);
            patch([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], GRASS, 0.08);
        }
        for (let u = 16.4; u < 30; u += 2.6) patch([P(u, 8.4), P(u + 0.12, 8.4), P(u + 0.12, 13.2), P(u, 13.2)], WHITE, 0.05);
        for (let u = 0.4; u < 12.4; u += 2.6) patch([P(u, 8.4), P(u + 0.12, 8.4), P(u + 0.12, 13.2), P(u, 13.2)], WHITE, 0.05);
        for (const [u, v] of [[14, 1.8], [14, 10.6], [30.4, 2.2], [34.5, -3], [34.5, -8.5]]) {
            const [x, z] = P(u, v), g = at(x, z, u);
            bar(b.m, g.P(0, 0, 0), g.P(0, 0, 2.2), 0.04, TRUNK, 5); lathe(b.m, g, 0, 0, [[0.1, 1.5], [0.6, 2.2], [0.75, 2.9], [0.4, 3.8], [0.03, 4.4]], YOUNG, 7);
            lathe(b.m, g, 0, 0, [[0.22, 0], [0.16, 0.5], [0.06, 0.75]], BAG, 7);
            for (const [du, dv] of [[-0.6, 0], [0.6, 0]]) bar(b.m, g.P(du, dv, -0.1), g.P(du, dv, 1.3), 0.035, WOOD, 4);
            frameBox(b.m, g, -0.6, 0.6, -0.02, 0.02, 1.15, 1.25, WOOD); frameBox(b.solid, g, -0.6, 0.6, -0.08, 0.08, -0.2, 1.5, WOOD);
        }
    }

    // ---- the covered walk over the car park to IKEA's doors
    {
        const x0 = 1438.6, z0 = 4.6, x1 = 1491, z1 = 60.6, len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 5), W = 1.35;
        const f = new LocalFrame(x0, z0, Math.atan2(z1 - z0, x1 - x0), 0);
        for (let i = 0; i < n; i++) {
            const u0 = (len * i) / n, u1 = (len * (i + 1)) / n, h = (u: number) => { const [x, , z] = f.P(u, 0, 0); return lay.y(x, z) + 2.75; };
            const y0 = h(u0), y1 = h(u1);
            for (const m of [b.m, b.solid]) {
                m.quad(f.P(u0, -W, y0 + 0.34), f.P(u1, -W, y1 + 0.34), f.P(u1, W, y1 + 0.34), f.P(u0, W, y0 + 0.34), CANOPY, [0, 1, 0]);
                m.quad(f.P(u0, -W, y0), f.P(u1, -W, y1), f.P(u1, W, y1), f.P(u0, W, y0), UNDER, [0, -1, 0]);
                for (const s of [-1, 1]) m.quad(f.P(u0, s * W, y0), f.P(u1, s * W, y1), f.P(u1, s * W, y1 + 0.36), f.P(u0, s * W, y0 + 0.36), CANOPY, f.N(0, s, 0));
            }
            for (const [u, yy] of i + 1 === n ? [[u0 + 0.12, y0], [u1 - 0.12, y1]] : [[u0 + 0.12, y0]]) for (const s of [-1, 1]) for (const m of [b.m, b.solid]) frameBox(m, f, u - 0.06, u + 0.06, s * (W - 0.14) - 0.06, s * (W - 0.14) + 0.06, yy - 3.2, yy, POST);
        }
        for (const [u, yy, d] of [[0, lay.y(x0, z0) + 2.75, -1], [len, lay.y(x1, z1) + 2.75, 1]]) b.m.quad(f.P(u, -W, yy), f.P(u, W, yy), f.P(u, W, yy + 0.36), f.P(u, -W, yy + 0.36), CANOPY, f.N(d, 0, 0));
    }

    // ---- the boulder wall on the grass beside the lane, a bench by it
    {
        const x0 = 1429, z0 = 11, x1 = 1424.6, z1 = 34, len = Math.hypot(x1 - x0, z1 - z0), f = new LocalFrame(x0, z0, Math.atan2(z1 - z0, x1 - x0), 0);
        for (const [row, [w, y0, hgt]] of ([[0.45, -0.25, 0.52], [0.38, 0.24, 0.3], [0.3, 0.5, 0.28]] as const).entries()) for (let u = row * 0.22, i = 0; u < len - 0.3; i++) {
            const [x, , z] = f.P(u, 0, 0), r = placeChance(x, z, row + 1), l = 0.28 + r * 0.4, g = new LocalFrame(x, z, f.angle + (r - 0.5) * 0.45, b.y(x, z));
            frameBox(b.m, g, 0, l, -w * (0.8 + r * 0.3), w * (1.1 - r * 0.3), y0, y0 + hgt * (0.85 + 0.35 * placeChance(z, x)), STONES[Math.floor(placeChance(x, z, row + 7) * 4.99)]);
            u += l * 0.97;
        }
        const g = new LocalFrame(x0, z0, f.angle, b.y((x0 + x1) / 2, (z0 + z1) / 2));
        frameBox(b.solid, g, 0, len, -0.4, 0.4, -0.5, 0.85, GREY);
    }
    bench(b, 1431.6, 14.6, Math.atan2(23, -4.4) + Math.PI, 1.8);

    // ---- the roundabout by IKEA: a low heap of boulders in the grass of its island, birches round it
    for (const [x, z, r, up] of [[1391.6, 193.2, 0.95, 0.25], [1392.9, 192.2, 0.75], [1390.3, 192.4, 0.7], [1391.2, 194.8, 0.8], [1393, 194.2, 0.6], [1389.7, 194, 0.55], [1391.9, 191.4, 0.6], [1393.9, 193.1, 0.45], [1390.1, 195.4, 0.4]] as [number, number, number, number?][]) boulder(b, x, z, r, up);

    // ---- birches, four of them on that island
    const trees = buildTrees(ctx.props.tile, ([[1386.8, 190.4], [1394.6, 187.8], [1397, 196.4], [1388.4, 199], [1429.8, 3.4], [1426.8, 8.4], [1424.2, 40], [1356.6, 221.4], [1309.6, 176.6], [1291, 146.4]] as XZ[]).map(([x, z]) => {
        const s = 0.42 * (0.9 + 0.2 * placeChance(x, z)), y = b.y(x, z);
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
        return { sp: 'birch' as const, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * 1.1, hsl: [0.19, 0.45, 0.72] as [number, number, number] };
    }));

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const sheetGeo = sheet.geometry(), sheetMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false });
    const mesh = new Mesh(geo, mat), clear = new Mesh(sheetGeo, sheetMat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +5_-1';
    root.add(mesh, clear, ...signs.meshes, ...(trees ? [trees.object] : []));
    addLamps('handelsplatsen +5_-1', lamps);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { removeLamps('handelsplatsen +5_-1'); trees?.dispose(); geo.dispose(); mat.dispose(); sheetGeo.dispose(); sheetMat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
