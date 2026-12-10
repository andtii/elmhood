// Makes a tile ready to show (its objects and colliders) without holding up the game: the heavy
// part in a worker, the rest a step at a time. TileStreamer.tsx makes them, Tile.tsx takes them.
import type RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { timed, tiles } from '../meter/timing.ts';
import { hallsOf } from '../hall/found.ts';
import { assembleTile, tileJob, type TileObjects } from './tileMeshes.ts';
import { detailLoaders, streetData } from './tileIndex.ts';
import { inSlots } from './slots.ts';
import { workOn } from './tileWorker.ts';

/** `handles`: its colliders; `mass`: the one of its hand-made buildings' blocks (-1: none). */
export type MadeTile = { objs: TileObjects; handles: number[]; mass: number };
const made = new Map<string, MadeTile>();

export async function makeTile(t: GenTile, R: typeof RAPIER, world: RAPIER.World): Promise<void> {
    let ms = 0;
    const step = (label: string, fn: () => void) => () => timed(label, () => { const t0 = performance.now(); fn(); ms += performance.now() - t0; });
    const streets = streetData.get(t.id);
    const work = await workOn(tileJob(t, detailLoaders.get(t.id)?.keys() ?? [], streets));
    // a hall's way in (hall/) opens a gap in the generated fences and rails in front of its door
    const { objs, steps } = assembleTile(t, work, hallsOf(t).flatMap((h) => h.gaps ?? []), streets);
    const m: MadeTile = { objs, handles: [], mass: -1 };
    const solid = (c: { vertices: Float32Array; indices: Uint32Array }) => world.createCollider(R.ColliderDesc.trimesh(c.vertices, c.indices)).handle;
    try {
        await inSlots(steps.map((s) => step('bygga rutor', s)));
        await inSlots([
            ...objs.colliders.map((c) => step('kollisionsytor', () => { m.handles.push(solid(c)); })),
            step('kollisionsytor', () => { if (objs.mass) m.mass = solid(objs.mass); }),
        ]);
    } catch (e) {
        unmake(m, world);
        throw e;
    }
    objs.colliders.length = 0; objs.mass = null;   // the physics has them now
    tiles.last = t.id; tiles.ms = ms;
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
    for (const h of m.mass >= 0 ? [...m.handles, m.mass] : m.handles) { const c = world.getCollider(h); if (c) world.removeCollider(c, false); }
    m.objs.dispose();
}
