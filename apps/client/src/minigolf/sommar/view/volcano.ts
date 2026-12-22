// Hole 9's volcano: rock heaped up about the lane that winds round it, with lava in its cracks, the hole in its crater, smoke and
// sparks, the rock the tubes come out of, basalt columns, and turtles in the cove by the green.
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, TorusGeometry, Vector3 } from 'three';
import { edgeDist } from '../../../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../../../packages/protocol/src/ring.ts';
import type { P2 } from '../../course.ts';
import { heightOf, ringsOf } from '../floor.ts';
import { SOMMAR, VOLCANO, WATERS } from '../holes.ts';
import { fromHole, groundAt, noise, PLACES, rnd2, smooth } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat, patch } from './mats.ts';
import { makePuffs } from './steam.ts';

const CELL = 0.05, TIMBER = 0.07;

export function makeVolcano(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.volcano, root = new Group(), mat = modelMat(), { x: cx, y: cy, crater, foot } = VOLCANO; root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const model = (name: string, x: number, y: number, z: number, yaw = 0, size = 1, to: Group = root) => { const o = new Mesh(oneMesh(m, name), mat); o.position.set(x, z, -y); o.rotation.y = yaw; o.scale.setScalar(size); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    const ground = (x: number, y: number) => { const [wx, , wz] = fromHole(i, x, y); return groundAt(wx, wz) - p.y; };

    // the rock: a sheet over all that isn't lane, steep up from the timber, highest round the crater, down to the grass at its foot
    const rings = ringsOf(h).map((r): P2[] => [...r, r[0]!]), pos: number[] = [], idx: number[] = [], hot: number[] = [], at = new Map<string, number>();
    const off = (x: number, y: number) => (rings.some((r) => inRing(r, x, y)) ? -1 : Math.min(...rings.map((r) => edgeDist(r, x, y)))) - TIMBER;
    const point = (a: number, b: number) => {
        const k = `${a},${b}`, had = at.get(k); if (had !== undefined) return had;
        const x = cx + a * CELL, y = cy + b * CELL, r = Math.hypot(x - cx, y - cy), d = Math.max(0, off(x, y)), rough = noise(x * 5 + 40, y * 5 + 40) - 0.5, fine = noise(x * 13 + 9, y * 13 + 70) - 0.5, lane = heightOf(h, x, y), low = ground(x, y) - 0.12;
        const cone = lane + 0.02 + Math.min(d * 3.4, 0.62) * (1 + 0.9 * rough) + fine * 0.06 * smooth(0, 0.1, d), skirt = lane + 0.03 + Math.min(d * 1.1, 0.20) * (1 + 1.4 * rough) + fine * 0.07 * smooth(0, 0.1, d), inner = smooth(1.35, 1.1, r);
        const top = skirt + (cone - skirt) * inner, z = low + (top - low) * (1 - smooth(1.9, foot, r));
        pos.push(x, z, -y); hot.push(Math.max(inner, smooth(foot, 1.7, r) * 0.8)); at.set(k, hot.length - 1); return hot.length - 1;
    };
    const N = Math.ceil(foot / CELL);
    for (let b = -N; b < N; b++) for (let a = -N; a < N; a++) { const x = cx + (a + 0.5) * CELL, y = cy + (b + 0.5) * CELL; if (Math.hypot(x - cx, y - cy) > foot || off(x, y) < -0.035) continue; const q = [point(a, b), point(a + 1, b), point(a + 1, b + 1), point(a, b + 1)] as const; idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('hot', new BufferAttribute(new Float32Array(hot), 1)); g.setIndex(idx); g.computeVertexNormals();
    const lava = patch(new MeshStandardMaterial({ roughness: 0.95 }), 'sommar-lava', {
        head: 'attribute float hot; varying float vHot;', begin: 'vHot = hot;', pars: 'varying float vHot; float glow = 0.0;',
        colour: /* glsl */ `vec2 lq = vWorld.xz; float c1 = texture2D(uNoise, lq * 0.11 + 0.3).r, c2 = texture2D(uNoise, lq * 0.17 + vWorld.y * 0.12).g, grain = texture2D(uNoise, lq * 1.9 + vWorld.y).a;
            float crack = min(abs(c1 - 0.5), abs(c2 - 0.5)); glow = smoothstep(0.020, 0.002, crack + 0.010 * grain) * vHot * (0.75 + 0.25 * sin(uTime * 1.3 + c1 * 40.0));
            diffuseColor.rgb = mix(vec3(0.045, 0.038, 0.040), vec3(0.150, 0.125, 0.120), grain) * (1.0 - 0.5 * smoothstep(0.05, 0.02, crack));`,
        emissive: 'totalEmissiveRadiance += glow * mix(vec3(2.4, 0.30, 0.02), vec3(3.2, 1.25, 0.15), glow);',
    });
    const rock = new Mesh(g, lava); rock.castShadow = rock.receiveShadow = true; root.add(rock);

    // the hole in the crater, its rim aglow
    const deep = heightOf(h, cx, cy), ember = new MeshStandardMaterial({ color: '#ff5a10', emissive: '#ff4a08', emissiveIntensity: 1.6, roughness: 0.7 });
    const hole = new Mesh(new CircleGeometry(0.135, 32).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#0a0403', roughness: 1 })), rim = new Mesh(new TorusGeometry(0.14, 0.012, 10, 40).rotateX(Math.PI / 2), ember); hole.position.set(cx, deep + 0.012, -cy); rim.position.set(cx, deep + 0.012, -cy); root.add(hole, rim);

    const stone = (name: string, x: number, y: number, z: number, yaw = 0, size = 1) => { const o = model(name, x, y, z, yaw, size); o.geometry.setAttribute('hot', new BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(0.7), 1)); o.material = lava as never; };
    stone('gate_rock', cx, VOLCANO.out - 0.30, heightOf(h, cx, VOLCANO.out)); model('gate_ring', cx, VOLCANO.out - 0.30, heightOf(h, cx, VOLCANO.out));
    for (const [x, y, s, yaw] of [[-3.15, 6.0, 1.15, 0.4], [1.75, 6.2, 0.95, 2.1], [-3.35, 2.7, 0.8, 1.2]] as const) model('column_', x, y, ground(x, y) + 0.05, yaw, s);
    for (const [x, y, s, yaw] of [[-2.35, 7.55, 1.1, 0.3], [0.95, 7.6, 1.2, 1.8], [-2.7, 1.55, 0.9, 2.6], [2.35, 4.9, 1.0, 0.9], [-0.55, 2.2, 0.8, 4], [1.6, 8.3, 0.7, 5]] as const) { stone('stone_rock', x, y, ground(x, y), yaw, s); model('stone_glow', x, y, ground(x, y), yaw, s); }

    // turtles on their rounds
    const ponds = WATERS[9]!.ponds, turtles = [0, 1].map((k) => { const o = new Group(); root.add(o); model('turtle_', 0, 0, 0, 0, 1 - 0.25 * k, o); const fins = [-1, 1].map((s) => { const f = model('flipper', s * 0.12, -0.11, 0.01, s < 0 ? Math.PI : 0, 1 - 0.25 * k, o); return { f, s }; }); return { o, fins, q: ponds[k]! }; });

    // sparks: some now and then, a shower when a ball goes down
    const S = 46, sparks = new InstancedMesh(new BoxGeometry(0.022, 0.022, 0.022), ember, S), M = new Matrix4(), V = new Vector3(); sparks.frustumCulled = false; root.add(sparks);
    const smoke = makePuffs(70, 4.2, 0.07, 0.62, 0.75, 0.42); root.updateMatrixWorld(true); let due = 0, n = 0, since = 9;
    return {
        root, smoke: smoke.mesh,
        erupt() { since = 0; },
        /** `below`: a ball is on its way up it, seen from above: little smoke. */
        update(t: number, dt: number, below: boolean) {
            since += dt; ember.emissiveIntensity = 1.5 + 0.5 * Math.sin(t * 2.1) + (since < 1.5 ? 1.5 - since : 0);
            for (let k = 0; k < S; k++) {
                const own = k < 10, a = own ? (t * 0.55 + rnd2(k, 941)) % 1 : since / 1.7, e = a * 1.35, w = rnd2(k, 942) * 6.28 + (own ? Math.floor(t * 0.55 + rnd2(k, 941)) * 2.4 : 0), out = 0.25 + 0.75 * rnd2(k, 943), v = (own ? 1.9 : 2.9) + 1.3 * rnd2(k, 944);
                const z = deep + 0.3 + v * e - 4.2 * e * e, s = a < 1 && z > deep ? 1 - 0.75 * a : 0; M.makeRotationY(w + a * 9).scale(V.set(s, s, s)).setPosition(cx + Math.cos(w) * out * e, z, -cy + Math.sin(w) * out * e); sparks.setMatrixAt(k, M);
            }
            sparks.instanceMatrix.needsUpdate = true;
            for (const [k, { o, fins, q }] of turtles.entries()) {
                const a = t * (k ? -0.13 : 0.11) + k * 2, x = q.x + Math.cos(a) * q.rx * 0.6, y = q.y + Math.sin(a) * q.ry * 0.62, dir = k ? -1 : 1, dx = -Math.sin(a) * q.rx * dir, dy = Math.cos(a) * q.ry * dir;
                o.position.set(x, q.up + 0.008 * Math.sin(t * 1.6 + k), -y); o.rotation.y = Math.atan2(dx, -dy); for (const { f, s } of fins) f.rotation.set(0, (s < 0 ? Math.PI : 0) + s * 0.35 * Math.sin(t * 2.2 + k), 0.4 * Math.sin(t * 2.2 + 1 + k));
            }
            due += Math.min(dt, 0.1) * (since < 2 ? 26 : below ? 2 : 13);
            while (due > 1) { due -= 1; n++; const a = rnd2(n, 951) * 6.28; V.set(cx + Math.cos(a) * crater * 0.5, deep + 0.75, -(cy + 0.25) + Math.sin(a) * crater * 0.4).applyMatrix4(root.matrixWorld); smoke.puff(V, 0.1, 0.35 + 0.3 * rnd2(n, 952), 0, rnd2(n, 953)); }
        },
    };
}
