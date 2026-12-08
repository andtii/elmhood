// Loose props (balls, wheelie bins, crates, cones) on the loaded tiles: dynamic Rapier bodies
// that start asleep where spawn.ts puts them, are pushed and kicked by the player, and are removed
// with their tile. Drawn as one InstancedMesh per kind, interpolated between physics ticks.
//
// Local only for now: every client simulates its own copies. Networking (who owns a body, the
// server relay) is stage (c) of docs/design/physics.md.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { tileBounds, parseTileId } from '@elmhood/protocol';
import { tileData } from '../../world/tileIndex.ts';
import { heightAt } from '../../world/terrain.ts';
import { onTick, alpha, stats } from '../loop.ts';
import { debug } from '../debug.ts';
import { KINDS, propGeometry, type PropKind } from './kinds.ts';
import { spawnsFor, type Spawn } from './spawn.ts';
import { props, addProp, removeProp, afterStep, createProp, type Prop } from './registry.ts';

const KIND_LIST = Object.keys(KINDS) as PropKind[];
/** How often loaded tiles are checked for props to spawn or remove (s). */
const SCAN = 0.5;

/** The tile is mounted (its terrain and colliders exist) when its height lookup works. */
function mounted(id: string): boolean {
    const { tx, ty } = parseTileId(id);
    const b = tileBounds(tx, ty);
    return heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2) != null;
}

export const Props = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const root = new Group();
    root.name = 'props';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const meshes = new Map<PropKind, InstancedMesh>();
    const geos = KIND_LIST.map((k) => propGeometry(k));
    const grow = (k: PropKind, need: number) => {
        const old = meshes.get(k);
        if (old && old.instanceMatrix.count >= need) return old;
        const m = new InstancedMesh(geos[KIND_LIST.indexOf(k)], mat, Math.max(64, need * 2));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        m.count = 0;
        if (old) { root.remove(old); old.dispose(); }
        meshes.set(k, m); root.add(m);
        return m;
    };

    const spawned = new Map<string, Prop[]>();
    const ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

    const create = (world: RAPIER.World, s: Spawn, tile: string): Prop | null => {
        const h = heightAt(s.x, s.z);
        if (h == null) return null;
        // the surface under the spawn point: pavement, kerb or platform, not only the terrain
        ray.origin = { x: s.x, y: h + 4, z: s.z };
        const hit = world.castRay(ray, 8, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_SENSORS);
        const y = hit ? h + 4 - hit.timeOfImpact : h;
        const p = createProp(R, world, s, y, tile);
        addProp(p);
        return p;
    };

    const drop = (world: RAPIER.World | null, p: Prop) => {
        removeProp(p);
        if (world) world.removeRigidBody(p.body);
    };

    if (import.meta.env.DEV) debug.props = () => [...props.values()].map((p) => ({ id: p.id, kind: p.kind, x: p.curr[0], y: p.curr[1], z: p.curr[2], awake: !p.body.isSleeping() }));

    let scanIn = 0;
    const off = onTick('post', (dt, world) => {
        // spawn the props of newly mounted tiles, remove those of unloaded ones
        scanIn -= dt;
        if (scanIn <= 0) {
            scanIn = SCAN;
            for (const [id, t] of tileData) {
                if (spawned.has(id) || !mounted(id)) continue;
                const list: Prop[] = [];
                for (const s of spawnsFor(t)) { const p = create(world, s, id); if (p) list.push(p); }
                spawned.set(id, list);
            }
            for (const [id, list] of spawned) {
                if (tileData.has(id) && mounted(id)) continue;
                for (const p of list) drop(world, p);
                spawned.delete(id);
            }
        }
        // poses of the awake bodies for interpolation (asleep ones keep theirs)
        let awake = 0;
        for (const p of props.values()) if (afterStep(p)) awake++;
        stats.awake = awake;
        stats.props = props.size;
    });

    const m4 = new Matrix4(), pos = new Vector3(), qa = new Quaternion(), qb = new Quaternion(), one = new Vector3(1, 1, 1);
    const n = new Map<PropKind, number>();
    useFrame(() => {
        const a = alpha();
        for (const k of KIND_LIST) n.set(k, 0);
        for (const p of props.values()) {
            const i = n.get(p.kind)!;
            const mesh = grow(p.kind, i + 1);
            const P = p.prev, C = p.curr;
            pos.set(P[0] + (C[0] - P[0]) * a, P[1] + (C[1] - P[1]) * a, P[2] + (C[2] - P[2]) * a);
            qa.set(P[3], P[4], P[5], P[6]); qb.set(C[3], C[4], C[5], C[6]);
            qa.slerp(qb, a);
            mesh.setMatrixAt(i, m4.compose(pos, qa, one));
            n.set(p.kind, i + 1);
        }
        for (const k of KIND_LIST) {
            const mesh = meshes.get(k);
            if (!mesh) continue;
            mesh.count = n.get(k)!;
            mesh.instanceMatrix.needsUpdate = true;
        }
    });

    ctx.onUnmounted(() => {
        off();
        for (const list of spawned.values()) for (const p of list) drop(rapier.world, p);
        spawned.clear();
        for (const m of meshes.values()) { root.remove(m); m.dispose(); }
        for (const g of geos) g.dispose();
        mat.dispose();
    });
    return () => <primitive object={root} />;
});
