// One loaded tile: generated objects, static colliders, and any hand-detailed content.
import { component, type Define } from 'sigx';
import { objectRef, useThree } from '@sigx/three';
import { timed, tiles, useTimedFrame } from '../meter/timing.ts';
import type { Group, PerspectiveCamera } from 'three';
import { useRapier } from '@sigx/three-rapier';
import { MeshBuilder, addBuilding, type GenTile } from '@elmhood/town-kit';
import { buildTile } from './tileMeshes.ts';
import { addLamps, platformLamps, removeLamps } from '../sky/lamps.ts';
import { hallsOf } from '../hall/found.ts';
import { detailLoaders, tileLayerLoaders, tileData, streetData } from './tileIndex.ts';
import { registerTerrain, unregisterTerrain, sampleGrid } from './terrain.ts';
import { fitDetail } from './lod.ts';
import type { Component, DetailModule } from './detail.ts';

type Props = Define.Prop<'id', string, true>;

export const Tile = component<Props>((ctx) => {
    const t = tileData.get(ctx.props.id)! as GenTile;
    const rapier = useRapier();
    const heightAt = (x: number, z: number) => sampleGrid(t.terrain[0], x, z);

    // Buildings with a hand-made building.tsx replace their generated massing.
    const details = detailLoaders.get(t.id) ?? new Map<string, () => Promise<DetailModule>>();
    // a hall's way in (hall/) opens a gap in the generated fences and rails in front of its door
    const begun = performance.now();
    const objs = timed('bygga rutor', () => buildTile(t, new Set(details.keys()), hallsOf(t).flatMap((h) => h.gaps ?? []), streetData.get(t.id)));
    registerTerrain(t);
    // a hall's ceiling light
    addLamps(`halls ${t.id}`, hallsOf(t).map((h) => ({
        x: h.floor.reduce((s, p) => s + p[0], 0) / h.floor.length, z: h.floor.reduce((s, p) => s + p[1], 0) / h.floor.length,
        y: h.ceilingY + 0.5, r: 9, k: 1.2,
    })));
    addLamps(`platforms ${t.id}`, t.areas.filter((a) => a.kind === 'platform' && a.top?.length).flatMap((a) => platformLamps(a.ring, a.top![0])));

    const handles: number[] = [];
    const R = rapier.rapier!, world = rapier.world!;
    // Hand-detailed buildings are left out of the merged mesh; keep their generated massing as
    // the collider so detail authors get physics for free (they only add visuals). A building.tsx
    // that exports `collider(gen)` (a building you can walk into) replaces its massing with that,
    // once its module has loaded.
    const own = new Set<string>();
    let massHandle = -1;
    const addMass = () => {
        if (massHandle >= 0) { const c = world.getCollider(massHandle); if (c) world.removeCollider(c, false); massHandle = -1; }
        const detailMass = new MeshBuilder();
        for (const b of t.buildings) if (details.has(b.id) && !own.has(b.id)) addBuilding(detailMass, b);
        if (!detailMass.triangles) return;
        const m = detailMass.trimesh();
        massHandle = world.createCollider(R.ColliderDesc.trimesh(m.vertices, m.indices)).handle;
    };
    timed('kollisionsytor', () => {
        addMass();
        for (const c of objs.colliders) handles.push(world.createCollider(R.ColliderDesc.trimesh(c.vertices, c.indices)).handle);
    });
    tiles.last = t.id; tiles.ms = performance.now() - begun;
    let gone = false;

    const loaded = ctx.signal({ list: [] as { key: string; C: Component; gen?: unknown }[] });
    for (const [bid, load] of details) {
        const gen = t.buildings.find((b) => b.id === bid);
        if (!gen) { console.warn(`detail for ${bid} but tile ${t.id} has no such building`); continue; }
        load().then((m) => {
            if (gone) return;
            if (typeof m.collider === 'function') {
                const c = m.collider(gen);
                handles.push(world.createCollider(R.ColliderDesc.trimesh(c.vertices, c.indices)).handle);
                own.add(bid);
                addMass();
            }
            timed('handgjort', () => { loaded.list.push({ key: bid, C: m.default, gen }); });
        });
    }
    const layer = tileLayerLoaders.get(t.id);
    layer?.().then((m) => timed('handgjort', () => { loaded.list.push({ key: '__tile', C: m.default }); }));

    // hand-made content: no more of it than shows from where the camera is
    const hand = objectRef<Group>(), three = useThree();
    let since = Math.random() * 0.3;
    useTimedFrame('rutor', (_, dt) => {
        since += dt;
        if (since < 0.3 || !hand.current) return;
        since = 0;
        fitDetail(hand.current, three.camera as unknown as PerspectiveCamera, three.gl!.domElement!.height);
    });

    ctx.onUnmounted(() => {
        gone = true;
        unregisterTerrain(t.id);
        removeLamps(`halls ${t.id}`);
        removeLamps(`platforms ${t.id}`);
        if (massHandle >= 0) handles.push(massHandle);
        for (const h of handles) { const c = world.getCollider(h); if (c) world.removeCollider(c, false); }
        objs.dispose();
    });

    return () => (
        <group name={`tile-${t.id}`}>
            <primitive object={objs.root} />
            <group ref={hand} name="hand-made">
                {loaded.list.map(({ key, C, gen }) => key === '__tile'
                    ? <C key={key} tile={t} heightAt={heightAt} />
                    : <C key={key} gen={gen} heightAt={heightAt} />)}
            </group>
        </group>
    );
});
