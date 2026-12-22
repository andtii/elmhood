// Steps up to the doors of hand-made buildings (Wall.door) that hang over the ground. A building.tsx draws its door at the
// height of its floor, and the ground before it may lie lower: whoever made it seldom sees it, and the ground is moved
// afterwards. So the steps are found once all that is made by hand on the tile stands, by what is drawn there: a door with
// steps, a ramp or a floor of its own before it keeps them, and one higher up is a balcony's. Drawn as the made-up homes'
// steps are (town-kit's side-steps.ts): straight out, or along the wall where a street or a house is too near.
import { Color, Mesh as ThreeMesh, Vector3, type Object3D } from 'three';
import { BALCONY, LocalFrame, MeshBuilder, SILL_UP, createBuildingMaterial, frameBox, handDoors, sideSteps, type GenBuilding, type GenTile, type HandDoor, type XZ } from '@elmhood/town-kit';
import { edgeDist, segDist } from '@elmhood/protocol';
import { siteOf, type Site } from './site.ts';
import { Heights, type Mesh } from './triangles.ts';

/** How far round a door what is made there counts (m): as far as the longest flight. */
const REACH = 5;
/** What stands up more than this from the ground, below a head's height over the sill, is in the way of them (m). */
const LOW = 0.3, HEAD = 1.8;
/** What stands nearer the wall than this (m) is on it: a sill, a casing. Beside a post there must be THICK free. */
const ON_WALL = 0.25, THICK = 0.16;
/** A pair of bins takes this much round its middle (m). */
const BINS = 0.8;

const STONE = new Color('#8f8c86');

/** Does this door hang, by the ground before it alone? (Few do, so only those are looked at further.) */
export const hangs = (d: HandDoor, ground: (x: number, z: number) => number) => { const up = d.y - ground(d.x + d.nx * 0.5, d.z + d.nz * 0.5); return up > SILL_UP && up < BALCONY; };

/** The hand-made building a door is in: the nearest of `houses`, if it is by its wall. */
const homeOf = (d: HandDoor, houses: readonly GenBuilding[]) => houses.map((b) => ({ b, far: edgeDist(b.footprint, d.x, d.z) })).filter((q) => q.far < 1.5).sort((p, q) => p.far - q.far)[0]?.b;

/** The upright sides (as seen from above: lines) of what stands out from a door's wall within REACH, somewhere between `from` and `to`: posts, railings. */
function uprights(meshes: readonly Mesh[], d: HandDoor, from: number, to: number): [XZ, XZ][] {
    const out: [XZ, XZ][] = [];
    for (const { position: p, index } of meshes) for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3], x = p[a]!, z = p[a + 2]!, e = p[b]! - x, f = p[b + 2]! - z, g = p[c]! - x, h = p[c + 2]! - z;
        if (Math.abs(x - d.x) > REACH || Math.abs(z - d.z) > REACH || Math.abs(e * h - f * g) > 1e-4) continue;
        const far = Math.max(...[0, e * d.nx + f * d.nz, g * d.nx + h * d.nz]) + (x - d.x) * d.nx + (z - d.z) * d.nz;
        if (far < ON_WALL || Math.min(p[a + 1]!, p[b + 1]!, p[c + 1]!) > to || Math.max(p[a + 1]!, p[b + 1]!, p[c + 1]!) < from) continue;
        out.push(e * e + f * f > g * g + h * h ? [[x, z], [x + e, z + f]] : [[x, z], [x + g, z + h]]);
    }
    return out;
}

/** Draws steps up to a door that hangs, into `m`; false when it has some already, or nothing fits. `meshes`: all that is made by hand near it, `bins`: where
 *  the homes have their refuse bins. */
