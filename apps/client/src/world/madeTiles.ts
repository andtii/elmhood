// Makes a tile ready to show (its objects and colliders) without holding up the game: the heavy
// part in a worker, the rest a step at a time. TileStreamer.tsx makes them, Tile.tsx takes them.
import type RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { solidMesh } from '../physics/solidMesh.ts';
import { timed, tiles } from '../meter/timing.ts';
import { hallsOf } from '../hall/found.ts';
import { assembleTile, tileJob, type TileObjects } from './tileMeshes.ts';
import { detailLoaders, streetData, edgeWays } from './tileIndex.ts';
import { letGo } from './letGo.ts';
import { standStill } from './standStill.ts';
import { firstOf } from './firstShaders.ts';
import { shadersFor } from './shadersAhead.ts';
import { inSlots, type Step } from './slots.ts';
import { reached } from '../start/times.ts';
import { workOn } from './tileWorker.ts';
import { groundColliders, thinColliders } from './ground/groundRay.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidLater } from '../physics/later.ts';
import { parseTileId, tileBounds } from '@elmhood/protocol';

/** `handles`: its colliders (riding, those made so far); `mass`: the one of its hand-made buildings' blocks (-1: none);
 *  `key`: its colliders' in the queue of those made later (physics/later.ts), new each time it is made. */
export type MadeTile = { key: string; objs: TileObjects; handles: number[]; mass: number };
const made = new Map<string, MadeTile>();
let serial = 0;

/** A step of the work, its time added to `took`. */
const stepOf = (took: { ms: number }) => (label: string, fn: Step) => () => timed(label, () => { const t0 = performance.now(), more = fn(); took.ms += performance.now() - t0; return more; });

/** A tile's objects (its colliders yet to be made); `shown`: when enough of it can be drawn to show it (firstShaders.ts). */
async function objectsOf(t: GenTile, step: ReturnType<typeof stepOf>): Promise<{ objs: TileObjects; shown: Promise<void> }> {
    const streets = streetData.get(t.id), halls = hallsOf(t);
    const work = await workOn(tileJob(t, detailLoaders.get(t.id)?.keys() ?? [], streets, halls.flatMap((h) => h.cuts ?? []), edgeWays[t.id]));
    reached('worked');
    // a hall's way in (hall/) opens a gap in the generated fences and rails in front of its door
    const { objs, steps } = assembleTile(t, work, halls.flatMap((h) => h.gaps ?? []), streets);
    try {
        await inSlots(steps.map((s) => step('bygga rutor', s)));
    } catch (e) {
        objs.dispose();
        throw e;
    }
    reached('built');
    letGo(objs.root);
    standStill(objs.root);
    // (its ground, streets and houses; the rest is asked for too, and drawn as each comes)
    const shown = shadersFor(...firstOf(objs.root));
    void shadersFor(objs.root);
    return { objs, shown };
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
    const m: MadeTile = { key: `tile ${t.id} ${++serial}`, objs, handles: [], mass: -1 };
    const { tx, ty } = parseTileId(t.id), box = tileBounds(tx, ty);
    const solid = (c: { vertices: Float32Array; indices: Uint32Array }) => solidMesh(world, R, c);
    try {
        await inSlots([
            // the first of them are its ground: what things are put down on (ground/groundRay.ts)
            // (riding a train or a bus they wait until somebody can touch them: physics/later.ts)
            ...objs.colliders.map((c, i) => step('kollisionsytor', () => solidLater.make(m.key, box, () => {
                const h = solid(c); m.handles.push(h); if (i < objs.ground) groundColliders.add(h); else if (i >= objs.walls) thinColliders.add(h);
            }, i < objs.ground))),
            step('kollisionsytor', () => { if (objs.mass) m.mass = solid(objs.mass); }),
        ]);
        reached('solid');
        await shown;
        reached('shaders');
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
    solidLater.cancel(m.key);   // what still waited is never made
    for (const h of m.mass >= 0 ? [...m.handles, m.mass] : m.handles) { groundColliders.delete(h); thinColliders.delete(h); dropCollider(world, h); }
    m.objs.dispose();
}
