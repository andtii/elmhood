// Makes a tile ready to show (its objects and colliders) without holding up the game: the heavy
// part in a worker, the rest a step at a time. TileStreamer.tsx makes them, Tile.tsx takes them.
import type RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { timed, tiles } from '../meter/timing.ts';
import { hallsOf } from '../hall/found.ts';
import { assembleTile, tileJob, type TileObjects } from './tileMeshes.ts';
import { detailLoaders, streetData } from './tileIndex.ts';
import { letGo } from './letGo.ts';
import { shadersFor } from './shadersAhead.ts';
import { inSlots } from './slots.ts';
import { workOn } from './tileWorker.ts';
import { groundColliders, thinColliders } from './ground/groundRay.ts';

/** `handles`: its colliders; `mass`: the one of its hand-made buildings' blocks (-1: none). */
export type MadeTile = { objs: TileObjects; handles: number[]; mass: number };
const made = new Map<string, MadeTile>();

/** A step of the work, its time added to `took`. */
const stepOf = (took: { ms: number }) => (label: string, fn: () => void) => () => timed(label, () => { const t0 = performance.now(); fn(); took.ms += performance.now() - t0; });

/** A tile's objects (its colliders yet to be made); `shown`: when all of it can be drawn. */
async function objectsOf(t: GenTile, step: ReturnType<typeof stepOf>): Promise<{ objs: TileObjects; shown: Promise<void> }> {
    const streets = streetData.get(t.id), halls = hallsOf(t);
    const work = await workOn(tileJob(t, detailLoaders.get(t.id)?.keys() ?? [], streets, halls.flatMap((h) => h.cuts ?? [])));
    // a hall's way in (hall/) opens a gap in the generated fences and rails in front of its door
    const { objs, steps } = assembleTile(t, work, halls.flatMap((h) => h.gaps ?? []), streets);
    try {
        await inSlots(steps.map((s) => step('bygga rutor', s)));
    } catch (e) {
        objs.dispose();
        throw e;
    }
    letGo(objs.root);
    return { objs, shown: shadersFor(objs.root) };
}

/** The objects of a tile that is loaded already, to show instead of its own. */
export async function drawTile(t: GenTile): Promise<TileObjects> {
    const { objs, shown } = await objectsOf(t, stepOf({ ms: 0 }));
    objs.colliders.length = 0; objs.mass = null;
    await shown;
    return objs;
}

export async function makeTile(t: GenTile, R: typeof RAPIER, world: RAPIER.World): Promise<void> {
    const took = { ms: 0 }, step = stepOf(took);
    const { objs, shown } = await objectsOf(t, step);
    const m: MadeTile = { objs, handles: [], mass: -1 };
    const solid = (c: { vertices: Float32Array; indices: Uint32Array }) => world.createCollider(R.ColliderDesc.trimesh(c.vertices, c.indices)).handle;
    try {
        await inSlots([
            // the first of them are its ground: what things are put down on (ground/groundRay.ts)
            ...objs.colliders.map((c, i) => step('kollisionsytor', () => { const h = solid(c); m.handles.push(h); if (i < objs.ground) groundColliders.add(h); else if (i >= objs.walls) thinColliders.add(h); })),
            step('kollisionsytor', () => { if (objs.mass) m.mass = solid(objs.mass); }),
        ]);
        await shown;
    } catch (e) {
        unmake(m, world);
        throw e;
    }
    objs.colliders.length = 0; objs.mass = null;   // the physics has them now
    tiles.last = t.id; tiles.ms = took.ms;
    made.set(t.id, m);
}

/** A made tile, for the one who shows it: theirs to unmake. */
export function takeMade(id: string): MadeTile {
    const m = made.get(id);
    if (!m) throw new Error(`tile ${id} isn't made`);
    made.delete(id);
    return m;
}

/** Takes a tile down again. */
export function unmake(m: MadeTile, world: RAPIER.World) {
    for (const h of m.mass >= 0 ? [...m.handles, m.mass] : m.handles) { groundColliders.delete(h); thinColliders.delete(h); const c = world.getCollider(h); if (c) world.removeCollider(c, false); }
    m.objs.dispose();
}
