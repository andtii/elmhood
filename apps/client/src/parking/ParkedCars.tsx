// The parked cars, drawn: two InstancedMeshes per car type (the traffic's models), rewritten only
// when the player has walked on a bit or the hour has changed what stands there.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { Color, Group, InstancedMesh, MeshStandardMaterial } from 'three';
import { me } from '../state.ts';
import { TOUCH } from '../device.ts';
import { tileData } from '../world/tileIndex.ts';
import { figureMaterial } from '../kuller/material.ts';
import { carModels, paintOf } from '../traffic/models.ts';
import { MOST, OFF, nearby, refresh } from './nearby.ts';

/** Look round again after the player has moved this far (m), or this long (s). */
const STEP = 12, EVERY = 20;

export const ParkedCars = component((ctx) => {
    const root = new Group();
    root.name = 'parked cars';
    const trimMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
    trimMat.defines!.NO_WEATHER = '';
    const models = carModels();
    const meshes = models.map((m) => [m.body, m.trim].map((geo, k) => {
        const mesh = new InstancedMesh(geo, k ? trimMat : figureMaterial, MOST);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.castShadow = !TOUCH;
        mesh.receiveShadow = true;
        if (!k) mesh.setColorAt(0, new Color(1, 1, 1));
        root.add(mesh);
        return mesh;
    }));
    let ax = NaN, az = NaN, tiles = -1, left = 0;

    useTimedFrame('parkerade', (_s, dt) => {
        if (OFF) return;
        left -= dt;
        const p = me.position;
        // (a tile that has just loaded brings its own)
        if (left > 0 && tiles === tileData.size && Math.hypot(p.x - ax, p.z - az) < STEP) return;
        // a tile's ground is there a little after its data
        left = tiles === tileData.size ? EVERY : 1;
        ax = p.x; az = p.z; tiles = tileData.size;
        refresh(ax, az);
        const n = models.map(() => 0);
        for (const c of nearby) {
            const t = (c.kind >> 4) % models.length, i = n[t]++;
            meshes[t][0].setMatrixAt(i, c.m);
            meshes[t][0].setColorAt(i, paintOf(c.kind));
            meshes[t][1].setMatrixAt(i, c.m);
        }
        meshes.forEach((pair, t) => pair.forEach((mesh) => {
            mesh.count = n[t];
            mesh.visible = n[t] > 0;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }));
    });

    ctx.onUnmounted(() => {
        for (const pair of meshes) for (const mesh of pair) mesh.dispose();
        trimMat.dispose();
    });
    return () => <primitive object={root} />;
});
