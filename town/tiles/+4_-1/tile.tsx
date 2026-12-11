// Hand-placed things for tile +4_-1, round Friskis&Svettis: the gravel by its walls, the green turf
// and the bike racks in front, the birches and boulders along the path, the flag, and the ball
// net along the pitch across the street. Sources and guesses in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, bar, bench, frameBox, lathe, litterBin, placeChance, type V3, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { flag, type Lamp } from './lot.ts';
import { townMap } from './marks.ts';
import { Stamps } from './stamp.ts';

type XZ = [number, number];
const GALV = new Color('#a3a9ac'), BLACK = new Color('#2a2c2e'), RED = new Color('#d2312b'), GRAVEL = new Color('#57565a'), TURF = new Color('#4c8a4f'), EDGE = new Color('#4a3f36'), PAVING = new Color('#9d9a95'), STONE = new Color('#3f4142'), BARK = new Color('#d8d4ca'), WOOD = new Color('#7b5a3c'), HUT = new Color('#d5d0c2'), ROOF = new Color('#3c3835'), NET = new Color('#7d8886'), CABINET = new Color('#8d979a'), YELLOW = new Color('#e0b21c');

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.heightAt, month: Number(environment.date.slice(5, 7)) };
    const ground = new MeshBuilder(), net = new MeshBuilder(), signs = new Stamps(), lamps: Lamp[] = [];
    const at = (x: number, z: number, angle: number) => new LocalFrame(x, z, angle, b.y(x, z));

    // ---- Friskis&Svettis's frame: u along the south front from its west corner, v out to the south
    const f = new LocalFrame(1224.2, 115, Math.atan2(7.6, 39.7), 0), P = (u: number, v: number): XZ => { const [x, , z] = f.P(u, v, 0); return [x, z]; };
    /** A patch of ground following the terrain. */
    const patch = (u0: number, u1: number, v0: number, v1: number, c: Color, up: number) => {
        const nu = Math.ceil((u1 - u0) / 1.5), nv = Math.ceil((v1 - v0) / 1.5);
        const g = (i: number, j: number): V3 => { const [x, z] = P(u0 + ((u1 - u0) * i) / nu, v0 + ((v1 - v0) * j) / nv); return [x, b.y(x, z) + up, z]; };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) ground.quad(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1), c, [0, 1, 0]);
    };
    patch(40.4, 44.6, -51.6, 1, GRAVEL, 0.05);
    patch(15.2, 41, -62, -51.6, GRAVEL, 0.05);
    patch(0, 15.2, -60, -57.5, GRAVEL, 0.05);
    patch(0, 30, -4.5, 5.5, PAVING, 0.05);
    // the green turf for training outdoors, a timber edge round it, a frame to hang from
    patch(30.5, 40.5, 0.6, 8, TURF, 0.06);
    for (const [u0, u1, v0, v1] of [[30.4, 40.6, 8, 8.16], [30.34, 30.5, 0.6, 8.16], [40.5, 40.66, 0.6, 8.16]]) { const [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2), g = new LocalFrame(x, z, f.angle, b.y(x, z)); frameBox(b.m, g, (u0 - u1) / 2, (u1 - u0) / 2, (v0 - v1) / 2, (v1 - v0) / 2, -0.2, 0.2, EDGE); }
    {
        const [x, z] = P(35.5, 3), g = at(x, z, f.angle);
        for (const u of [-2.4, 0, 2.4]) for (const v of [-0.6, 0.6]) { bar(b.m, g.P(u, v, -0.1), g.P(u, v, 2.5), 0.045, BLACK, 6); frameBox(b.solid, g, u - 0.06, u + 0.06, v - 0.06, v + 0.06, -0.2, 2.5, BLACK); }
        for (const v of [-0.6, 0.6]) bar(b.m, g.P(-2.4, v, 2.46), g.P(2.4, v, 2.46), 0.03, BLACK, 5);
        for (const u of [-2.4, 0, 2.4]) bar(b.m, g.P(u, -0.6, 2.46), g.P(u, 0.6, 2.46), 0.03, BLACK, 5);
    }
    // bike racks before the open corner
    for (let u = 0.8; u < 7.2; u += 0.75) {
        const [x, z] = P(u, 3.4), g = at(x, z, f.angle + Math.PI / 2);
        bar(b.m, g.P(-0.35, 0, 0), g.P(-0.35, 0, 0.75), 0.02, GALV, 4); bar(b.m, g.P(0.35, 0, 0), g.P(0.35, 0, 0.75), 0.02, GALV, 4); bar(b.m, g.P(-0.35, 0, 0.75), g.P(0.35, 0, 0.75), 0.02, GALV, 4);
        frameBox(b.solid, g, -0.37, 0.37, -0.03, 0.03, -0.1, 0.77, GALV);
    }
    litterBin(b, ...P(13.6, 1.4), f.angle);
    bench(b, ...P(-1.4, 4.6), f.angle + Math.PI, 1.8);
    flag(b, 1229, 127.6, 0.5, RED, 10.5, 1.9, 1.2);

    // ---- boulders, a lamp with two heads, a cabinet and a marker post by the path
    for (const [x, z, r] of [[1225.6, 128.2, 0.75], [1227.4, 129.1, 0.6], [1228.6, 128.5, 0.5], [1246.6, 132.6, 0.7], [1234.6, 131, 0.55]]) {
        const g = at(x, z, x);
        lathe(b.m, g, 0, 0, [[r * 1.15, -0.1], [r * 1.2, r * 0.35], [r * 0.95, r * 0.75], [r * 0.4, r * 0.88], [0.02, r * 0.9]], STONE, 6);
        frameBox(b.solid, g, -r, r, -r, r, -0.2, r * 0.85, STONE);
    }
    {
        const g = at(1223.4, 135.4, 0.5);
        bar(b.m, g.P(0, 0, -0.2), g.P(0, 0, 7), 0.075, BLACK, 6);
        for (const [d, y] of [[-1, 6.9], [1, 6.2]]) {
            bar(b.m, g.P(0, 0, y), g.P(d * 0.7, 0, y + 0.1), 0.035, BLACK, 4);
            lathe(b.m, g, d * 0.75, 0, [[0.34, y - 0.02], [0.28, y + 0.14], [0.05, y + 0.22]], BLACK, 8);
            const [x, yy, z] = g.P(d * 0.75, 0, y - 0.1);
            lamps.push({ x, y: yy, z, r: 11, k: 0.8 });
        }
        frameBox(b.solid, g, -0.1, 0.1, -0.1, 0.1, -0.2, 4, BLACK);
    }
    { const g = at(1225.4, 145.2, 0.16); frameBox(b.m, g, -0.45, 0.45, -0.22, 0.22, -0.1, 1.05, CABINET); frameBox(b.solid, g, -0.45, 0.45, -0.22, 0.22, -0.1, 1.05, CABINET); }
    { const g = at(1224.2, 144.9, 0); for (const [y0, y1, c] of [[-0.1, 0.5, BLACK], [0.5, 0.8, YELLOW], [0.8, 1.1, BLACK], [1.1, 1.4, YELLOW], [1.4, 1.6, BLACK]] as const) frameBox(b.m, g, -0.05, 0.05, -0.05, 0.05, y0, y1, c); frameBox(b.solid, g, -0.06, 0.06, -0.06, 0.06, -0.1, 1.6, BLACK); }

    // ---- the town map under its little roof across the street
    {
        const g = at(1246.5, 178, f.angle + Math.PI);
        for (const u of [-1.2, 1.2]) { frameBox(b.m, g, u - 0.06, u + 0.06, -0.06, 0.06, -0.2, 2.3, WOOD); frameBox(b.solid, g, u - 0.08, u + 0.08, -0.08, 0.08, -0.2, 2.3, WOOD); }
        frameBox(b.m, g, -1.15, 1.15, -0.03, 0.03, 0.8, 2.15, WOOD); frameBox(b.solid, g, -1.15, 1.15, -0.04, 0.04, 0.6, 2.2, WOOD);
        for (const d of [-1, 1]) b.m.quad(g.P(-1.5, 0, 2.65), g.P(1.5, 0, 2.65), g.P(1.5, d * 0.65, 2.3), g.P(-1.5, d * 0.65, 2.3), ROOF, g.N(0, d * 0.4, 1));
        for (const d of [-1, 1]) b.m.quad(g.P(-1.5, 0, 2.63), g.P(1.5, 0, 2.63), g.P(1.5, d * 0.65, 2.28), g.P(-1.5, d * 0.65, 2.28), WOOD, g.N(0, 0, -1));
        signs.add([[g.P(-1.1, 0.045, 0.85), g.P(1.1, 0.045, 0.85)]], 1.25, townMap);
    }

    // ---- the pitch across the street: the ball net along its side, the hut by its corner
    {
        const A: XZ = [1222.6, 50], B: XZ = [1209, 114], len = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.round(len / 6), H = 4.5;
        for (let i = 0; i < n; i++) {
            const p = (t: number, y: number): V3 => { const x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t; return [x, b.y(x, z) + y, z]; }, t0 = i / n, t1 = (i + 1) / n, nrm: V3 = [B[1] - A[1], 0, A[0] - B[0]];
            for (const t of i + 1 === n ? [t0, t1] : [t0]) bar(b.m, p(t, -0.2), p(t, H), 0.05, NET, 5);
            bar(b.m, p(t0, H), p(t1, H), 0.015, NET);
            net.quad(p(t0, 0.05), p(t1, 0.05), p(t1, H), p(t0, H), NET, nrm); b.solid.quad(p(t0, -0.2), p(t1, -0.2), p(t1, H), p(t0, H), NET, nrm);
        }
        const g = at(1196.5, 121.5, f.angle);
        frameBox(b.m, g, -2.6, 2.6, -1.8, 1.8, -0.4, 2.4, HUT); frameBox(b.m, g, -0.5, 0.5, 1.8, 1.84, 0, 2.05, CABINET); frameBox(b.solid, g, -2.6, 2.6, -1.8, 1.8, -0.4, 2.6, HUT);
        for (const d of [-1, 1]) for (const [y, c] of [[0, ROOF], [-0.05, WOOD]] as const) b.m.quad(g.P(-3, 0, 3.15 + y), g.P(3, 0, 3.15 + y), g.P(3, d * 2.3, 2.3 + y), g.P(-3, d * 2.3, 2.3 + y), c, g.N(0, d * 0.37, y ? -1 : 1));
        for (const u of [-2.6, 2.6]) b.m.tri(g.P(u, -1.8, 2.4), g.P(u, 1.8, 2.4), g.P(u, 0, 3.1), HUT, g.N(Math.sign(u), 0, 0));
    }

    // ---- birches along the path
    const trees = buildTrees(ctx.props.tile, ([[1219, 128.6], [1223.4, 130.6], [1226.6, 133.4], [1232.4, 136.8], [1243.2, 139.4], [1246.8, 137], [1248.6, 140.6]] as XZ[]).map(([x, z]) => {
        const s = 0.5 * (0.88 + 0.24 * placeChance(x, z)), y = b.y(x, z);
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
        return { sp: 'birch' as const, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * 1.15, hsl: [0.2, 0.45, 0.72] as [number, number, number] };
    }));

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const groundGeo = ground.geometry(), groundMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const netGeo = net.geometry(), netMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false });
    const mesh = new Mesh(geo, mat), floor = new Mesh(groundGeo, groundMat), sheet = new Mesh(netGeo, netMat);
    mesh.castShadow = mesh.receiveShadow = floor.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +4_-1';
    root.add(mesh, floor, sheet, ...signs.meshes, ...(trees ? [trees.object] : []));
    addLamps('handelsplatsen +4_-1', lamps);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { removeLamps('handelsplatsen +4_-1'); trees?.dispose(); for (const x of [geo, mat, groundGeo, groundMat, netGeo, netMat]) x.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
