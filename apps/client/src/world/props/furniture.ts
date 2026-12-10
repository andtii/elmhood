// Street furniture from the tile's props: Swedish street lamps, benches, bins, bike racks,
// traffic lights and signs. One InstancedMesh per model; models face +z (the prop's `a` yaw).
import { Color, Group, InstancedMesh, LOD, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type BufferGeometry, type Points } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { Geo, hsl, type V3 } from '../nature/geo.ts';
import { propMaterial } from '../nature/materials.ts';
import type { Trimesh } from '../tileMeshes.ts';
import { addLamps, bulb, lampHalos, removeLamps, type Lamp } from '../../sky/lamps.ts';

/** Camera distance from the tile centre beyond which street furniture is not drawn. */
export const PROPS_LOD_DISTANCE = 320;

const mat = propMaterial(0.45);
const glassMat = new MeshBasicMaterial({ toneMapped: false });
glassMat.color = bulb.value;
const GALV = hsl(0.58, 0.05, 0.62), DARK = hsl(0.6, 0.05, 0.16), BLACK = hsl(0, 0, 0.07);
const WOOD = hsl(0.07, 0.42, 0.42), GREEN = hsl(0.38, 0.35, 0.2), WHITE = hsl(0, 0, 0.92);
const RED = hsl(0.995, 0.75, 0.42), YELLOW = hsl(0.13, 0.95, 0.55), BLUE = hsl(0.6, 0.85, 0.35);

const disc = (g: Geo, c: V3, r: number, n: number, col: Color, rot = 0, back = false) => {
    const pts: V3[] = [];
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2 * (back ? -1 : 1); pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]); }
    g.fan(pts, [0, 0, back ? -1 : 1], col);
};
const poly = (g: Geo, pts: [number, number][], z: number, col: Color) => g.fan(pts.map(([x, y]) => [x, y, z] as V3), [0, 0, 1], col);

/** A sign plate (front at +z) on a pole. `face` draws the front decorations at z. */
function signOnPole(height: number, plate: (g: Geo, z: number) => void, outline: [number, number][]) {
    const g = new Geo();
    g.tube([0, -0.2, 0], [0, height + 0.25, 0], 0.035, 0.035, 6, GALV);
    g.fan(outline.map(([x, y]) => [x, y + height, 0.04] as V3).reverse(), [0, 0, -1], GALV); // back of the plate
    const front = new Geo();
    plate(front, 0.05);
    g.append(front, [0, height, 0]);
    return g.geometry();
}

