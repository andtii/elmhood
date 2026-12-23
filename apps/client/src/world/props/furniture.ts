// Street furniture from the tile's props: Swedish street lamps, benches, bins, bike racks,
// traffic lights, and the road signs (signs.ts). One InstancedMesh per model; models face +z (the prop's `a` yaw).
import type { Tops } from '../ground/tops.ts';
import { Color, Group, InstancedMesh, LOD, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type BufferGeometry, type Points } from 'three';
import { SHELTER_LAMP, type GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { onlySeen } from '../few.ts';
import { stillPatches, under, type Patch } from '../stillPatches.ts';
import { Geo, hsl, type V3 } from '../nature/geo.ts';
import { propMaterial } from '../nature/materials.ts';
import type { Trimesh } from '../tileMeshes.ts';
import { CLOCK } from '../platformThings.ts';
import { buildSigns, type Sign } from './signs.ts';
import { litProp } from './litProp.ts';
import { shelterMaterial } from './shelterFrame.ts';
import { shelterGlass } from './shelterGlass.ts';
import { THING_SOLID, thingModels, type Thing } from './streetThings.ts';
import type { Stand } from '../../bikes/stands.ts';
import { lampModel, postOf } from './lampArm.ts';
import { addLamps, bulb, lampHalos, removeLamps, type Lamp } from '../../sky/lamps.ts';

/** Camera distance from the tile centre beyond which street furniture is not drawn. */
export const PROPS_LOD_DISTANCE = 320;

const mat = propMaterial(0.45);
/** A clock's dials are white glass with a lamp behind; every minute has its line, every fifth its bar (in the model). */
const clockMaterial = litProp('clock', `abs( at.z ) > ${(CLOCK.out + 0.007).toFixed(3)} ? 1.1 : 0.0`, `vec2 on = at.xy - vec2( 0.0, ${CLOCK.y.toFixed(2)} );
                float far = length( on ), beat = abs( fract( atan( on.x, on.y ) * ${(30 / Math.PI).toFixed(5)} + 0.5 ) - 0.5 ) * far * ${(Math.PI / 30).toFixed(5)}, px = max( fwidth( far ), 1e-4 );
                if ( abs( at.z ) > ${(CLOCK.out + 0.007).toFixed(3)} && far > ${(CLOCK.r * 0.88).toFixed(3)} && far < ${(CLOCK.r * 0.96).toFixed(3)} ) diffuseColor.rgb *= 1.0 - 0.85 * smoothstep( 0.003 + 0.5 * px, 0.003 - 0.5 * px, beat ) * smoothstep( 0.012, 0.004, px );`);
const glassMat = new MeshBasicMaterial({ toneMapped: false });
glassMat.color = bulb.value;
const GALV = hsl(0.58, 0.05, 0.62), DARK = hsl(0.6, 0.05, 0.16), BLACK = hsl(0, 0, 0.07);
const WOOD = hsl(0.07, 0.42, 0.42), GREEN = hsl(0.38, 0.35, 0.2);

const disc = (g: Geo, c: V3, r: number, n: number, col: Color, rot = 0, back = false) => {
    const pts: V3[] = [];
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2 * (back ? -1 : 1); pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]); }
    g.fan(pts, [0, 0, back ? -1 : 1], col);
};

/** A lamp's glass goes by its post's name after this. */
const GLASS = 'glass of ';

let models: Record<string, BufferGeometry> | undefined;
function getModels() {
    if (models) return models;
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

    // a platform's clock: a dial to either side on a pole; its hands are trains/PlatformClocks.tsx's
    const clock = new Geo(), { y: cy, r, out } = CLOCK;
    clock.tube([0, 0, 0], [0, cy - r, 0], 0.055, 0.045, 8, DARK);
    clock.tube([0, cy, -out], [0, cy, out], r + 0.05, r + 0.05, 32, DARK);
    for (const s of [1, -1]) {
        disc(clock, [0, cy, s * out], r + 0.05, 32, DARK, 0, s < 0);
        disc(clock, [0, cy, s * (out + 0.008)], r, 32, hsl(0.12, 0.1, 0.92), 0, s < 0);
        for (let i = 0; i < 12; i++) {
            const t = (i / 12) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), w = i % 3 ? 0.008 : 0.016, at = (q: number, e: number): V3 => [n * q + c * e, cy + c * q - n * e, s * (out + 0.014)];
            const four = [at(r * 0.78, -w), at(r * 0.78, w), at(r * 0.94, w), at(r * 0.94, -w)];
            clock.fan(s > 0 ? four : four.reverse(), [0, 0, s], BLACK);
        }
    }

    return models = {
        bench: bench.geometry(), waste_basket: bin.geometry(),
        bicycle_parking: rack.geometry(), signals: signals.geometry(), clock: clock.geometry(),
        ...thingModels(),
    };
}

// collision boxes: half extents (x, z) and height
const COLLIDE: Record<string, [number, number, number]> = {
    bench: [0.92, 0.3, 0.85], waste_basket: [0.24, 0.24, 1.0], bicycle_parking: [1.6, 0.4, 0.8],
    signals: [0.08, 0.08, 3.3], clock: [0.08, 0.08, 3.3],
};

