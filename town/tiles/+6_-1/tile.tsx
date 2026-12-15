// Hand-placed things for tile +6_-1, round IKEA: the covered walk from Live!, the hedge, bays and
// bollards before the front, lamps and row signs in the car park, the loading yard's trailers and
// compactors, the curved wall by the docks. Sources and guesses in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, bar, bench, frameBox, hedge, lathe, litterBin, type V3, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { planter, rampWall, tallLamp, trolleyShelter, type Lamp } from './lot.ts';
import { rowSign } from './ikea.ts';
import { Stamps } from './stamp.ts';

type XZ = [number, number];
const GALV = new Color('#a3a9ac'), CANOPY = new Color('#7d858b'), UNDER = new Color('#5f666c'), POST = new Color('#8b9196'), WHITE = new Color('#e9e9e6'), PAINT = new Color('#dededa'), RED = new Color('#cf2430'), BLUE = new Color('#2b66bf'), DEEP = new Color('#1d4a92'), BLACK = new Color('#232426'), GRASS = new Color('#66823f'), GREY = new Color('#8d9296'), KIOSK = new Color('#9a9d9c'), FLAG = new Color('#1f5fae'), CROSS = new Color('#f6c90e');
/** The store's own frame (buildings/w260544413): u along the front from its north corner, v out from it. */
const STORE = new LocalFrame(1589.95, -2.25, Math.atan2(71.26, -75.93), 0);
const P = (u: number, v: number): XZ => { const [x, , z] = STORE.P(u, v, 0); return [x, z]; };

/** A lorry trailer, `l` long along u from its back (u = 0); with the lorry itself if it has one. */
function trailer(b: Yard, x: number, z: number, angle: number, l: number, colour: Color, lorry = false) {
    const f = new LocalFrame(x, z, angle, b.y(x, z)), end = lorry ? l + 3.6 : l;
    frameBox(b.m, f, 0, l, -1.25, 1.25, 1.1, 3.9, colour); frameBox(b.m, f, 0.2, l - 0.2, -0.5, 0.5, 0.75, 1.1, BLACK);
    const wheel = (u: number) => { for (const v of [-1.1, 1.1]) {
        bar(b.m, f.P(u, v - 0.16, 0.5), f.P(u, v + 0.16, 0.5), 0.5, BLACK, 10);
        const o = v + Math.sign(v) * 0.16, rim = (k: number, r: number): V3 => f.P(u + Math.cos(k * 0.6283) * r, o + Math.sign(v) * (r < 0.4 ? 0.01 : 0), 0.5 + Math.sin(k * 0.6283) * r);
        for (let k = 0; k < 10; k++) for (const [r, c] of [[0.5, BLACK], [0.26, GALV]] as const) b.m.tri(f.P(u, o + Math.sign(v) * (r < 0.4 ? 0.01 : 0), 0.5), rim(k, r), rim(k + 1, r), c, f.N(0, Math.sign(v), 0));
    } };
    for (const u of [2, 3.3, 4.6]) wheel(u);
    if (lorry) {
        frameBox(b.m, f, l + 0.5, l + 2.9, -1.2, 1.2, 0.6, 3.2, WHITE); frameBox(b.m, f, l + 2.2, l + 2.92, -1.1, 1.1, 1.8, 2.8, BLACK); frameBox(b.m, f, l - 1.5, l + 2.9, -0.6, 0.6, 0.5, 0.9, BLACK);
        wheel(l - 1); wheel(l + 2.2);
    } else for (const v of [-0.8, 0.8]) frameBox(b.m, f, l - 2.4, l - 2.2, v - 0.1, v + 0.1, 0, 1.1, GALV);
    frameBox(b.solid, f, 0, end, -1.25, 1.25, -0.3, 3.9, colour);
}

