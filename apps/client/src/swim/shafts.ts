// Narrow shafts of scattered light below the surface. The two sides of each
// ribbon fade to zero and the bed cuts it off. One draw, only below water.
import { AdditiveBlending, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';
import { environment } from '../sky/environment.ts';
import { immersion } from './dive.ts';

export function shafts() {
    const geo = new PlaneGeometry(1, 1, 8, 4);
    const color: number[] = [];
    for (const fade of [0, 1, 0.52, 0.18, 0]) for (const alpha of [0, 0.07, 0.31, 0.71, 1, 0.71, 0.31, 0.07, 0]) color.push(1, 1, 0.86, fade * alpha);
    geo.setAttribute('color', new Float32BufferAttribute(color, 4));
    const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    mat.forceSinglePass = true;
    const mesh = new InstancedMesh(geo, mat, 25), m = new Matrix4();
    mesh.frustumCulled = false;
    mesh.visible = false;
    function frame(x: number, y: number, z: number) {
        const t = environment.now / 1000;
        mat.opacity = immersion.pool ? 0.09 : 0.115 * environment.daylight * (1 - 0.85 * environment.cloudCover);
        mesh.visible = mat.opacity > 0.005;
        if (!mesh.visible) return;
        let n = 0;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const a = Math.round(x / 5) + i, b = Math.round(z / 5) + j;
            const phase = a * 42.39 + b * 26.83;
            const px = a * 5 + Math.sin(phase) * 1.8, pz = b * 5 + Math.cos(phase) * 1.8;
            const fade = Math.max(0, 1 - Math.hypot(px - x, pz - z) / 8);
            if (!fade) continue;
            const w = fade * (3.8 + Math.sin(t * 0.8 + phase));
            m.set(w * Math.cos(phase), 2 + 0.2 * Math.sin(t + phase), 0, px,
                0, 7, 0, y - 3.32,
                w * Math.sin(phase), 1, 1, pz,
                0, 0, 0, 1);
            mesh.setMatrixAt(n++, m);
        }
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
    }
    return { mesh, frame, dispose() { mesh.dispose(); mat.dispose(); geo.dispose(); } };
}
