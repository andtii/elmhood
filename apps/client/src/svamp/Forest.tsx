// The mushrooms in the forests near the player (patches.ts), one instanced mesh a kind, and picking
// them: walk up to one (PICK m) and it is in the basket, unless it is a fly agaric or the basket is
// full. With Svampboken, a small glint spins over the ones near by. Picks are this player's own:
// another player still finds the mushroom you took.
import { component } from 'sigx';
import { Group, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { FOOT } from '../physics/playerBody.ts';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { environment } from '../sky/environment.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { shroomsOf, type Shroom } from './patches.ts';
import { KINDS, KIND_LIST, type Kind } from './season.ts';
import { capacity, inBasket, onDay, pick, wasPicked } from './basket.ts';
import { commit, line, svamp } from './store.ts';
import { glintGeo, shroomGeo, shroomMat } from './models.ts';
import { nopeSound, pickSound } from './sound.ts';

/** Drawn within (m), at most so many of a kind; picked within (m); glints within (m). */
const VIEW = 70, MOST = 300, PICK = 1.4, GLINT = 18, GLINTS = 24;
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
    const gGeo = glintGeo(), gMat = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    const glints = new InstancedMesh(gGeo, gMat, GLINTS);
    glints.count = 0; glints.frustumCulled = false;
    root.add(glints);
    const o = new Object3D();
    /** tile -> its mushrooms today, with their ground heights */
    const byTile = new Map<string, Placed[]>();
    let day = '', near: Placed[] = [], every = 0, drawn = -1, t = 0, lastBlock = 0;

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
        const px = me.position.x, pz = me.position.z, s = svamp.save;
        near = [];
        for (const list of byTile.values()) for (const m of list) {
            if (Math.abs(m.x - px) > VIEW || Math.abs(m.z - pz) > VIEW) continue;
            if (wasPicked(s, day, m.id)) continue;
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

    function tryPick(m: Placed) {
        const s = onDay(svamp.save, day);
        const r = pick(s, day, m.id, m.kind);
        if (r.ok) {
            commit(r.save);
            pickSound(m.kind === 'karljohan');
            line(`${KINDS[m.kind].name}! ${inBasket(r.save)}/${capacity(r.save)} i korgen`);
            return;
        }
        // said once, not again while standing at it
        const now = performance.now();
        if (now - lastBlock < 2500) return;
        lastBlock = now;
        if (r.why === 'giftig') { line('Flugsvamp är giftig, den låter vi stå', 3000); nopeSound(); }
        else if (r.why === 'full') { line(`Korgen är full (${capacity(s)} svampar). Sälj dem på torget!`, 3500); nopeSound(); }
    }

    useTimedFrame('svamp', (_, dt) => {
        t += dt;
        const d = environment.date;
        if (!d) return;
        if (d !== day) { day = d; byTile.clear(); drawn = -1; }
        every -= dt;
        if (every <= 0) { every = 0.5; tilesFor(day); gather(); }
        else if (drawn !== svamp.version) gather();
        const px = me.position.x, pz = me.position.z;
        const feet = me.position.y - FOOT;
        const afoot = me.anim !== RIDE_ANIM;
        let g = 0;
        for (const m of near) {
            const dx = m.x - px, dz = m.z - pz, dd = dx * dx + dz * dz;
            if (dd > GLINT * GLINT) break;
            if (afoot && dd < PICK * PICK && Math.abs(feet - m.y) < 1.5) tryPick(m);
            if (svamp.save.bok && m.kind !== 'flugsvamp' && g < GLINTS) {
                o.position.set(m.x, m.y + 0.55 + Math.sin(t * 2.5 + m.x) * 0.06, m.z);
                o.rotation.set(0, t * 2 + m.z, 0);
                o.scale.setScalar(1);
                o.updateMatrix();
                glints.setMatrixAt(g++, o.matrix);
            }
        }
        glints.count = g;
        glints.instanceMatrix.needsUpdate = true;
    });

    ctx.onUnmounted(() => { for (const k of KIND_LIST) meshes[k].dispose(); glints.dispose(); gGeo.dispose(); gMat.dispose(); });
    return () => <primitive object={root} />;
});
