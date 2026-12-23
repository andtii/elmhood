// Draws a tile's gardens (plan.ts), made in the tile worker (gardenGeo.ts). The paths and drives join the tile's paving and the fruit trees
// its trees, the bushes are drawn as those are; the hedges and thujas are one mesh per tile and everything else another, drawn only near the camera.
import { BufferAttribute, DynamicDrawUsage, Group, LOD, Mesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { environment } from '../../sky/environment.ts';
import { dayOfYear } from '../../sky/season.ts';
import { hedgeMat } from '../nature/barriers.ts';
import { buildBushes } from '../nature/trees.ts';
import { barsShadow, propMaterial } from '../nature/materials.ts';
import { unpack, type Trimesh } from '../packed.ts';
import type { Garden } from './plan.ts';
import { gardenGeo, type Bushes, type GardenGeo } from './gardenGeo.ts';
import { gardenCars } from '../../parking/parked.ts';
import { layMats } from '../../trampoline/mats.ts';
import { asSeen, IN_FULL, sortSeen } from '../asSeen.ts';
import { drawInView } from '../inView.ts';
import { firstThrowRange, THROWS } from '../nearShadows.ts';

/** Camera distance from the tile's centre beyond which its gardens are not drawn. */
const FAR = 260;

/** Bushes farther than this (m) from the camera are drawn with a quarter of the triangles; one larger than `BIG` times
 *  its model from as much farther, so that what differs is never more than a pixel or two. */
const COARSE = 60, BIG = 4 / 3;

const mat = propMaterial(0.45, true), shadow = barsShadow();

/** How many drawings of a tile's gardens hold its drive cars (gardenCars). */
const holders = new Map<string, number>();

/** Has each of the bushes in a tile's hedges drawn in full or as from far off, by how far it is from the camera; those
 *  too far to throw a shadow last. Gives what ends that. */
function fitBushes(t: GenTile, mesh: Mesh, { at, size, from }: Bushes): () => void {
    const geo = mesh.geometry, n = at.length / 2, hedges = from[0]!;
    if (!n) return () => {};
    const bushes = geo.index!.array.slice(hedges);
    let most = hedges, throwing = 0;
    for (let k = 0; k < n; k++) most += from[k * 2 + 1]! - from[k * 2]!;
    const where = Float32Array.from(at), large = Float32Array.from(size, (s) => Math.max(1, s / BIG)), order = new Uint16Array(n), index = new BufferAttribute(geo.index!.array.slice(0, most), 1), drawn = index.array;
    index.setUsage(DynamicDrawUsage);
    geo.setIndex(index);
    firstThrowRange(mesh, () => throwing);
    return asSeen(t.bounds, FAR, (x, z) => {
        const c = sortSeen(where, x, z, order, IN_FULL ? Infinity : COARSE, Infinity, THROWS, large);
        let to = hedges;
        for (let i = 0; i < n; i++) {
            if (i === c.near + c.shadow) throwing = to;
            const k = order[i]! * 2 + (i < c.near ? 0 : 1), part = bushes.subarray(from[k]! - hedges, from[k + 1]! - hedges);
            drawn.set(part, to);
            to += part.length;
        }
        if (c.near + c.shadow === n) throwing = to;
        geo.setDrawRange(0, to);
        index.array = drawn;   // (let go of once it is on the graphics card: letGo.ts)
        index.clearUpdateRanges();
        index.addUpdateRange(hedges, to - hedges);
        index.needsUpdate = true;
    });
}

/** The tile with its gardens' fruit trees among its own. */
export function withGardens(t: GenTile, gardens: Garden[]): GenTile {
    if (!gardens.length) return t;
    return {
        ...t,
        trees: [...t.trees, ...gardens.flatMap((g) => g.things.filter((x) => x.kind === 'tree').map((x): [number, number, number, string] => [x.x, x.z, x.s, x.hint ?? 'o']))],
    };
}

/** Makes and draws gardens here and now (a tile.tsx with gardens of its own). */
export const buildGardens = (t: GenTile, gardens: Garden[]) => drawGardens(t, gardenGeo(t, gardens, dayOfYear(environment.date)));

/** Draws a tile's gardens as the worker made them (gardenGeo.ts). */
export function drawGardens(t: GenTile, made: GardenGeo | null): { object: LOD; collider: Trimesh | null; dispose(): void } | null {
    if (!made) return null;
    // (a tile drawn anew, when the page gets the graphics card back, is made before the old one is
    // let go: the cars stay while either holds them)
    const cars = made.cars.length > 0;
    if (cars) { gardenCars.set(t.id, made.cars); holders.set(t.id, (holders.get(t.id) ?? 0) + 1); }
    let unseen = () => {};
    const near = new Group(), geos = [made.things, made.hedges].map((p) => {
        if (!p) return null;
        const geo = unpack(p);
        p.attributes = {}; p.index = null;   // (the geometry's now, to let go of: letGo.ts)
        return geo;
    });
    geos.forEach((geo, i) => {
        if (!geo) return;
        const mesh = new Mesh(geo, i ? hedgeMat : mat);
        mesh.name = i ? 'garden hedges' : 'gardens';
        if (!i) mesh.customDepthMaterial = shadow;
        mesh.castShadow = mesh.receiveShadow = true;
        near.add(mesh);
        if (i) unseen = fitBushes(t, mesh, made.bushes);
        else drawInView(mesh);
    });
    const shrubs = buildBushes(t, made.shrubs);
    if (shrubs) { shrubs.object.position.set(-made.at[0], 0, -made.at[1]); near.add(shrubs.object); }
    const object = new LOD();
    object.name = 'gardens';
    object.position.set(made.at[0], 0, made.at[1]);
    object.addLevel(near, 0);
    object.addLevel(new Group(), FAR);
    layMats(object, made.mats);
    return { object, collider: made.collider, dispose: () => {
        unseen();
        shrubs?.dispose();
        layMats(object, []);
        if (cars) {
            const n = (holders.get(t.id) ?? 1) - 1;
            if (n > 0) holders.set(t.id, n);
            else { holders.delete(t.id); gardenCars.delete(t.id); }
        }
        geos.forEach((geo) => geo?.dispose());
    } };
}
