// Loads tiles near the player and unloads distant ones (with hysteresis).
import { component } from 'sigx';
import { tiles, useTimedFrame } from '../meter/timing.ts';
import { TILE_SIZE, tileBounds, tileId, tileOfWorld, parseTileId } from '@elmhood/protocol';
import { tileLoaders, tileData } from './tileIndex.ts';
import { Tile } from './Tile.tsx';
import { hud, me } from '../state.ts';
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
    let acc = 1;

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
            tileLoaders.get(id)!().then((data) => {
                pending.delete(id); tiles.coming = pending.size;
                if (distToTile(id, me.position.x, me.position.z) > unload) return;
                tileData.set(id, data);
                state.ids.push(id);
            });
        }
        hud.tile = tileId(c.tx, c.ty);
        hud.tilesLoaded = state.ids.length;
    };

    useTimedFrame('rutor', (_, dt) => { acc += dt; if (acc > 0.25) { acc = 0; update(); } });

    return () => <group name="tiles">{state.ids.map((id) => <Tile key={id} id={id} />)}</group>;
});