/** A blue rubbish compactor, its long side along u. */
function compactor(b: Yard, x: number, z: number, angle: number) {
    const f = new LocalFrame(x, z, angle, b.y(x, z));
    frameBox(b.m, f, 0, 4.2, -1.2, 1.2, 0.15, 2.1, BLUE); frameBox(b.m, f, 4.2, 6, -1.05, 1.05, 0.15, 1.6, DEEP);
    b.m.quad(f.P(4.2, -1.05, 2.6), f.P(6, -1.05, 1.6), f.P(6, 1.05, 1.6), f.P(4.2, 1.05, 2.6), BLUE, f.N(0.5, 0, 0.85));
    for (let u = 0.4; u < 4; u += 0.7) for (const v of [-1.26, 1.2]) frameBox(b.m, f, u, u + 0.12, v, v + 0.06, 0.2, 2.05, DEEP);
    frameBox(b.solid, f, 0, 6, -1.2, 1.2, -0.3, 2.1, BLUE);
}

/** A black bollard with a white band. */
function bollard(b: Yard, x: number, z: number) {
    const f = new LocalFrame(x, z, 0, b.y(x, z));
    lathe(b.m, f, 0, 0, [[0.09, -0.1], [0.09, 0.94], [0.06, 1], [0.005, 1.005]], BLACK, 7); bar(b.m, f.P(0, 0, 0.76), f.P(0, 0, 0.84), 0.095, WHITE, 7);
    frameBox(b.solid, f, -0.09, 0.09, -0.09, 0.09, -0.2, 1, BLACK);
}

