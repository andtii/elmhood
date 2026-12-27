// Loose props (balls, wheelie bins, crates, cones) on the loaded tiles: dynamic Rapier bodies
// that start asleep where spawn.ts puts them, are pushed and kicked by the player, and are removed
// with their tile. Drawn as one InstancedMesh per kind, interpolated between physics ticks.
//
// Shared between players by sync.ts: the client that last touched a body owns it and streams it,
// the others follow (docs/design/physics.md, stage c).
import { component } from 'sigx';
import { useTimedFrame } from '../../meter/timing.ts';
import { useRapier } from '@sigx/three-rapier';
import { Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { tileBounds, parseTileId } from '@elmhood/protocol';
import { tileData } from '../../world/tileIndex.ts';
import { heightAt } from '../../world/terrain.ts';
import { inView, mayBeInView, mayThrow } from '../../world/asSeen.ts';
import { firstThrow } from '../../world/nearShadows.ts';
import { onTick, alpha, stats } from '../loop.ts';
import { debug, PROBE } from '../debug.ts';
import { KINDS, propGeometry, type PropKind } from './kinds.ts';
import { inRank } from '../../taxi/rank.ts';
import { tileLoose } from './outOfTheWay.ts';
import type { Spawn } from './spawn.ts';
import { solidLater } from '../later.ts';
import { props, addProp, removeProp, afterStep, createProp, hooks, type Prop } from './registry.ts';
import { PropSync } from './sync.ts';
import { onBodyMessages, sendMessage, clientId, online, remotes } from '../../net/net.ts';

const KIND_LIST = Object.keys(KINDS) as PropKind[];
/** How often loaded tiles are checked for props to spawn or remove (s). */
const SCAN = 0.5;

/** The tile is mounted (its terrain and colliders exist) when its height lookup works; `solid`: and
 *  none of its colliders waits for somebody to touch them (physics/later.ts), before props are put on it. */
function mounted(id: string, solid = false): boolean {
    const { tx, ty } = parseTileId(id);
    const b = tileBounds(tx, ty), x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2;
    return heightAt(x, z) != null && !(solid && solidLater.waitsAt(x, z));
}

export const Props = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const root = new Group();
    root.name = 'props';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const meshes = new Map<PropKind, InstancedMesh>(), throwing = new Map<PropKind, number>();
    const geos = KIND_LIST.map((k) => propGeometry(k));
    /** no part of one is farther from its middle than this (m), nor from where it was a tick ago */
    const reach = new Map(KIND_LIST.map((k, i) => { const g = geos[i]!; g.computeBoundingSphere(); return [k, g.boundingSphere!.center.length() + g.boundingSphere!.radius + 1] as const; }));
    const grow = (k: PropKind, need: number) => {
        const old = meshes.get(k);
        if (old && old.instanceMatrix.count >= need) return old;
        const m = new InstancedMesh(geos[KIND_LIST.indexOf(k)], mat, Math.max(64, need * 2));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        firstThrow(m, () => throwing.get(k) ?? 0);
        m.count = 0;
        if (old) { root.remove(old); old.dispose(); }
        meshes.set(k, m); root.add(m);
        return m;
    };

    const spawned = new Map<string, Prop[]>();

    // network: who owns which body, and their streams
    const sync = new PropSync(R, {
        send: sendMessage,
        me: clientId,
        online,
        now: () => performance.now(),
        nearestOther: (x, z) => {
            let best = Infinity;
            for (const r of remotes.values()) {
                const e = r.samples[r.samples.length - 1]?.e;
                if (e) best = Math.min(best, Math.hypot(e.x - x, e.z - z));
            }
            return best;
        },
    });
    onBodyMessages((m) => sync.receive(m));
    hooks.touched = (p) => sync.touched(p);
    const offPre = onTick('pre', () => sync.beforeStep());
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
        sync.spawned(p);
        return p;
    };

    const drop = (world: RAPIER.World | null, p: Prop) => {
        sync.removing(p);
        removeProp(p);
        if (world) world.removeRigidBody(p.body);
    };

    if (PROBE) debug.props = () => [...props.values()].map((p) => ({ id: p.id, kind: p.kind, x: p.curr[0], y: p.curr[1], z: p.curr[2], awake: !p.body.isSleeping(), owner: p.net.owner, remote: p.body.isKinematic() }));

    let scanIn = 0;
    const off = onTick('post', (dt, world) => {
        // spawn the props of newly mounted tiles, remove those of unloaded ones
        scanIn -= dt;
        if (scanIn <= 0) {
            scanIn = SCAN;
            for (const id of tileData.keys()) {
                const loose = tileLoose.get(id);
                if (spawned.has(id) || !loose || !mounted(id, true)) continue;
                const list: Prop[] = [];
                for (const s of loose) {
                    if (inRank(s.x, s.z)) continue;   // (no cones under the taxis: taxi/rank.ts)
                    const p = create(world, s, id);
                    if (p) list.push(p);
                }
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
        for (const p of props.values()) if (afterStep(p, dt)) awake++;
        sync.afterStep();
        stats.awake = awake;
        stats.props = props.size;
    });

    const m4 = new Matrix4(), pos = new Vector3(), to = new Vector3(), qa = new Quaternion(), qb = new Quaternion(), one = new Vector3(1, 1, 1);
    const n = new Map<PropKind, number>();
    const write = () => {
        const a = alpha();
        for (const k of KIND_LIST) n.set(k, 0);
        // those that throw a shadow into the map first, then the others in view
        const draw = (p: Prop) => {
            if (hooks.away?.(p.curr[0], p.curr[2])) return;
            const i = n.get(p.kind)!;
            const mesh = grow(p.kind, i + 1);
            // (read from the lists by three.js: a number handed over is a new object, eleven a thing a frame)
            pos.fromArray(p.prev).lerp(to.fromArray(p.curr), a);
            qa.fromArray(p.prev, 3).slerp(qb.fromArray(p.curr, 3), a);
            mesh.setMatrixAt(i, m4.compose(pos, qa, one));
            n.set(p.kind, i + 1);
        };
        const throws = (p: Prop) => mayThrow(p.curr[0], p.curr[1], p.curr[2], reach.get(p.kind)!);
        for (const p of props.values()) if (throws(p)) draw(p);
        for (const k of KIND_LIST) throwing.set(k, n.get(k)!);
        for (const p of props.values()) if (!throws(p) && mayBeInView(p.curr[0], p.curr[1], p.curr[2], reach.get(p.kind)!)) draw(p);
        for (const k of KIND_LIST) {
            const mesh = meshes.get(k);
            if (!mesh) continue;
            mesh.count = n.get(k)!;
            mesh.visible = mesh.count > 0;
            mesh.instanceMatrix.needsUpdate = true;
        }
    };
    useTimedFrame('föremål', write);
    // (and once more right before the picture, when the camera has turned or jumped since)
    const unseen = inView(write);

    ctx.onUnmounted(() => {
        off(); offPre(); unseen();
        onBodyMessages(null);
        hooks.touched = null;
        for (const list of spawned.values()) for (const p of list) drop(rapier.world, p);
        spawned.clear();
        for (const m of meshes.values()) { root.remove(m); m.dispose(); }
        for (const g of geos) g.dispose();
        mat.dispose();
    });
    return () => <primitive object={root} />;
});