let models: Record<string, BufferGeometry> | undefined;
function getModels() {
    if (models) return models;
    // street lamp pole: unit height (instanced with scale y = h), slim tapered galvanised steel
    const pole = new Geo();
    pole.tube([0, -0.3, 0], [0, 1, 0], 0.085, 0.05, 8, GALV);
    // arm + luminaire, origin = pole top; arm curves up and out over the road (+z)
    const head = new Geo();
    let prev: V3 = [0, -0.02, 0];
    for (let i = 1; i <= 6; i++) {
        const t = i / 6, p: V3 = [0, Math.sin(t * Math.PI * 0.5) * 0.45 - t * t * 0.15, t * 1.6];
        head.tube(prev, p, 0.04, 0.035, 6, GALV);
        prev = p;
    }
    head.box([-0.16, prev[1] - 0.09, prev[2] - 0.15], [0.16, prev[1] + 0.03, prev[2] + 0.5], hsl(0.58, 0.05, 0.5));
    // the diffuser, which glows at night: unlit, drawn slightly proud of the housing
    const glass = new Geo();
    glass.box([-0.13, prev[1] - 0.13, prev[2] - 0.08], [0.13, prev[1] - 0.06, prev[2] + 0.45], hsl(0, 0, 1));

    // park bench, seat front towards +z
    const bench = new Geo();
    for (const x of [-0.75, 0.75]) {
        bench.box([x - 0.04, 0, -0.25], [x + 0.04, 0.42, -0.19], DARK);
        bench.box([x - 0.04, 0, 0.17], [x + 0.04, 0.42, 0.23], DARK);
        bench.box([x - 0.04, 0.38, -0.27], [x + 0.04, 0.42, 0.25], DARK);
        bench.box([x - 0.04, 0.42, -0.28], [x + 0.04, 0.85, -0.22], DARK);
    }
    for (let i = 0; i < 4; i++) bench.box([-0.9, 0.42, -0.24 + i * 0.12], [0.9, 0.46, -0.15 + i * 0.12], WOOD);
    for (let i = 0; i < 3; i++) bench.box([-0.9, 0.5 + i * 0.12, -0.28], [0.9, 0.59 + i * 0.12, -0.25], WOOD);

    // waste basket: green bin on a post
    const bin = new Geo();
    bin.tube([0, -0.2, -0.12], [0, 1.0, -0.12], 0.035, 0.035, 6, GALV);
    bin.tube([0, 0.35, 0.08], [0, 0.95, 0.08], 0.2, 0.22, 10, GREEN);
    bin.blob([0, 0.95, 0.08], [0.22, 0.03, 0.22], 1, 0, () => 0.5, () => GREEN.clone().multiplyScalar(0.8));
    bin.blob([0, 0.35, 0.08], [0.2, 0.02, 0.2], 1, 0, () => 0.5, () => GREEN.clone().multiplyScalar(0.6));

    // bicycle rack: row of five galvanised hoops along x
    const rack = new Geo();
    for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.75;
        rack.tube([x, -0.1, -0.35], [x, 0.45, -0.35], 0.025, 0.025, 5, GALV);
        rack.tube([x, 0.45, 0.35], [x, -0.1, 0.35], 0.025, 0.025, 5, GALV);
        let pp: V3 = [x, 0.45, -0.35];
        for (let k = 1; k <= 6; k++) {
            const a = (k / 6) * Math.PI, p: V3 = [x, 0.45 + Math.sin(a) * 0.35, -Math.cos(a) * 0.35];
            rack.tube(pp, p, 0.025, 0.025, 5, GALV);
            pp = p;
        }
    }
    rack.box([-1.7, 0, -0.03], [1.7, 0.05, 0.03], GALV);

    // traffic light: pole with a black head facing +z
    const signals = new Geo();
    signals.tube([0, -0.2, 0], [0, 3.4, 0], 0.06, 0.05, 8, DARK);
    signals.box([-0.16, 2.3, 0.02], [0.16, 3.25, 0.26], BLACK);
    const lamps = new Geo();
    disc(lamps, [0, 3.07, 0.265], 0.09, 10, hsl(0.0, 0.6, 0.25));
    disc(lamps, [0, 2.78, 0.265], 0.09, 10, hsl(0.1, 0.6, 0.25));
    disc(lamps, [0, 2.49, 0.265], 0.09, 10, hsl(0.38, 0.9, 0.55)); // green is lit
    signals.append(lamps);

    // stop sign (B2): red octagon, white rim, white text band
    const oct = (r: number) => Array.from({ length: 8 }, (_, i) => [Math.cos(Math.PI / 8 + (i * Math.PI) / 4) * r, Math.sin(Math.PI / 8 + (i * Math.PI) / 4) * r] as [number, number]);
    const stop = signOnPole(2.1, (g, z) => {
        poly(g, oct(0.4), z, WHITE);
        poly(g, oct(0.36), z + 0.003, RED);
        poly(g, [[-0.25, -0.07], [0.25, -0.07], [0.25, 0.07], [-0.25, 0.07]], z + 0.006, WHITE);
    }, oct(0.4));
    // give way (B1): downward triangle, red border, yellow face
    const tri = (r: number): [number, number][] => [[0, -r], [r * 0.866, r * 0.5], [-r * 0.866, r * 0.5]];
    const giveWay = signOnPole(2.1, (g, z) => { poly(g, tri(0.5), z, RED); poly(g, tri(0.36), z + 0.003, YELLOW); }, tri(0.5));
    // pedestrian crossing (B3): blue square, white triangle, dark walker
    const sq = (r: number): [number, number][] => [[-r, -r], [r, -r], [r, r], [-r, r]];
    const crossing = signOnPole(2.4, (g, z) => {
        poly(g, sq(0.3), z, WHITE);
        poly(g, sq(0.28), z + 0.003, BLUE);
        poly(g, [[-0.22, -0.17], [0.22, -0.17], [0, 0.22]], z + 0.006, WHITE);
        poly(g, [[-0.03, -0.13], [0.04, -0.13], [0.04, 0.07], [-0.03, 0.07]], z + 0.009, BLACK);
    }, sq(0.3));
    // bus stop: yellow-green plate with a green bus disc
    const busStop = signOnPole(2.3, (g, z) => {
        poly(g, [[-0.3, -0.35], [0.3, -0.35], [0.3, 0.35], [-0.3, 0.35]], z, hsl(0.14, 0.9, 0.6));
        disc(g, [0, 0.05, z + 0.003], 0.22, 16, hsl(0.38, 0.8, 0.3));
    }, [[-0.3, -0.35], [0.3, -0.35], [0.3, 0.35], [-0.3, 0.35]]);

    return models = {
        lampPole: pole.geometry(), lampHead: head.geometry(), lampGlass: glass.geometry(), bench: bench.geometry(), waste_basket: bin.geometry(),
        bicycle_parking: rack.geometry(), signals: signals.geometry(), stop, give_way: giveWay, crossing, bus_stop: busStop,
    };
}

