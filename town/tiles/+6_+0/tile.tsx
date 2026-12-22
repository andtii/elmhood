// Hand-placed things for tile +6_+0, the north-east half of Handelsplatsen: the car parks in front of
// 157 and Live! (lamps, notice boards, row signs, bollards), barrels along the shop fronts, the
// flags, the roundabout's birches and the roundpole fence round the field by it, the advert pillar,
// and the padel hall's outdoor courts. Sources and guesses in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import {
    LocalFrame, MeshBuilder, Stamps, bar, bench, billboard, bollard, flagpole, flowerBarrel, frameBox, freightContainer, meshFence, picnicTable,
    placeChance, planter, tallLamp, drawWillys, type SignStyle, type Yard,
} from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';

type XZ = [number, number];
const RED = '#c8262b', BARK = new Color('#d8d4ca'), POLE = new Color('#958876'), POLE_DARK = new Color('#7a6e5f'), BLACK = new Color('#232426'), GALV = new Color('#a3a9ac'), GREEN = new Color('#1f5a44'), COURT = new Color('#2f6fae'), TURF_LINE = new Color('#e8eef2');

const flagText = (text: string, bg: string): SignStyle => ({ bg, draw: (c, w, h) => {
    c.fillStyle = '#f4f3f0'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.font = `900 ${w * 0.78}px "Helvetica Neue", Helvetica, Arial, sans-serif`; c.fillText(text, 0, 0, h * 0.86);
} });
const willysFlag: SignStyle = { bg: '#f1f0ec', draw: (c, w, h) => { c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.translate(-h * 0.4, -w * 0.31); drawWillys(c, h * 0.8, w * 0.62); } };
/** Live!'s dark notice board. */
const liveBoard: SignStyle = { bg: '#2c2f33', draw: (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8c21e';
    c.font = `800 ${h * 0.4}px "Gill Sans", "Trebuchet MS", Helvetica, Arial, sans-serif`; c.fillText('Live!', w * 0.3, h * 0.4, w * 0.5);
    c.fillStyle = '#474c52'; c.fillRect(w * 0.62, h * 0.12, w * 0.3, h * 0.76);
} };
/** The shops' own board: a few posters. */
const posters: SignStyle = { bg: '#d9dcdc', draw: (c, w, h) => {
    for (const [i, col] of ['#4aa3c9', '#e0b43a', '#7bb661', '#d8734a'].entries()) { c.fillStyle = col; c.fillRect(w * (0.05 + i * 0.235), h * 0.12, w * 0.2, h * 0.76); }
} };
/** The red sign that says which row one has parked in. */
const row = (n: number): SignStyle => ({ bg: RED, draw: (c, w, h) => {
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${h * 0.6}px Helvetica, Arial, sans-serif`; c.fillText('A', w / 2, h * 0.4); c.font = `700 ${h * 0.2}px Helvetica, Arial, sans-serif`; c.fillText(String(n), w / 2, h * 0.84);
} });
/** The pillar's purple poster. */
const pillar: SignStyle = { bg: '#4b2a6b', draw: (c, w, h) => {
    c.fillStyle = '#6f8f5a'; c.fillRect(w * 0.1, h * 0.14, w * 0.8, h * 0.28); c.fillStyle = '#8a8f7c'; c.fillRect(w * 0.1, h * 0.54, w * 0.8, h * 0.28);
    c.fillStyle = '#ffffff'; c.fillRect(w * 0.1, h * 0.06, w * 0.7, h * 0.03); c.fillRect(w * 0.1, h * 0.46, w * 0.6, h * 0.03); c.fillRect(w * 0.62, h * 0.88, w * 0.28, h * 0.06);
} };

/** A roundpole fence: pairs of posts, and poles leaning between them all the same way. */
function roundpole(b: Yard, pts: readonly XZ[]) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
        const at = (t: number, y: number, side = 0): [number, number, number] => { const x = x0 + ux * t - uz * side, z = z0 + uz * t + ux * side; return [x, b.y(x, z) + y, z]; };
        for (let t = 0; t <= L; t += 1.8) for (const d of [-0.12, 0.12]) bar(b.m, at(t, -0.2, d), at(t, 1.25 + 0.1 * placeChance(x0 + t, z0), d), 0.035, POLE_DARK);
        for (let t = -2.4; t < L - 0.4; t += 0.42) {
            const s = Math.max(0, t), e = Math.min(L, t + 3.4);
            bar(b.m, at(s, 0.08 + ((s - t) / 3.4) * 0.95), at(e, 0.08 + ((e - t) / 3.4) * 0.95), 0.032, placeChance(x0 + t, z1) > 0.5 ? POLE : POLE_DARK);
        }
        b.solid.quad(at(0, -0.3), at(L, -0.3), at(L, 1.1), at(0, 1.1), POLE, [-uz, 0, ux]);
    }
}

/** Two padel courts side by side on a pitch: blue carpet, glass and mesh round it, a net across. */
function courts(b: Yard, glass: MeshBuilder, r: readonly XZ[]) {
    const lerp = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const on = (p: XZ, y: number): [number, number, number] => [p[0], b.y(...p) + y, p[1]];
    const n = 8;
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
        const c = (s: number, t: number) => on(lerp(lerp(r[0], r[1], s), lerp(r[3], r[2], s), t), 0.05);
        b.m.quad(c(i / n, k / n), c((i + 1) / n, k / n), c((i + 1) / n, (k + 1) / n), c(i / n, (k + 1) / n), COURT, [0, 1, 0]);
    }
    meshFence(b, glass, [r[0], r[1], r[2], r[3], r[0]], 3);
    const m0 = lerp(r[0], r[1], 0.5), m1 = lerp(r[3], r[2], 0.5), wide = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), deep = Math.hypot(r[3][0] - r[0][0], r[3][1] - r[0][1]);
    const net = wide >= deep ? [m0, m1] : [lerp(r[0], r[3], 0.5), lerp(r[1], r[2], 0.5)];
    glass.quad(on(net[0], 0.1), on(net[1], 0.1), on(net[1], 0.92), on(net[0], 0.92), BLACK, [0, 0, 1]);
    bar(b.m, on(net[0], 0.92), on(net[1], 0.92), 0.025, TURF_LINE);
}

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.topAt, month: Number(environment.date.slice(5, 7)) };
    /** the same, laid on the terrain as before: what follows the ground along a line or over an area (paving, paint, fences, rails), so a kerb doesn't step it */
    const lay: Yard = { ...b, y: ctx.props.heightAt };
    const sheet = new MeshBuilder(), signs = new Stamps(), lamps: Lamp[] = [];

    // ---- in front of 157 and Shoes & Bags: u along the front from its north-west corner, v out
    const F = new LocalFrame(1602.7, -240.1, Math.atan2(63.8, 57.4), 0), P = (u: number, v: number): XZ => { const [x, , z] = F.P(u, v, 0); return [x, z]; };
    for (const [u, v] of [[45, 24], [45, 52], [78.2, 20], [78.2, 46], [98.2, 30], [61, 66]]) tallLamp(b, ...P(u, v), F.angle, lamps);
    signs.add([[61, 20], [28.5, 30]].flatMap(([u, v]) => billboard(b, ...P(u, v), F.angle + Math.PI / 2, 4.2, 2)), 1.88, posters);
    for (const [i, u] of [4, 15.5, 21.5, 34, 50.5, 57, 63.5, 78.5, 84.5].entries()) (i % 3 === 2 ? planter(b, ...P(u, 5.8), F.angle, i) : flowerBarrel(b, ...P(u, 5.8), u));
    for (const u of [51, 60.4]) bench(b, ...P(u, 0.7), F.angle + Math.PI, 1.8);
    // the bins behind it
    for (let i = 0; i < 5; i++) { const [x, z] = P(73 + i * 2.6, -45), g = new LocalFrame(x, z, F.angle, b.y(x, z)); frameBox(b.m, g, -0.9, 0.9, -0.6, 0.6, 0.1, 1.25, GREEN); frameBox(b.m, g, -0.95, 0.95, -0.65, 0.65, 1.25, 1.33, BLACK); frameBox(b.solid, g, -0.9, 0.9, -0.6, 0.6, -0.2, 1.3, GREEN); }

    // ---- along Handelsvägen 6
    for (const [x, z, a] of [[1541, -196.5, -0.53], [1556, -205, -0.53], [1572, -214.5, -0.53]] as const) bench(b, x, z, a, 1.8);
    for (const [x, z] of [[1511.5, -226], [1513, -229.5], [1514.2, -233]] as const) picnicTable(b, x, z, -0.5);

    // ---- in front of Live!: u along its front from the north-east corner, v out
    const G = new LocalFrame(1658.7, -69.8, Math.atan2(35.7, -40.2), 0), Q = (u: number, v: number): XZ => { const [x, , z] = G.P(u, v, 0); return [x, z]; };
    // (just inside the canopy's posts: the car park's lane runs right along them)
    for (let u = -8; u < 59; u += 1.75) bollard(b, ...Q(u, 5.7));
    for (const [u, v] of [[1.8, 22], [1.8, 46], [36.2, 18], [36.2, 42], [55, 24], [18.6, 60]]) tallLamp(b, ...Q(u, v), G.angle, lamps);
    signs.add([[18.6, 24], [-16, 22]].flatMap(([u, v]) => billboard(b, ...Q(u, v), G.angle + Math.PI / 2, 4.2, 2)), 1.88, liveBoard);
    for (const [i, u] of [1.8, 18.6, 36.2, 55].entries()) {
        const [x, z] = Q(u, 12.9), g = new LocalFrame(x, z, G.angle, b.y(x, z));
        bar(b.m, g.P(0, 0, -0.2), g.P(0, 0, 2.6), 0.04, GALV, 4);
        frameBox(b.m, g, -0.38, 0.38, -0.38, 0.38, 2.5, 3.26, new Color(RED));
        frameBox(b.solid, g, -0.06, 0.06, -0.06, 0.06, -0.2, 2.6, GALV);
        signs.add([[g.P(-0.38, 0.39, 2.5), g.P(0.38, 0.39, 2.5)], [g.P(0.38, -0.39, 2.5), g.P(-0.38, -0.39, 2.5)]], 0.76, row(i + 1));
    }

    // ---- flags: 157's by their own lane, the centre's red ones on the corner, Willys' along Handelsvägen
    signs.add(([[1533, -185.4], [1534.6, -187], [1535.8, -184.9], [1538, -186], [1546.2, -188.4], [1548.2, -187.4], [1548.8, -189], [1550, -186]] as XZ[]).flatMap(([x, z]) => flagpole(b, x, z, 0.2, new Color('#3a3b3d'), 8.4, 1.3, 3)), 2.8, flagText('157', '#3a3b3d'));
    for (const [x, z] of [[1517.6, -200], [1518.8, -203], [1520, -206], [1519.8, -198.6], [1521, -201.4], [1522.2, -204.4], [1523.6, -196.2], [1524.4, -192.8]]) flagpole(b, x, z, 0.5, new Color('#c8443f'), 8.2, 1.6, 1.1);
    signs.add(([[1511.4, -163.4], [1512, -160.8], [1512.8, -158.2], [1513.6, -155.6], [1514.4, -153], [1515.2, -150.4]] as XZ[]).flatMap(([x, z]) => flagpole(b, x, z, 0.3, new Color('#f1f0ec'), 8.8, 1.1, 3.6)), 3.4, willysFlag);

    // ---- the advert pillar, and the field by the roundabout with its yellow container
    {
        const g = new LocalFrame(1527, -164.4, 0.12, b.y(1527, -164.4));
        frameBox(b.m, g, -0.5, 0.5, -0.12, 0.12, -0.2, 0.7, BLACK); frameBox(b.m, g, -0.85, 0.85, -0.16, 0.16, 0.7, 3.1, BLACK);
        frameBox(b.solid, g, -0.85, 0.85, -0.16, 0.16, -0.2, 3.1, BLACK);
        signs.add([[g.P(-0.72, 0.17, 0.84), g.P(0.72, 0.17, 0.84)], [g.P(0.72, -0.17, 0.84), g.P(-0.72, -0.17, 0.84)]], 2.12, pillar);
    }
    freightContainer(b, 1535.2, -154.2, Math.atan2(4.6, 4.5), 6, new Color('#d9c23a'));
    roundpole(lay, [[1529.4, -160], [1528.8, -155.5], [1532.2, -143], [1536, -134.5], [1541.5, -130.6], [1549, -131.2], [1558, -127], [1566, -121.4], [1578, -120.8]]);

    // ---- the padel courts
    courts(lay, sheet, [[1697, -132], [1684.4, -146], [1692.4, -152.8], [1705, -139]]);
    courts(lay, sheet, [[1680, -152], [1668.4, -164.8], [1675.4, -171.6], [1687.4, -159]]);

    // ---- birches on the roundabout and by the flags
    const trees = buildTrees(ctx.props.tile, ([[1544.5, -114], [1547, -118.5], [1551.5, -111.5], [1552.6, -116.5], [1526.6, -199.4], [1523.4, -209.6], [1541.4, -190], [1544, -191.6], [1556.6, -196.6]] as XZ[]).map(([x, z]) => {
        const s = 0.42 * (0.9 + 0.2 * placeChance(x, z)), y = b.y(x, z);
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
        return { sp: 'birch' as const, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * 1.1, hsl: [0.19, 0.45, 0.72] as [number, number, number] };
    }));

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const sheetGeo = sheet.geometry(), sheetMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false });
    const mesh = new Mesh(geo, mat), clear = new Mesh(sheetGeo, sheetMat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +6_+0';
    root.add(mesh, clear, ...signs.meshes, ...(trees ? [trees.object] : []));
    addLamps('handelsplatsen +6_+0', lamps);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { removeLamps('handelsplatsen +6_+0'); trees?.dispose(); geo.dispose(); mat.dispose(); sheetGeo.dispose(); sheetMat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
