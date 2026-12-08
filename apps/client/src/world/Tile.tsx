// One loaded tile: generated objects, static colliders, and any hand-detailed content.
import { component, type Define } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { MeshBuilder, addBuilding, type GenTile } from '@elmhood/town-kit';
import { buildTile } from './tileMeshes.ts';
import { detailLoaders, tileLayerLoaders, tileData } from './tileIndex.ts';
import { registerTerrain, unregisterTerrain, sampleGrid } from './terrain.ts';
import type { Component } from './detail.ts';

type Props = Define.Prop<'id', string, true>;

export const Tile = component<Props>((ctx) => {
    const t = tileData.get(ctx.props.id)! as GenTile;
    const rapier = useRapier();
    const heightAt = (x: number, z: number) => sampleGrid(t.terrain[0], x, z);

    // Buildings with a hand-made building.tsx replace their generated massing.
    const details = detailLoaders.get(t.id) ?? new Map<string, () => Promise<{ default: Component }>>();
    const objs = buildTile(t, new Set(details.keys()));
    registerTerrain(t);

    const handles: number[] = [];
    const R = rapier.rapier!, world = rapier.world!;
    // Hand-detailed buildings are left out of the merged mesh; keep their generated massing as
    // the collider so detail authors get physics for free (they only add visuals).
    const detailMass = new MeshBuilder();
    for (const b of t.buildings) if (details.has(b.id)) addBuilding(detailMass, b);
    if (detailMass.triangles) objs.colliders.push(detailMass.trimesh());
    for (const c of objs.colliders) {
        const col = world.createCollider(R.ColliderDesc.trimesh(c.vertices, c.indices));
        handles.push(col.handle);
    }

    const loaded = ctx.signal({ list: [] as { key: string; C: Component; gen?: unknown }[] });
    for (const [bid, load] of details) {
        const gen = t.buildings.find((b) => b.id === bid);
        if (!gen) { console.warn(`detail for ${bid} but tile ${t.id} has no such building`); continue; }
        load().then((m) => loaded.list.push({ key: bid, C: m.default, gen }));
    }
    const layer = tileLayerLoaders.get(t.id);
    layer?.().then((m) => loaded.list.push({ key: '__tile', C: m.default }));

    ctx.onUnmounted(() => {
        unregisterTerrain(t.id);
        for (const h of handles) { const c = world.getCollider(h); if (c) world.removeCollider(c, false); }
        objs.dispose();
    });

    return () => (
        <group name={`tile-${t.id}`}>
            <primitive object={objs.root} />
            {loaded.list.map(({ key, C, gen }) => key === '__tile'
                ? <C key={key} tile={t} heightAt={heightAt} />
                : <C key={key} gen={gen} heightAt={heightAt} />)}
        </group>
    );
});
