// Loads tiles near the player and unloads distant ones (with hysteresis), in the order and within
// the cap stream/plan.ts gives. A tile is made ready first (madeTiles.ts: in a worker, then a little every frame), and shows when all of it is.
import { component } from 'sigx';
import { Vector3, type Scene, type WebGLRenderer } from 'three';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { tiles, useTimedFrame } from '../meter/timing.ts';
import { TILE_SIZE, parseTileId, tileId, tileOfWorld } from '@elmhood/protocol';
import { hasTile, loadTile, tileData, tileVersion } from './tileIndex.ts';
import { planLevel, type Cell, type Level } from './stream/plan.ts';
import { Tile } from './Tile.tsx';
import { hud, me, travel } from '../state.ts';
import { makeTile, takeMade, unmake } from './madeTiles.ts';
import { heightAt } from './terrain.ts';
import { fitSeen, lookFrom } from './asSeen.ts';
import { redraw, redrawn } from './redraw.ts';
import { runSlots, slotTime } from './slots.ts';
import { makeTextures } from './ground/textures.ts';
import { LOAD_RADIUS, TILE_CAP, UNLOAD_RADIUS } from '../config.ts';
import { forgetLakes, lateLakes } from './water/townWater.ts';
import { townRails } from './rail/towns.ts';
import { reached } from '../start/times.ts';

/** The eight tiles round one's own, and the speed (m/s) from which they aren't hurried. */
const ROUND = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy] as const)).filter(([dx, dy]) => dx || dy), FAST = 12;

export const TileStreamer = component((ctx) => {
    const state = ctx.signal({ ids: [] as string[] });
    makeTextures();
    const pending = new Set<string>();
    const rapier = useRapier();
    let acc = 1, gone = false;
    /** one of the eight tiles round the player's isn't there yet */
    let round = false;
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
            held, (c) => tileId(c.cx, c.cy), (id) => hasTile(id) === true);
        if (plan.drop.length) {
            const out = new Set(plan.drop);
            for (const id of plan.drop) { forgetLakes(id); if (pending.has(id)) cancelled.add(id); else if (tileData.delete(id)) tileVersion.n++; }
            state.ids = state.ids.filter((id) => !out.has(id));
        }
        for (const id of plan.load) {
            // wanted again while still on its way: let it come after all
            if (cancelled.delete(id)) continue;
            pending.add(id); tiles.coming = pending.size;
            const far = () => cancelled.has(id);
            (async () => {
                const data = await loadTile(id)!;
                reached('data');
                if (gone || far()) return;
                const world = rapier.world!;
                await makeTile(data, rapier.rapier!, world);
                if (gone || far()) { const m = takeMade(id); if (!gone) unmake(m, world); return; }
                tileData.set(id, data); tileVersion.n++;
                state.ids.push(id);
            })().catch((e) => console.error(`tile ${id}:`, e)).finally(() => {
                pending.delete(id); cancelled.delete(id); tiles.coming = pending.size;
                if (again.delete(id)) remake(id);
            });
        }
        const c = tileOfWorld(x, z);
        hud.tile = tileId(c.tx, c.ty);
        hud.tilesLoaded = state.ids.length;
        // (not at a train's or a car's speed, where new ones come all the time)
        round = new URLSearchParams(location.search).get('share') !== 'old' /* FOR TIMING ONLY */ && Math.hypot(me.velocity.x, me.velocity.z) < FAST && ROUND.some(([dx, dy]) => { const id = tileId(c.tx + dx, c.ty + dy); return hasTile(id) === true && !state.ids.includes(id); });
    };

    // a tile made before its lake field (water/townWater.ts) or its town's tracks (rail/towns.ts) came: made again with them, the new one shown in the
    // old one's place in one go (its colliders are in the world before the old ones leave)
    const made = new Map<string, number>();
    const again = new Set<string>();
    const remake = (id: string) => {
        if (gone) return;
        if (pending.has(id)) { again.add(id); return; }
        if (!state.ids.includes(id)) return;
        pending.add(id);
        (async () => {
            const data = await loadTile(id)!;
            if (gone || cancelled.has(id) || !state.ids.includes(id)) return;
            const world = rapier.world!;
            await makeTile(data, rapier.rapier!, world);
            if (gone || cancelled.has(id) || !state.ids.includes(id)) { const m = takeMade(id); if (!gone) unmake(m, world); return; }
            tileData.set(id, data); tileVersion.n++;
            made.set(id, (made.get(id) ?? 0) + 1);
            state.ids = [...state.ids];
        })().catch((e) => console.error(`tile ${id} made again:`, e)).finally(() => { pending.delete(id); cancelled.delete(id); tiles.coming = pending.size; });
    };
    lateLakes.fn = townRails.late = remake;

    let last = performance.now();
    const eye = new Vector3();
    // (whatever camera takes the picture, and after everything has moved)
    const looks: Scene['onBeforeRender'] = (_gl, _scene, camera) => lookFrom(camera);
    useTimedFrame('rutor', (_, dt) => {
        acc += dt;
        if (acc > 0.25) { acc = 0; update(); }
        const now = performance.now();
        // until there is ground to stand on, and to see, that comes first; then the tiles round it
        runSlots(slotTime(now - last, travel.target || redrawn.busy > 0 || heightAt(me.position.x, me.position.z) == null ? 'ground' : round ? 'round' : ''));
        last = now;
        if (three.scene) (three.scene as unknown as Scene).onBeforeRender = looks;
        if (three.camera) fitSeen(three.camera.getWorldPosition(eye));
    });
    // (three.js has listened longer: it is ready for it by then)
    const canvas = (three.gl as unknown as WebGLRenderer).domElement;
    canvas.addEventListener('webglcontextrestored', redraw);
    ctx.onUnmounted(() => { gone = true; lateLakes.fn = townRails.late = null; canvas.removeEventListener('webglcontextrestored', redraw); });

    return () => <group name="tiles">{state.ids.map((id) => <Tile key={`${id}#${made.get(id) ?? 0}`} id={id} />)}</group>;
});
