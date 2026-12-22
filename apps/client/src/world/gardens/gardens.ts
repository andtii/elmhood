// Draws a tile's gardens (plan.ts), made in the tile worker (gardenGeo.ts). The paths and drives join the tile's paving and the fruit trees
// its trees; the hedges and bushes are one mesh per tile and everything else another, drawn only near the camera.
import { Group, LOD, Mesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { hedgeMat } from '../nature/barriers.ts';
import { barsShadow, propMaterial } from '../nature/materials.ts';
import { unpack, type Trimesh } from '../packed.ts';
import type { Garden } from './plan.ts';
import { gardenGeo, type GardenGeo } from './gardenGeo.ts';
import { gardenCars } from '../../parking/parked.ts';
import { layMats } from '../../trampoline/mats.ts';

/** Camera distance from the tile's centre beyond which its gardens are not drawn. */
const FAR = 260;

const mat = propMaterial(0.45, true), shadow = barsShadow();

/** How many drawings of a tile's gardens hold its drive cars (gardenCars). */
const holders = new Map<string, number>();

/** The tile with its gardens' fruit trees among its own. */
export function withGardens(t: GenTile, gardens: Garden[]): GenTile {
    if (!gardens.length) return t;
    return {
        ...t,
        trees: [...t.trees, ...gardens.flatMap((g) => g.things.filter((x) => x.kind === 'tree').map((x): [number, number, number, string] => [x.x, x.z, x.s, x.hint ?? 'o']))],
    };
}

/** Makes and draws gardens here and now (a tile.tsx with gardens of its own). */
export const buildGardens = (t: GenTile, gardens: Garden[]) => drawGardens(t, gardenGeo(t, gardens));

/** Draws a tile's gardens as the worker made them (gardenGeo.ts). */
export function drawGardens(t: GenTile, made: GardenGeo | null): { object: LOD; collider: Trimesh | null; dispose(): void } | null {
    if (!made) return null;
    // (a tile drawn anew, when the page gets the graphics card back, is made before the old one is
    // let go: the cars stay while either holds them)
    const cars = made.cars.length > 0;
    if (cars) { gardenCars.set(t.id, made.cars); holders.set(t.id, (holders.get(t.id) ?? 0) + 1); }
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
    });
    const object = new LOD();
    object.name = 'gardens';
    object.position.set(made.at[0], 0, made.at[1]);
    object.addLevel(near, 0);
    object.addLevel(new Group(), FAR);
    layMats(object, made.mats);
    return { object, collider: made.collider, dispose: () => {
        layMats(object, []);
        if (cars) {
            const n = (holders.get(t.id) ?? 1) - 1;
            if (n > 0) holders.set(t.id, n);
            else { holders.delete(t.id); gardenCars.delete(t.id); }
        }
        geos.forEach((geo) => geo?.dispose());
    } };
}