export function stepsUp(m: MeshBuilder, d: HandDoor, houses: readonly GenBuilding[], meshes: Iterable<Mesh>, ground: (x: number, z: number) => number, site: Site, bins: readonly XZ[] = []): boolean {
    const b = homeOf(d, houses);
    if (!b || !hangs(d, ground)) return false;
    // (most have steps of their own: a look right before the door tells)
    const near = [...meshes], sill = new Heights();
    for (const mesh of near) sill.add(mesh, { x: d.x + d.nx * 0.5, z: d.z + d.nz * 0.5, r: 0.1 });
    if (d.y - sill.top(d.x + d.nx * 0.5, d.z + d.nz * 0.5, d.y + 0.12) <= SILL_UP) return false;
    const made = new Heights(), round = site.near(d.x, d.z, REACH + 1);
    for (const mesh of near) made.add(mesh, { x: d.x, z: d.z, r: REACH });
    // a: along the wall from the door's middle, o: out from it
    const f = new LocalFrame(d.x, d.z, Math.atan2(d.nz, d.nx) - Math.PI / 2, d.y), at = (a: number, o: number): XZ => { const [x, , z] = f.P(a, o, 0); return [x, z]; };
    const g = (a: number, o: number) => ground(...at(a, o)) - d.y;
    const half = d.w / 2, off = ([x, z]: XZ) => Math.abs((x - d.x) * d.nz - (z - d.z) * d.nx), posts = uprights(near, d, ground(...at(0, 0.5)) + LOW, d.y + HEAD);
    /** those right before the door: a porch's sides, or a railing beside it, only keep steps from being wider than it */
    const before = posts.filter(([p, q]) => Math.min(off(p), off(q)) < half - 0.05);
    const free = (a: number, o: number) => { const [x, z] = at(a, o); return !round.taken(x, z, b.id) && made.top(x, z, d.y + HEAD) - d.y < g(a, o) + LOW && !(Math.abs(a) > half + 0.01 ? posts : before).some(([p, q]) => segDist(x, z, p, q) < THICK); };
    // how far its wall goes on to each side, as near as a flight cares
    const room = ([-1, 1] as const).map((s) => { let a = 0; while (a < REACH && edgeDist(b.footprint, ...at(s * (a + 0.25), 0)) < 0.4) a += 0.25; return a; }) as [number, number];
    const find = (ok: typeof free) => sideSteps(0, ok, g, room, [half + 0.3, half + 0.1, half], SILL_UP);
    // (out in a car park, or where the bins stand, only when there is no other way)
    const clear = (x: number, z: number) => !round.onArea(x, z, /^parking$/) && !bins.some((p) => Math.hypot(p[0] - x, p[1] - z) < BINS);
    const way = find((a, o) => free(a, o) && clear(...at(a, o))) ?? find(free);
    for (const [a0, a1, y0, y1, o0, o1] of way?.blocks ?? []) frameBox(m, f, a0, a1, o0, o1, y0, y1, STONE, { under: false });
    return !!way;
}

/** The steps of a tile's hand-made doors, from what stands under `hand`: a part a door (world/slots.ts), then `finish` puts them in the
 *  scene and gives what is solid of them (null: none hangs). */
export function doorSteps(t: GenTile, houses: readonly GenBuilding[], hand: Object3D, ground: (x: number, z: number) => number, bins: readonly XZ[]) {
    const { minX, maxX, minZ, maxZ } = t.bounds, m = new MeshBuilder(), site = siteOf(t), mat = createBuildingMaterial();
    const doors = [...handDoors.values()].filter((d) => d.x >= minX && d.x < maxX && d.z >= minZ && d.z < maxZ && hangs(d, ground));
    let mesh: ThreeMesh | null = null;
    return {
        parts: doors.map((d) => () => { stepsUp(m, d, houses, meshesBy(hand, d), ground, site, bins); }),
        finish(into: Object3D): { vertices: Float32Array; indices: Uint32Array } | null {
            if (!m.triangles) return null;
            const solid = m.trimesh();
            mesh = new ThreeMesh(m.geometry(), mat);
            mesh.name = 'door-steps';
            mesh.castShadow = mesh.receiveShadow = true;
            into.add(mesh);
            return solid;
        },
        dispose() { mesh?.removeFromParent(); mesh?.geometry.dispose(); mat.dispose(); },
    };
}
/** What is drawn by hand near a door, in world coordinates (hand-made content is built in them). */
function* meshesBy(root: Object3D, d: HandDoor): Generator<Mesh> {
    const all: ThreeMesh[] = [], at = new Vector3(d.x, d.y, d.z);
    root.traverse((o) => { if ((o as ThreeMesh).isMesh && !(o as { isInstancedMesh?: boolean }).isInstancedMesh) all.push(o as ThreeMesh); });
    for (const { geometry: g } of all) {
        if (!g.boundingSphere) g.computeBoundingSphere();
        const p = g.attributes.position, index = g.index;
        if (p?.array.length && index?.array.length && g.boundingSphere!.distanceToPoint(at) < REACH) yield { position: p.array, index: index.array };
    }
}