/** A steel crash rail through points. */
function crashRail(b: Yard, pts: readonly XZ[]) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
        for (let k = 0; k < n; k++) {
            const at = (t: number): V3 => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return [x, b.y(x, z), z]; }, p = at(k / n), q = at((k + 1) / n), up = (v: V3, y: number): V3 => [v[0], v[1] + y, v[2]], nrm: V3 = [z0 - z1, 0, x1 - x0];
            bar(b.m, up(p, -0.2), up(p, 0.75), 0.06, GALV, 4);
            for (const y of [0.5, 0.66]) bar(b.m, up(p, y), up(q, y), 0.09, GALV, 4);
            b.solid.quad(up(p, -0.2), up(q, -0.2), up(q, 0.8), up(p, 0.8), GALV, nrm);
        }
    }
}

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.topAt, month: Number(environment.date.slice(5, 7)) };
    /** the same, laid on the terrain as before: what follows the ground along a line or over an area (paving, paint, fences, rails), so a kerb doesn't step it */
    const lay: Yard = { ...b, y: ctx.props.heightAt };
    const sheet = new MeshBuilder(), signs = new Stamps(), lamps: Lamp[] = [];
    const at = (x: number, z: number, angle: number) => new LocalFrame(x, z, angle, b.y(x, z));
    const A = STORE.angle;
    /** A flat strip painted on the ground, in the store's frame; split up, to lie on the slope. */
    const paint = (u0: number, u1: number, v0: number, v1: number, c = PAINT, up = 0.04) => {
        const nu = Math.max(1, Math.round((u1 - u0) / 3)), nv = Math.max(1, Math.round((v1 - v0) / 3));
        const c3 = (u: number, v: number): V3 => { const [x, z] = P(u, v); return [x, lay.y(x, z) + up, z]; };
        for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
            const ua = u0 + ((u1 - u0) * i) / nu, ub = u0 + ((u1 - u0) * (i + 1)) / nu, va = v0 + ((v1 - v0) * k) / nv, vb = v0 + ((v1 - v0) * (k + 1)) / nv;
            b.m.quad(c3(ua, va), c3(ub, va), c3(ub, vb), c3(ua, vb), c, [0, 1, 0]);
        }
    };

    // ---- the covered walk from Live! to the front's yellow canopy
    {
        const [x0, z0] = P(-10, 3), x1 = 1611.4, z1 = -28.6, len = Math.hypot(x1 - x0, z1 - z0), f = new LocalFrame(x0, z0, Math.atan2(z1 - z0, x1 - x0), b.y(x0, z0)), y = 4.1, W = 1.6;
        for (const m of [b.m, b.solid]) frameBox(m, f, 0, len, -W, W, y, y + 0.6, CANOPY);
        b.m.quad(f.P(0, -W, y - 0.01), f.P(len, -W, y - 0.01), f.P(len, W, y - 0.01), f.P(0, W, y - 0.01), UNDER, [0, -1, 0]);
        for (let u = 1; u < len; u += 5) for (const s of [-1, 1]) { bar(b.m, f.P(u, s * 1.2, -0.6), f.P(u, s * 1.2, y), 0.09, POST, 8); frameBox(b.solid, f, u - 0.1, u + 0.1, s * 1.2 - 0.1, s * 1.2 + 0.1, -0.6, y, POST); }
        for (const u of [6, 8.4]) { const p = f.P(u, -2.6, 0); bench(b, p[0], p[2], f.angle, 2); }
        for (const u of [4, 10.6]) { const p = f.P(u, -2.6, 0); planter(b, p[0], p[2], f.angle, u | 0); }
        const p = f.P(13, 2.4, 0); litterBin(b, p[0], p[2], f.angle);
    }

    // ---- before the front: bays inside the hedge, bollards along the kerb, bins, benches, the flags
    hedge(lay, [P(-6, 22), P(12, 22), P(30, 22), P(48, 22), P(60, 22)], 1.1, 0.95);
    for (let u = 2; u <= 36; u += 2.6) paint(u, u + 0.12, 12, 17);
    for (let u = -8; u < 100; u += 2.1) if (u < 44 || u > 52) bollard(b, ...P(u, 8.2));
    for (let u = 101; u < 139; u += 2.1) bollard(b, ...P(u, 12.4));
    for (let v = 8; v > -15; v -= 2.4) bollard(b, ...P(143, v));
    for (let u = 146; u < 182; u += 2.4) bollard(b, ...P(u, -8));
    for (let v = -22; v > -124; v -= 2.4) bollard(b, ...P(183, v));
    for (const u of [16, 33, 62, 98]) litterBin(b, ...P(u, 1), A);
    for (const u of [66, 80]) bench(b, ...P(u, 0.8), A, 2);
    for (const [u, v] of [[108, 8.4], [128, 8.4]]) planter(b, ...P(u, v), A, u | 0);
    for (const u of [105.5, 118, 132]) {
        const [x, z] = P(u, 10), g = at(x, z, A), y = 10.6;
        bar(b.m, g.P(0, 0, -0.2), g.P(0, 0, 12), 0.07, WHITE, 6); frameBox(b.solid, g, -0.1, 0.1, -0.1, 0.1, -0.2, 4, WHITE);
        for (const [a0, a1, y0, y1, c, t] of [[0.08, 2, 0, 1.2, FLAG, 0.005], [0.66, 0.9, 0, 1.2, CROSS, 0.012], [0.08, 2, 0.48, 0.72, CROSS, 0.012]] as const) for (const d of [-1, 1]) b.m.quad(g.P(a0, d * t, y + y0), g.P(a1, d * t, y + y0 - 0.1), g.P(a1, d * t, y + y1 - 0.1), g.P(a0, d * t, y + y1), c, g.N(0, d, 0));
    }
    // the two floodlight posts under the big letters
    for (const u of [148, 162]) { const [x, z] = P(u, -13.5), g = at(x, z, A); bar(b.m, g.P(0, 0, -0.2), g.P(0, 0, 5.6), 0.06, GALV, 6); frameBox(b.m, g, -0.8, 0.8, -0.12, 0.12, 5.5, 5.7, BLACK); frameBox(b.solid, g, -0.1, 0.1, -0.1, 0.1, -0.2, 3, GALV); }

    // ---- the car park: lamps, with the rows' letters on their posts
    const rows: [number, number, string][] = [[1533.5, 6.5, 'A'], [1520, 23.5, 'A'], [1508.5, 41, 'B']];
    for (const [x, z] of rows) tallLamp(b, x, z, A, lamps);
    for (const [x, z] of [[1667.6, 53.7], [1634.6, 15.7], [1703.6, 93.7]] as XZ[]) tallLamp(b, x, z, A + Math.PI / 2, lamps);
    for (const letter of ['A', 'B']) signs.add(rows.filter(([, , l]) => l === letter).flatMap(([x, z]) => [0, 1].map((k): [V3, V3] => {
        const g = at(x, z, A + (k * Math.PI) / 2);
        for (const t of [-0.16, 0.14]) frameBox(b.m, g, -0.45, 0.45, t, t + 0.02, 2.9, 3.8, RED);
        return [g.P(-0.44, 0.175, 2.92), g.P(0.44, 0.175, 2.92)];
    })), 0.86, rowSign(letter));
    // the lamps in the canopy's ceiling, and by the doors
    for (const [u, v] of [[6, 3], [24, 3], [42, 3], [60, 3], [78, 3], [95, 3], [109, 6], [116, 6], [123, 6]]) { const [x, z] = P(u, v); lamps.push({ x, y: b.y(x, z) + 3.9, z, r: 9, k: 0.7 }); }
    trolleyShelter(b, sheet, ...P(-2.4, -20), A + Math.PI / 2, 10, 2.2);

    // ---- lamps along the lane, the yard and the road
    for (const [x, z, a, h] of [[1604, 179, 2.4, 9], [1590, 194, 2.4, 9], [1673, 124, 2.4, 9], [1692.6, 148, -2.3, 9], [1668.5, 169, -2.2, 9], [1634.5, 194, -2.2, 9], [1520, 203, -2.4, 8], [1506, 188, -2.4, 8]] as const) tallLamp(b, x, z, a, lamps, false, h);

    // ---- the loading yard: trailers at the docks, compactors by the doors, a crash rail along the grass
    const D = A - Math.PI / 2;                                 // straight out from the yard's wall
    const dock = (a: number, out: number): XZ => P(107.9 - a, -130.7 - out);
    trailer(b, ...dock(39.4, 1), D, 12.5, BLUE); trailer(b, ...dock(55.4, 1), D, 13.2, WHITE); trailer(b, ...dock(66, 1), D, 13.2, WHITE, true);
    for (const a of [23.6, 27, 30.4]) compactor(b, ...dock(a, 0.8), D);
    crashRail(lay, [[1608, 172], [1609.4, 178], [1611.5, 186], [1614, 193], [1617.5, 199]]);
    {
        const [x, z] = [1672.5, 122], g = at(x, z, A);
        for (const m of [b.m, b.solid]) frameBox(m, g, -2, 2, -1.2, 1.2, -0.4, 2.4, KIOSK);
        frameBox(b.m, g, -2.15, 2.15, -1.35, 1.35, 2.4, 2.55, GREY); frameBox(b.m, g, -0.5, 0.5, 1.2, 1.24, 0, 2, GREY);
    }

    // ---- the curved concrete wall, and the grass outside it
    const curve: XZ[] = [[1682.4, 125.4], [1686.6, 124], [1690, 121.4], [1692.4, 118], [1693.4, 114], [1692.6, 110], [1690.4, 106.4]];
    for (let i = 0; i + 1 < curve.length; i++) rampWall(lay, curve[i], curve[i + 1], 2, 2);
    {
        const inner = curve, outer: XZ[] = [[1681, 141.5], [1686.4, 138.4], [1692.5, 133], [1698, 128], [1702.6, 123], [1699, 117.6], [1694.4, 110.8]], n = 4;
        const p = (i: number, k: number): V3 => { const x = inner[i][0] + ((outer[i][0] - inner[i][0]) * k) / n, z = inner[i][1] + ((outer[i][1] - inner[i][1]) * k) / n; return [x, lay.y(x, z) + 0.07, z]; };
        for (let i = 0; i + 1 < inner.length; i++) for (let k = 0; k < n; k++) b.m.quad(p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1), GRASS, [0, 1, 0]);
    }

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const sheetGeo = sheet.geometry(), sheetMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false });
    const mesh = new Mesh(geo, mat), clear = new Mesh(sheetGeo, sheetMat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +6_-1';
    root.add(mesh, clear, ...signs.meshes);
    addLamps('handelsplatsen +6_-1', lamps);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { removeLamps('handelsplatsen +6_-1'); geo.dispose(); mat.dispose(); sheetGeo.dispose(); sheetMat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
