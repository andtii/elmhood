// The bicycles nobody rides: in the stands (one mesh per tile) and on their kickstands.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Color, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { bicycle } from '../townsfolk/company.ts';
import { stillPatches, under, type Patch } from '../world/stillPatches.ts';
import { onlySeen } from '../world/few.ts';
import { reflective } from '../sky/reflex.ts';
import { REFLECTOR } from '../world/cycle.ts';
import { PROPS_LOD_DISTANCE } from '../world/props/furniture.ts';
import { stance } from './pose.ts';
import { away, bikes, isBicycle, paintOf, slots, standing, tileSlots } from './store.ts';
import { underOnPath } from './wheelGround.ts';

/** The figures' material, but a bicycle's own colour goes only on what is white in the model, its painted parts: the spokes, the tyres, the saddle and the lamps keep theirs. */
const bikeMaterial = figureMaterial.clone();
bikeMaterial.onBeforeCompile = (s, r) => {
    figureMaterial.onBeforeCompile(s, r);
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor = vec4( color, 1.0 );\n#ifdef USE_INSTANCING_COLOR\nif ( color.g > 0.99 ) vColor.rgb = instanceColor.rgb;\n#endif');
};
bikeMaterial.customProgramCacheKey = () => 'bicycle-1';
// (the red behind and the white in front, told by their own colours, which no paint has, send one's own lamp's light back)
reflective(bikeMaterial, REFLECTOR);

/** How far over one leans on its kickstand (rad). */
const KICK = 0.1;
const LOOSE = 60;

export const Bikes = component((ctx) => {
    const three = useThree(), root = new Group();
    root.name = 'bicycles';
    const shape = bicycle('#ffffff', false);
    const tiles = new Map<string, { mesh: InstancedMesh; room: number; /** out of it when the tile is far off */ near: Group; stop(): void }>();
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), one = new Vector3(1, 1, 1), c = new Color(), fit = { y: 0, pitch: 0 };
    const put = (mesh: InstancedMesh, id: number, x: number, y: number, z: number, yaw: number, pitch: number, lean: number) => {
        mesh.setMatrixAt(mesh.count, m.compose(p.set(x, y, z), q.setFromEuler(e.set(pitch, yaw, lean, 'YXZ')), one));
        mesh.setColorAt(mesh.count, c.set(paintOf(id)));
        mesh.count++;
    };
    const done = (mesh: InstancedMesh) => {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    const make = (room: number, into: Group) => {
        const mesh = new InstancedMesh(shape, bikeMaterial, room);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'bicycles';
        into.add(mesh);
        return mesh;
    };
    const loose = make(LOOSE, root);
    loose.frustumCulled = false;
    loose.count = 0;

    const drawStands = () => {
        for (const [id, t] of tiles) if (tileSlots.get(id)?.size !== t.room) { t.stop(); root.remove(t.near); t.mesh.dispose(); tiles.delete(id); stillPatches.drop(`bikes ${id}`); }
        for (const [id, list] of tileSlots) {
            let t = tiles.get(id);
            if (!t) { const near = new Group(); root.add(near); tiles.set(id, t = { mesh: make(list.size, near), room: list.size, near, stop() {} }); }
            t.stop();
            t.mesh.count = 0;
            const feet: Patch[] = [];
            for (const s of list.values()) {
                const bike = standing(s);
                if (!bike) continue;
                put(t.mesh, bike, s.x, s.y, s.z, s.a, s.pitch, 0);
                feet.push(under('bicycle', s.x, s.y, s.z, s.a)!);
            }
            done(t.mesh);
            stillPatches.put(`bikes ${id}`, feet);
            t.mesh.computeBoundingSphere();
            t.stop = onlySeen(t.mesh);
        }
    };
    const drawLoose = () => {
        const cam = three.camera!.position;
        loose.count = 0;
        const feet: Patch[] = [];
        for (const b of away.values()) {
            if (b.rider || b.slot || !isBicycle(b.id) || loose.count === LOOSE || Math.hypot(b.x - cam.x, b.z - cam.z) > PROPS_LOD_DISTANCE) continue;
            stance(underOnPath, b.x, b.y, b.z, b.yaw, fit);
            put(loose, b.id, b.x, fit.y, b.z, b.yaw, fit.pitch, KICK);
            feet.push(under('bicycle', b.x, fit.y, b.z, b.yaw)!);
        }
        if (feet.length || hadLoose) stillPatches.put('bikes', feet);
        hadLoose = feet.length > 0;
        loose.visible = loose.count > 0;
        if (loose.count) done(loose);
    };

    let drawn = -1, since = 1, hadLoose = false;
    useTimedFrame('cyklar', (_, dt) => {
        const changed = drawn !== bikes.version;
        if (changed) { drawn = bikes.version; drawStands(); }
        since += dt;
        if (!changed && since < 0.5) return;
        since = 0;
        drawLoose();
        const cam = three.camera!.position;
        for (const t of tiles.values()) {
            const s = t.mesh.boundingSphere;
            t.near.visible = (!s || Math.hypot(s.center.x - cam.x, s.center.z - cam.z) < PROPS_LOD_DISTANCE);
        }
    });
    ctx.onUnmounted(() => { stillPatches.drop('bikes'); for (const [id, t] of tiles) { stillPatches.drop(`bikes ${id}`); t.stop(); t.mesh.dispose(); } loose.dispose(); shape.dispose(); });
    return () => <primitive object={root} />;
});

/** For the checks (probe.ts): the places of the loaded tiles [id, x, y, z, the bicycle in it or 0]. */
export const bikeProbe = () => ({
    mine: bikes.mine,
    slots: [...slots.values()].map((s) => [s.id, s.x, s.y, s.z, standing(s)]),
    away: [...away.values()].map((b) => ({ ...b })),
});