export function buildProps(t: GenTile, signs: Sign[] = [], things: Thing[] = [], stands: Stand[] = [], tops?: Tops): { object: LOD; collider: Trimesh | null; dispose(): void } | null {
    if (!t.props.length && !signs.length && !things.length && !stands.length) return null;
    const g = t.terrain[0];
    const M = getModels();
    type I = { x: number; y: number; z: number; a: number };
    const per = new Map<string, I[]>();
    const add = (k: string, i: I) => { if (!per.has(k)) per.set(k, []); per.get(k)!.push(i); };
    /** `within`: those under a shelter's roof, which have no glow round them */
    const lamps: Lamp[] = [], within: Lamp[] = [], feet: Patch[] = [];
    const foot = (k: string, x: number, y: number, z: number, a: number) => { const p = under(k, x, y, z, a); if (p) feet.push(p); };
    const cv: number[] = [], ci: number[] = [];
    const box = (x: number, y: number, z: number, a: number, hx: number, hz: number, h: number) => {
        const cs = Math.cos(a), sn = Math.sin(a), k = cv.length / 3;
        for (const yy of [y - 0.2, y + h]) for (const [lx, lz] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]])
            cv.push(x + lx * cs + lz * sn, yy, z - lx * sn + lz * cs);
        for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
            ci.push(k + f[0], k + f[1], k + f[2], k + f[0], k + f[2], k + f[3]);
    };
    // bicycle stands (the bicycles in them: bikes/Bikes.tsx)
    for (const s of stands) {
        add('bicycle_parking', s);
        box(s.x, s.y, s.z, s.a, ...COLLIDE.bicycle_parking);
    }
    for (const p of t.props) {
        // on a bridge's edge, on the pavement (ground/tops.ts), or on the terrain
        const [x, z] = p.p, a = p.a ?? 0, y = p.y ?? p.top ?? sampleGrid(g, x, z);
        if (p.kind === 'lamp') {
            const h = p.h ?? 7;
            foot('lamp', x, y, z, a);
            // (one on a bridge's edge has no foot in the ground)
            const k = `lamp ${h}${p.y === undefined ? '' : ' short'}`, { light } = postOf(h);
            if (!M[k]) { const m = lampModel(h, p.y === undefined); M[k] = m.post; M[`${GLASS}${k}`] = m.glass; }
            add(k, { x, y, z, a });
            add(`${GLASS}${k}`, { x, y, z, a });
            // its light comes from the head, out over the road; a taller lamp reaches further
            lamps.push({ x: x + Math.sin(a) * light.out, y: y + h + light.up, z: z + Math.cos(a) * light.out, r: 7 + h * 1.9, k: 1 });
            box(x, y, z, a, 0.1, 0.1, h);
        } else if (M[p.kind] && p.kind !== 'bicycle_parking') {
            add(p.kind, { x, y, z, a });
            foot(p.kind, x, y, z, a);
            const c = COLLIDE[p.kind];
            if (c) box(x, y, z, a, c[0], c[1], c[2]);
        }
    }
    for (const [i, { k, p: [x, z], a, y: own }] of things.entries()) {
        if (k === 'rack') continue;
        // on the street surface where that is over the terrain (an island on the carriageway, a shelter on the pavement)
        const on = tops?.things[i], y = own ?? (on === undefined || Number.isNaN(on) ? sampleGrid(g, x, z) : on);
        add(k, { x, y, z, a });
        foot(k, x, y, z, a);
        if (k === 'shelter') { add('shelterPanes', { x, y, z, a }); within.push({ x, y: y + SHELTER_LAMP[0], z, r: 3.2, k: 0.7 }); }
        const cs = Math.cos(a), sn = Math.sin(a);
        for (const [bx, bz, hx, hz, h] of THING_SOLID[k]) box(x + bx * cs + bz * sn, y, z - bx * sn + bz * cs, a, hx, hz, h);
    }
    const signage = buildSigns(t, signs, tops?.signs);
    for (const p of signage?.posts ?? []) { box(p.x, p.y, p.z, 0, 0.06, 0.06, p.h); foot('post', p.x, p.y, p.z, 0); }
    if (!per.size && !signage) return null;
    const cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    const near = new Group();
    near.position.set(-cx, 0, -cz);
    const meshes: InstancedMesh[] = [], stops: (() => void)[] = [];
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), pv = new Vector3(), ONE = new Vector3(1, 1, 1);
    for (const [k, list] of per) {
        const im = new InstancedMesh(M[k], k.startsWith(GLASS) ? glassMat : k === 'shelterPanes' ? shelterGlass : k === 'shelter' ? shelterMaterial : k === 'clock' ? clockMaterial : mat, list.length);
        list.forEach((it, i) => im.setMatrixAt(i, m.compose(pv.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.a), ONE)));
        im.castShadow = im.receiveShadow = !k.startsWith(GLASS) && k !== 'shelterPanes';
        im.computeBoundingSphere();
        im.name = k;
        near.add(im);
        meshes.push(im);
        stops.push(onlySeen(im));
    }
    stillPatches.put(`props ${t.id}`, feet);
    if (signage) near.add(...signage.objects);
    const lod = new LOD();
    lod.name = 'props';
    lod.position.set(cx, 0, cz);
    lod.addLevel(near, 0);
    lod.addLevel(new Group(), PROPS_LOD_DISTANCE);
    let halos: Points | null = null;
    if (lamps.length || within.length) addLamps(`tile ${t.id}`, [...lamps, ...within]);
    if (lamps.length) {
        // not in a level of the LOD: a lamp's glow is seen from far off
        halos = lampHalos(lamps);
        halos.position.set(-cx, 0, -cz);
        lod.add(halos);
    }
    const collider = ci.length ? { vertices: new Float32Array(cv), indices: new Uint32Array(ci) } : null;
    return { object: lod, collider, dispose: () => { stops.forEach((stop) => stop()); meshes.forEach((im) => im.dispose()); signage?.dispose(); halos?.geometry.dispose(); removeLamps(`tile ${t.id}`); stillPatches.drop(`props ${t.id}`); } };
}
