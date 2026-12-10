// Loads tiles near the player and unloads distant ones (with hysteresis). A tile is made ready
// first (madeTiles.ts: in a worker, then a little every frame), and shows when all of it is.
import { component } from 'sigx';
import { Vector3, type WebGLRenderer } from 'three';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { tiles, useTimedFrame } from '../meter/timing.ts';
import { TILE_SIZE, tileBounds, tileId, tileOfWorld, parseTileId } from '@elmhood/protocol';
import { tileLoaders, tileData } from './tileIndex.ts';
import { Tile } from './Tile.tsx';
import { hud, me, travel } from '../state.ts';
import { makeTile, takeMade, unmake } from './madeTiles.ts';
import { heightAt } from './terrain.ts';
import { fitTrees } from './nature/trees.ts';
import { redraw, redrawn } from './redraw.ts';
import { runSlots, slotTime } from './slots.ts';
import { LOAD_RADIUS, UNLOAD_RADIUS } from '../config.ts';

function distToTile(id: string, x: number, z: number) {
    const { tx, ty } = parseTileId(id);
    const b = tileBounds(tx, ty);
    const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    return Math.hypot(dx, dz);
}

export const TileStreamer = component((ctx) => {
    const state = ctx.signal({ ids: [] as string[] });
    const pending = new Set<string>();
    const rapier = useRapier();
    let acc = 1, gone = false;

    const update = () => {
        const { x, z } = me.position;
        // look farther ahead when moving fast (cars later)
        const speed = Math.hypot(me.velocity.x, me.velocity.z);
        const load = LOAD_RADIUS + speed * 4, unload = UNLOAD_RADIUS + speed * 4;
        const keep = state.ids.filter((id) => distToTile(id, x, z) <= unload);
        if (keep.length !== state.ids.length) {
            for (const id of state.ids) if (!keep.includes(id)) tileData.delete(id);
            state.ids = keep;
        }
        const r = Math.ceil(load / TILE_SIZE);
        const c = tileOfWorld(x, z);
        const want: { id: string; d: number }[] = [];
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const id = tileId(c.tx + dx, c.ty + dy);
            if (tileData.has(id) || pending.has(id) || !tileLoaders.has(id)) continue;
            const d = distToTile(id, x, z);
            if (d <= load) want.push({ id, d });
        }
        want.sort((a, b) => a.d - b.d);
        for (const { id } of want.slice(0, 2)) { // a couple per tick keeps frames smooth
            pending.add(id); tiles.coming = pending.size;
            const far = () => distToTile(id, me.position.x, me.position.z) > unload;
            (async () => {
                const data = await tileLoaders.get(id)!();
                if (gone || far()) return;
                const world = rapier.world!;
                await makeTile(data, rapier.rapier!, world);
                if (gone || far()) { const m = takeMade(id); if (!gone) unmake(m, world); return; }
                tileData.set(id, data);
                state.ids.push(id);
            })().catch((e) => console.error(`tile ${id}:`, e)).finally(() => { pending.delete(id); tiles.coming = pending.size; });
        }
        hud.tile = tileId(c.tx, c.ty);
        hud.tilesLoaded = state.ids.length;
    };

    let last = performance.now();
    const three = useThree(), eye = new Vector3();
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