// collision boxes: half extents (x, z) and height
const COLLIDE: Record<string, [number, number, number]> = {
    bench: [0.92, 0.3, 0.85], waste_basket: [0.24, 0.24, 1.0], bicycle_parking: [1.6, 0.4, 0.8],
    signals: [0.08, 0.08, 3.3], stop: [0.06, 0.06, 2.4], give_way: [0.06, 0.06, 2.4], crossing: [0.06, 0.06, 2.6], bus_stop: [0.06, 0.06, 2.6],
};

export function buildProps(t: GenTile): { object: LOD; collider: Trimesh | null; dispose(): void } | null {
    if (!t.props.length) return null;
    const g = t.terrain[0];
    const M = getModels();
    type I = { x: number; y: number; z: number; a: number; sy: number };
    const per = new Map<string, I[]>();
    const add = (k: string, i: I) => { if (!per.has(k)) per.set(k, []); per.get(k)!.push(i); };
    const lamps: Lamp[] = [];
    const cv: number[] = [], ci: number[] = [];
    const box = (x: number, y: number, z: number, a: number, hx: number, hz: number, h: number) => {
        const cs = Math.cos(a), sn = Math.sin(a), k = cv.length / 3;
        for (const yy of [y - 0.2, y + h]) for (const [lx, lz] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]])
            cv.push(x + lx * cs + lz * sn, yy, z - lx * sn + lz * cs);
        for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
            ci.push(k + f[0], k + f[1], k + f[2], k + f[0], k + f[2], k + f[3]);
    };
    for (const p of t.props) {
        const [x, z] = p.p, a = p.a ?? 0, y = sampleGrid(g, x, z);
        if (p.kind === 'lamp') {
            const h = p.h ?? 7;
            add('lampPole', { x, y, z, a, sy: h });
            add('lampHead', { x, y: y + h, z, a, sy: 1 });
            add('lampGlass', { x, y: y + h, z, a, sy: 1 });
            // its light comes from the head, out over the road; a taller lamp reaches further
            lamps.push({ x: x + Math.sin(a) * 1.75, y: y + h + 0.15, z: z + Math.cos(a) * 1.75, r: 7 + h * 1.9, k: 1 });
            box(x, y, z, a, 0.1, 0.1, h);
        } else if (M[p.kind]) {
            add(p.kind, { x, y, z, a, sy: 1 });
            const c = COLLIDE[p.kind];
            if (c) box(x, y, z, a, c[0], c[1], c[2]);
        }
    }
    if (!per.size) return null;
    const cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    const near = new Group();
    near.position.set(-cx, 0, -cz);
    const meshes: InstancedMesh[] = [];
    const m = new Matrix4(), q = new Quaternion(), pv = new Vector3(), sv = new Vector3(), up = new Vector3(0, 1, 0);
    for (const [k, list] of per) {
        const im = new InstancedMesh(M[k], k === 'lampGlass' ? glassMat : mat, list.length);
        list.forEach((it, i) => im.setMatrixAt(i, m.compose(pv.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.a), sv.set(1, it.sy, 1))));
        im.castShadow = im.receiveShadow = k !== 'lampGlass';
        im.computeBoundingSphere();
        im.name = k;
        near.add(im);
        meshes.push(im);
    }
    const lod = new LOD();
    lod.name = 'props';
    lod.position.set(cx, 0, cz);
    lod.addLevel(near, 0);
    lod.addLevel(new Group(), PROPS_LOD_DISTANCE);
    let halos: Points | null = null;
    if (lamps.length) {
        addLamps(`tile ${t.id}`, lamps);
        // not in a level of the LOD: a lamp's glow is seen from far off
        halos = lampHalos(lamps);
        halos.position.set(-cx, 0, -cz);
        lod.add(halos);
    }
    const collider = ci.length ? { vertices: new Float32Array(cv), indices: new Uint32Array(ci) } : null;
    return { object: lod, collider, dispose: () => { meshes.forEach((im) => im.dispose()); halos?.geometry.dispose(); removeLamps(`tile ${t.id}`); } };
}
