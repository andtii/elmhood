import * as T from 'three';
import type { Parts } from '../../games/table/parts.ts';

// A single dynamic point buffer for all overlapping hits.
export function sparks(p: Parts) {
    const count = 120;
    const pos = new T.BufferAttribute(new Float32Array(count * 3), 3);
    const rgb = new T.BufferAttribute(new Float32Array(count * 3), 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', pos);
    geo.setAttribute('color', rgb);
    const mat = new T.PointsMaterial({ size: 7, map: p.glow, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    const dust = new T.Points(geo, mat);
    dust.frustumCulled = false;
    p.scene.add(dust);
    const velocity = Array.from({ length: count }, () => new T.Vector3());
    const life = new Float32Array(count);
    let next = 0;
    return {
        hit(x: number, y: number, points: number, height = 12) {
            for (let j = 0; j < (points >= 500 ? 30 : 14); j++) {
                const i = next++ % count, a = i * 2.4, speed = 34 + i % 11 * 7;
                pos.setXYZ(i, x, height, y);
                velocity[i]!.set(speed * Math.sin(a), 23 + i % 8 * 12, speed * Math.cos(a));
                life[i] = .25 + i % 7 * .045;
            }
        },
        step(dt: number) {
            let any = false;
            for (let i = 0; i < count; i++) {
                if (life[i]! <= 0) continue;
                any = true;
                const v = velocity[i]!;
                v.y -= 390 * dt;
                pos.setXYZ(i, pos.getX(i) + v.x * dt, pos.getY(i) + v.y * dt, pos.getZ(i) + v.z * dt);
                const l = life[i] = Math.max(0, life[i]! - dt);
                rgb.setXYZ(i, 6 * l, 3 * l, l);
            }
            dust.visible = any;
            if (any) pos.needsUpdate = rgb.needsUpdate = true;
        },
    };
}
