// The mushrooms in the forests near the player (patches.ts), one instanced mesh a kind, and finding
// them: walk up to one (PICK m) and a line says what it was; it is picked, unless it is a fly agaric,
// which is left standing. What one player finds is their own: another still finds the same mushroom.
import { component } from 'sigx';
import { say } from '../hud/say.ts';
import { Group, InstancedMesh, Object3D } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { FOOT } from '../physics/playerBody.ts';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { environment } from '../sky/environment.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { shroomsOf, type Shroom } from './patches.ts';
import { KINDS, KIND_LIST, foundText, type Kind } from './season.ts';
import { markFound, svamp, wasFound } from './store.ts';
import { shroomGeo, shroomMat } from './models.ts';
import { nopeSound, pickSound } from './sound.ts';

/** Drawn within (m), at most so many of a kind; found within (m). */
const VIEW = 70, MOST = 300, PICK = 1.4;
/** Drawn this much larger than the models (a mushroom must be seen from a few steps in the shade). */
const SIZE = 1.5;

type Placed = Shroom & { y: number };

export const SvampForest = component((ctx) => {
    const root = new Group();
    root.name = 'svamp';
    const geo = shroomGeo();
    const meshes = {} as Record<Kind, InstancedMesh>;
    for (const k of KIND_LIST) {
        const m = new InstancedMesh(geo[k], shroomMat, MOST);
        m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
        meshes[k] = m;
        root.add(m);
    }
    const o = new Object3D();
    /** tile -> its mushrooms today, with their ground heights */
    const byTile = new Map<string, Placed[]>();
    let day = '', near: Placed[] = [], every = 0, drawn = -1, lastPoison = '';

    function tilesFor(day: string) {
        for (const id of [...byTile.keys()]) if (!tileData.has(id)) byTile.delete(id);
        const px = me.position.x, pz = me.position.z;
        for (const [id, t] of tileData) {
            if (byTile.has(id)) continue;
            // only tiles the player is near (in or within VIEW of)
            const x0 = t.tx * 250, z1 = -t.ty * 250;
            const dx = Math.max(x0 - px, 0, px - (x0 + 250)), dz = Math.max(z1 - 250 - pz, 0, pz - z1);
            if (Math.hypot(dx, dz) > VIEW + 30) continue;
            if (heightAt(x0 + 125, z1 - 125) == null) continue; // its ground isn't there yet
            byTile.set(id, shroomsOf(t, day).map((s) => ({ ...s, y: heightAt(s.x, s.z) ?? 0 })));
            break; // one tile a look: placing costs a little
        }
    }
    function gather() {
        const px = me.position.x, pz = me.position.z;
        near = [];
        for (const list of byTile.values()) for (const m of list) {
            if (Math.abs(m.x - px) > VIEW || Math.abs(m.z - pz) > VIEW) continue;
            if (wasFound(day, m.id)) continue;
            near.push(m);
        }
        near.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
        const n = {} as Record<Kind, number>;
        for (const k of KIND_LIST) n[k] = 0;
        for (const m of near) {
            if (n[m.kind] >= MOST) continue;
            o.position.set(m.x, m.y - 0.02, m.z);
            o.rotation.set(m.tilt, m.yaw, 0);
            o.scale.setScalar(m.s * SIZE);
            o.updateMatrix();
            meshes[m.kind].setMatrixAt(n[m.kind]++, o.matrix);
        }
        for (const k of KIND_LIST) { meshes[k].count = n[k]; meshes[k].instanceMatrix.needsUpdate = true; }
        drawn = svamp.version;
    }

    function find(m: Placed) {
        if (KINDS[m.kind].poison) {
            // said once a mushroom, and it stays
            if (lastPoison === m.id) return;
            lastPoison = m.id;
            say(foundText(m.kind), 3200); nopeSound();
            return;
        }
        markFound(day, m.id);
        say(foundText(m.kind));
        pickSound(m.kind === 'karljohan');
    }

    useTimedFrame('svamp', (_, dt) => {
        const d = environment.date;
        if (!d) return;
        if (d !== day) { day = d; byTile.clear(); drawn = -1; }
        every -= dt;
        if (every <= 0) { every = 0.5; tilesFor(day); gather(); }
        else if (drawn !== svamp.version) gather();
        if (me.anim === RIDE_ANIM) return;
        const px = me.position.x, pz = me.position.z, feet = me.position.y - FOOT;
        for (const m of near) {
            const dx = m.x - px, dz = m.z - pz, dd = dx * dx + dz * dz;
            if (dd > PICK * PICK) break;
            if (Math.abs(feet - m.y) < 1.5) find(m);
        }
    });

    ctx.onUnmounted(() => { for (const k of KIND_LIST) meshes[k].dispose(); });
    return () => <primitive object={root} />;
});
