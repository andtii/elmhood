// Loads tiles near the player and unloads distant ones (with hysteresis), in the order and within
// the cap stream/plan.ts gives. A tile is made ready first (madeTiles.ts: in a worker, then a little every frame), and shows when all of it is.
import { component } from 'sigx';
import { Vector3, type WebGLRenderer } from 'three';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { tiles, useTimedFrame } from '../meter/timing.ts';
import { TILE_SIZE, parseTileId, tileId, tileOfWorld } from '@elmhood/protocol';
import { tileLoaders, tileData, tileVersion } from './tileIndex.ts';
import { planLevel, type Cell, type Level } from './stream/plan.ts';
import { Tile } from './Tile.tsx';
import { hud, me, travel } from '../state.ts';
import { makeTile, takeMade, unmake } from './madeTiles.ts';
import { heightAt } from './terrain.ts';
import { fitTrees } from './nature/trees.ts';
import { redraw, redrawn } from './redraw.ts';
import { runSlots, slotTime } from './slots.ts';
import { makeTextures } from './ground/textures.ts';
import { LOAD_RADIUS, TILE_CAP, UNLOAD_RADIUS } from '../config.ts';

export const TileStreamer = component((ctx) => {
    const state = ctx.signal({ ids: [] as string[] });
    makeTextures();
    const pending = new Set<string>();
    const rapier = useRapier();
    let acc = 1, gone = false;
    const three = useThree();

    /** tiles started whose plan has since dropped them: thrown away when they come */
    const cancelled = new Set<string>();
    const level: Level = { size: TILE_SIZE, load: LOAD_RADIUS, unload: UNLOAD_RADIUS, cap: TILE_CAP, perPlan: 2, ahead: 4 };
    const look = new Vector3();

    const update = () => {
        const { x, z } = me.position;
        if (three.camera) three.camera.getWorldDirection(look); else look.set(0, 0, -1);
        const fl = Math.hypot(look.x, look.z) || 1;
        const held = new Map<string, Cell>();
        for (const id of [...state.ids, ...pending]) if (!cancelled.has(id)) { const { tx, ty } = parseTileId(id); held.set(id, { cx: tx, cy: ty }); }
        // a couple started per tick keeps frames smooth
        const plan = planLevel(level, { x, z, vx: me.velocity.x, vz: me.velocity.z, fx: look.x / fl, fz: look.z / fl },
            held, (c) => tileId(c.cx, c.cy), (id) => tileLoaders.has(id));
        if (plan.drop.length) {
            const out = new Set(plan.drop);
            for (const id of plan.drop) if (pending.has(id)) cancelled.add(id); else if (tileData.delete(id)) tileVersion.n++;
            state.ids = state.ids.filter((id) => !out.has(id));
        }
        for (const id of plan.load) {
            // wanted again while still on its way: let it come after all
            if (cancelled.delete(id)) continue;
            pending.add(id); tiles.coming = pending.size;
            const far = () => cancelled.has(id);
            (async () => {
                const data = await tileLoaders.get(id)!();
                if (gone || far()) return;
                const world = rapier.world!;
                await makeTile(data, rapier.rapier!, world);
                if (gone || far()) { const m = takeMade(id); if (!gone) unmake(m, world); return; }
                tileData.set(id, data); tileVersion.n++;
                state.ids.push(id);
            })().catch((e) => console.error(`tile ${id}:`, e)).finally(() => { pending.delete(id); cancelled.delete(id); tiles.coming = pending.size; });
        }
        const c = tileOfWorld(x, z);
        hud.tile = tileId(c.tx, c.ty);
        hud.tilesLoaded = state.ids.length;
    };

    let last = performance.now();
    const eye = new Vector3();
    useTimedFrame('rutor', (_, dt) => {
        acc += dt;
        if (acc > 0.25) { acc = 0; update(); }
        const now = performance.now();
        // until there is ground to stand on, and to see, that comes first
        runSlots(slotTime(now - last, !!travel.target || redrawn.busy > 0 || heightAt(me.position.x, me.position.z) == null));
        last = now;
        if (three.camera) fitTrees(three.camera.getWorldPosition(eye));
    });
    // (three.js has listened longer: it is ready for it by then)
    const canvas = (three.gl as unknown as WebGLRenderer).domElement;
    canvas.addEventListener('webglcontextrestored', redraw);
    ctx.onUnmounted(() => { gone = true; canvas.removeEventListener('webglcontextrestored', redraw); });

    return () => <group name="tiles">{state.ids.map((id) => <Tile key={id} id={id} />)}</group>;
});
