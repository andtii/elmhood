// Hole 7's sawmill: the water wheel whose long paddles come down on the lane as the ball meets them (holes.ts, MILL), the
// flume that drives it, the shed with its saw and the log going through it, the conveyors, stumps, piles, and the foreman.
import { BoxGeometry, type BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three';
import { circlesOf } from '../../sim.ts';
import { heightOf } from '../floor.ts';
import { MILL, SOMMAR, WATERS, YARDS } from '../holes.ts';
import { PLACES, rnd2, smooth } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat } from './mats.ts';
import { makePuffs } from './steam.ts';
import { beltMat } from './store.ts';
import { flowMat, geo } from './water.ts';

/** The wheel's turn at clock t: a paddle straight down in the middle of each period's time on the lane. */
const turn = (t: number) => (2 * Math.PI * ((t - MILL.on / 2) % (4 * MILL.period))) / (4 * MILL.period);
/** The shed's middle, and the flume: its spout, how it leads away from the lane, and how it falls. */
const SHED = { x: -3.05, y: 4.5 }, FLUME = { x: 1.55, y: 3.3, up: 2.80, yaw: 0.36, fall: 0.03 };

export function makeMill(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.mill, root = new Group(), mat = modelMat(), pond = WATERS[7]!.ponds[0]!; root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const add = (o: Mesh, x: number, y: number, z: number, yaw = 0, to: Group = root) => { o.position.set(x, z, -y); o.rotation.y = yaw; o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    const model = (name: string, x: number, y: number, z: number, yaw = 0, to: Group = root, size = 1) => { const o = add(new Mesh(oneMesh(m, name), mat), x, y, z, yaw, to); o.scale.setScalar(size); return o; };

    const wheel = model('wheel_', 0, MILL.y, MILL.up); for (const x of [-0.85, 0.94, 2.12]) model('stand_', x, MILL.y, MILL.up);
    for (const [x, y, r] of circlesOf(h)) model('stump_', x, y, heightOf(h, x, y), x * 9, root, r / 0.09);

    // the conveyors, with a roller at either end
    const steel = new MeshStandardMaterial({ color: '#9aa0a5', roughness: 0.35, metalness: 0.7 });
    for (const z of h.decks![0]!.zones!) if (z.k === 'boost') {
        const [a, b, c, d] = z.box, belt = new PlaneGeometry(c - a, d - b); belt.rotateX(-Math.PI / 2); add(new Mesh(belt, beltMat(z.ax, z.ay)), (a + c) / 2, (b + d) / 2, heightOf(h, 0, b) + 0.004).castShadow = false;
        for (const y of [b, d]) add(new Mesh(new BoxGeometry(c - a, 0.007, 0.035), steel), 0, y, heightOf(h, 0, b) + 0.004);
    }

    // the flume, on its own legs, and its water: along it, over its lip, and down round the wheel
    const flume = new Group(); flume.position.set(FLUME.x, FLUME.up, -FLUME.y); flume.rotation.set(FLUME.fall, -FLUME.yaw, 0, 'YXZ'); root.add(flume); model('flume_', 0, 0, 0, 0, flume);
    const strip = (at: (k: number) => [number, number], n: number, half: number, fall: number, x = 0) => {
        const pos: number[] = [], run: number[] = [], idx: number[] = []; let s = 0;
        for (let k = 0; k <= n; k++) { const [y, z] = at(k / n); if (k) { const [a, b] = at((k - 1) / n); s += Math.hypot(y - a, z - b); } for (const e of [-1, 0, 1]) { pos.push(x + e * half, z, -y); run.push(s, e * 0.8, fall); } if (k) { const q = k * 3; for (const e of [0, 1]) idx.push(q - 3 + e, q + e, q - 2 + e, q - 2 + e, q + e, q + 1 + e); } }
        return geo(pos, run, idx);
    };
    const jet = flowMat('jet', 0.75), wet = (g: BufferGeometry, to: Group) => { const o = new Mesh(g, jet); o.renderOrder = 8; o.receiveShadow = true; to.add(o); };
    wet(strip((k) => [7.4 * (1 - k), 0.085], 20, 0.235, 0.12), flume);
    const drop = FLUME.up + 0.08 - MILL.up;   // from the lip to the wheel's far side, then with it down to the pond
    wet(strip((k) => [FLUME.y - 0.32 * k, FLUME.up + 0.085 - 0.175 * k * k], 5, 0.24, 0.2, FLUME.x), root);
    wet(strip((k) => { const a = 0.02 + k * 2.03, r = drop - 0.17 - 0.03 * k; return [MILL.y - Math.sin(a) * r, MILL.up + Math.cos(a) * r]; }, 16, 0.31, 0.26, FLUME.x), root);

    // the shed: the bench, the blade, the log on its carriage and the foreman riding on it
    const floor = YARDS[7]![0]!.up + 0.045, shed = new Group(); shed.position.set(SHED.x, floor, -SHED.y); root.add(shed);
    const ground = new PlaneGeometry(2.9, 4.4); ground.rotateX(-Math.PI / 2); add(new Mesh(ground, new MeshStandardMaterial({ color: '#c08d4c', roughness: 1, emissive: '#c08d4c', emissiveIntensity: 0.12 })), 0, 0, 0.004, 0, shed).castShadow = false;
    model('shed_', 0, 0, 0, 0, shed); model('bench_', 0.35, 0, 0, 0, shed); model('dust', 0.95, 0.35, 0, 0.4, shed); const blade = model('blade_', 0.35, 0, 0.60, 0, shed);
    const ride = new Group(); shed.add(ride); const log = model('log_', 0.21, 0, 0.765, 0, ride); log.scale.set(0.9, 0.9, 1); const boss = model('beaver_', 0.21, -0.45, 0.885, 0.9, ride); model('helmet', 0, 0, 0, 0, boss as unknown as Group);
    model('planks', -0.55, -0.9, 0, 0, shed); model('planks', -0.55, 0.95, 0, 0, shed);

    // piles: along the pond's far side, and logs afloat on it
    const pile = YARDS[7]![1]!.up + 0.045, spots: [number, number, number, number][] = [];
    for (const [row, n] of [[0, 5], [1, 4], [2, 3]] as const) for (let k = 0; k < n; k++) spots.push([2.5, 5.0 + 0.16 + row * 0.148 + k * 0.296, pile + 0.14 + row * 0.256, Math.PI / 2 + 0.05 * (rnd2(k, row + 901) - 0.5)]);
    const logs = new InstancedMesh(oneMesh(m, 'log_'), mat, spots.length), M = new Matrix4(), S = new Matrix4(); spots.forEach(([x, y, z, yaw], k) => { const s = 0.94 + 0.1 * rnd2(k, 905); logs.setMatrixAt(k, M.makeRotationY(yaw).multiply(S.makeScale(s, s, 1)).setPosition(x, z, -y)); }); logs.castShadow = logs.receiveShadow = true; root.add(logs);
    const afloat = [[2.45, 2.55, 0.3], [2.5, 3.3, -0.5]].map(([x, y, yaw]) => model('log_', x!, y!, pond.up, yaw, root, 0.62));
    model('planks', -2.3, 1.75, heightOf(h, -0.6, 1.3) + 0.03, 0.5);

    // saw dust flying from the blade, and spray where the wheel dips
    const N = 60, chips = new InstancedMesh(new BoxGeometry(0.016, 0.008, 0.012), new MeshStandardMaterial({ color: '#e8c07a', roughness: 1 }), N); chips.frustumCulled = false; shed.add(chips);
    const spray = makePuffs(50, 0.8, 0.02, 0.14, 0.2, 0.45), at = new Vector3(); root.updateMatrixWorld(true); let due = 0, n = 0, gone = 0;
    return {
        root, spray: spray.mesh,
        update(t: number, dt: number) {
            wheel.rotation.x = turn(t);
            // there through the blade in nine seconds, back in three
            const q = (t % 12) / 12, k = q < 0.75 ? q / 0.75 : 1 - smooth(0.75, 1, q), y = -1.15 + 2.3 * k, cut = q < 0.75 && Math.abs(y) < 0.98;
            ride.position.z = -y; blade.rotation.x -= Math.min(dt, 0.05) * (cut ? 19 : 26); boss.position.y = 0.885 + (cut ? 0.004 * Math.sin(t * 61) : 0); boss.rotation.y = 0.9 + 0.5 * Math.sin(t * 0.7);
            afloat.forEach((o, j) => { o.position.y = pond.up + 0.008 * Math.sin(t * 1.4 + j * 2); o.rotation.z = 0.05 * Math.sin(t * 0.9 + j); });
            gone = cut ? Math.min(1, gone + dt * 3) : Math.max(0, gone - dt * 3); chips.visible = gone > 0;
            if (chips.visible) { for (let j = 0; j < N; j++) { const a = (t * 1.7 + rnd2(j, 911)) % 1, e = a * 0.62, s = rnd2(j, 912) < gone ? 1 : 0; M.makeRotationY(a * 20 + j).scale(at.set(s, s, s)).setPosition(0.35 + (0.1 + 0.9 * rnd2(j, 913)) * e, Math.max(0.01, 0.72 + (0.4 + 1.3 * rnd2(j, 914)) * e - 4.9 * e * e), 0.35 + (rnd2(j, 915) - 0.2) * e * 1.3); chips.setMatrixAt(j, M); } chips.instanceMatrix.needsUpdate = true; }
            due += Math.min(dt, 0.1) * 45; while (due > 1) { due -= 1; n++; at.set(FLUME.x + (rnd2(n, 1) - 0.5) * 0.7, pond.up + 0.03, -(MILL.y - 0.75 - 0.3 * rnd2(n, 5))).applyMatrix4(root.matrixWorld); spray.puff(at, (rnd2(n, 2) - 0.5) * 0.4, 0.2 + 0.3 * rnd2(n, 3), 0.2 * rnd2(n, 4), rnd2(n, 6)); }
        },
    };
}
