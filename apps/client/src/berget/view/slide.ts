// The avalanche as it is seen: a cloud of snow that boils along the ground, two arms of it reaching ahead on
// either side (one rides with it behind one, and sees them), and blocks that tumble in its front. Every puff's
// place follows from the time and its number alone, so there is nothing to keep.
import { Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { World } from '../features.ts';
import { SLIDE, type Slide } from '../slide.ts';
import { noise, rand2 } from '../noise.ts';
import { heightAt, slideX } from '../terrain.ts';
import { makePuffs } from './spray.ts';
import { thing } from './things.ts';

/** A lump of packed snow: a ball, knocked about. */
function lump() {
    const g = new IcosahedronGeometry(1, 2), p = g.getAttribute('position'), v = new Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.82 + 0.2 * noise(v.x * 1.7 + 3, v.y * 1.7 + v.z * 2.3, 212) + 0.12 * noise(v.x * 4 + v.z, v.y * 4, 213); p.setXYZ(i, v.x * k, v.y * k, v.z * k); g.getAttribute('normal').setXYZ(i, v.x, v.y, v.z); }
    return g;
}

export function makeSlideView(w: World, puffs: number, blocks: number) {
    const cloud = makePuffs(puffs), { at, how } = cloud, root = new Group(), ball = lump(), snow = thing({ color: '#e6ecf4', rough: 0.95, snow: 0.4 });
    const lumps = new InstancedMesh(ball, snow, blocks); lumps.frustumCulled = false; root.add(lumps, cloud.mesh); root.visible = false;
    const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), y = (x: number, z: number) => heightAt(w.field.h, x, z); let thick = 0;
    const r = (i: number, k: number) => rand2(i, k, 211), arm = (u: number) => 20 * Math.max(0, Math.abs(u) - 0.45) ** 1.3 / 0.46;
    return {
        root, noShade: [cloud.mesh],
        update(t: number, dt: number, s: Slide | null) {
            thick = Math.max(0, Math.min(1, thick + (s && s.v > 1 ? dt * 1.2 : -dt * 0.7))); root.visible = thick > 0; if (!root.visible || !s) { if (!s) thick = 0; root.visible = false; return; }
            const go = Math.min(1, s.v / 9);
            for (let i = 0; i < puffs; i++) {
                const life = 2.4 + 1.8 * r(i, 1), a = (t / life + r(i, 2)) % 1, u = r(i, 3) * 2 - 1, k = i * 4;
                // thrown up at the front, left behind as it goes on
                const z = s.z + arm(u) - s.v * life * a * 0.62 - 7 * r(i, 4) + 3 * go, x = slideX(z) + u * SLIDE.half + 2.5 * Math.sin(t * 0.7 + i), size = (3.4 + 4.2 * r(i, 5) ** 2) * (0.6 + 1.9 * a) * (1 - 0.45 * Math.abs(u));
                at[k] = x; at[k + 1] = y(x, z) + size * 0.42 + (2 + 21 * r(i, 6) ** 1.4 * (1 - 0.7 * Math.abs(u))) * a ** 0.6 * go; at[k + 2] = z; at[k + 3] = size;
                how[k] = thick * Math.min(1, a * 9) * (1 - a) ** 0.8; how[k + 1] = r(i, 7); how[k + 2] = r(i, 8) * 6.28 + (r(i, 9) - 0.5) * t * 1.2; how[k + 3] = 0.62;
            }
            cloud.show(puffs);
            for (let i = 0; i < blocks; i++) {
                const life = 1.1 + r(i, 21), a = (t / life + r(i, 22)) % 1, u = r(i, 23) * 2 - 1, z = s.z + arm(u) * 0.8 + 4 * go - s.v * life * a * 0.4, x = slideX(z) + u * SLIDE.half * 0.92, size = (0.12 + 0.5 * r(i, 24) ** 4) * thick * Math.min(1, a * 6, (1 - a) * 6);
                lumps.setMatrixAt(i, M.compose(P.set(x, y(x, z) + size * 0.5 + 1.7 * go * r(i, 25) * Math.abs(Math.sin(a * 6.28)), z), Q.setFromEuler(E.set(t * (3 + 5 * r(i, 26)), r(i, 27) * 6, i)), S.set(size, size * 0.8, size * 1.1)));
            }
            lumps.instanceMatrix.needsUpdate = true;
        },
        dispose() { cloud.dispose(); ball.dispose(); snow.dispose(); lumps.dispose(); },
    };
}
