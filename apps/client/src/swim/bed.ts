// The same weathered boulders as on land. Only a diver needs the nearby patch.
import { placeChance } from '@elmhood/town-kit';
import { Color, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { thingModel } from '../world/gardens/models.ts';
import { heightAt } from '../world/terrain.ts';
import { waterAt } from '../world/light/state.ts';

/** Metre grid, with little groups and bare sand between. */
export function stoneSize(x: number, z: number) {
    const patch = Math.sin(x * 0.63 + z * 0.31) + Math.cos(z * 0.78);
    const v = placeChance(x, z, 17);
    return v < 0.43 - patch * 0.22 ? 0 : 0.055 + 0.42 * placeChance(x, z, 5) ** 3;
}

export function bed() {
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    mat.defines = { NO_WEATHER: '' };
    const radius = 11;
    const mesh = new InstancedMesh(thingModel('stone', 0.42).rest.geometry(), mat, (2 * radius + 1) ** 2);
    const m = new Matrix4(), scale = new Vector3(), color = new Color();
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    let cx = Infinity, cz = Infinity;
    function frame(x: number, z: number) {
        if (Math.abs(cx - x) < 1.8 && Math.abs(cz - z) < 1.8) return;
        cx = Math.round(x); cz = Math.round(z);
        let n = 0;
        for (let i = cx - radius; i <= cx + radius; i++) for (let j = cz - radius; j <= cz + radius; j++) {
            const r = stoneSize(i, j);
            if (!r) continue;
            const px = i + placeChance(i, j, 2), pz = j + placeChance(i, j, 3);
            const l = waterAt(px, pz);
            if (l == null) continue;
            const y = heightAt(px, pz);
            if (y == null || y > l - 0.75) continue;
            const a = placeChance(i, j, 8);
            mesh.setMatrixAt(n, m.makeRotationY(6.28 * a).scale(scale.set(1.45 * r, r * (0.46 + 0.5 * a), r)).setPosition(px, y, pz));
            mesh.setColorAt(n++, color.setRGB(0.73, 0.69, 0.55).multiplyScalar(0.55 + a));
        }
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return { mesh, frame, dispose() { mesh.dispose(); mesh.geometry.dispose(); mat.dispose(); } };
}
