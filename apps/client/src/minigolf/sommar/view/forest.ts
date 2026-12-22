// Hole 8's forest: the moose that grazes by the lane's clock (holes.ts, MOOSE), its antlers across the lane while it does; the spruces,
// the boulders the way round goes about, fly agarics for posts, and an owl.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { circlesOf, WALL_H } from '../../sim.ts';
import { heightOf } from '../floor.ts';
import { MOOSE, SOMMAR, YARDS } from '../holes.ts';
import { fromHole, groundAt, PLACES, rnd2, smooth } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat } from './mats.ts';
import { many } from './plants.ts';

/** How far the moose has its head down (0..1) at clock t: all the way for as long as the ball meets its antlers. */
const grazes = (t: number) => { const { period, on } = MOOSE, q = ((t % period) + period) % period; return q <= on ? 1 : Math.max(1 - smooth(on, on + 0.8, q), smooth(period - 0.9, period, q)); };
/** From its shoulder to the antlers' tips when they're down (m), and how high the shoulder is. */
const REACH = 1.1, SHOULDER = 1.1;

export function makeForest(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.moose, root = new Group(), mat = modelMat(); root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const model = (name: string, x: number, y: number, z: number, yaw = 0, to: Group = root, size = 1) => { const o = new Mesh(oneMesh(m, name), mat); o.position.set(x, z, -y); o.rotation.y = yaw; o.scale.setScalar(size); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

    // it faces the way its antlers send no ball: across them, towards the tee
    const fx = -Math.sin(MOOSE.ang), fy = Math.cos(MOOSE.ang), moose = new Group(), up = YARDS[8]![0]!.up + 0.04; moose.position.set(MOOSE.x - fx * REACH, up, -(MOOSE.y - fy * REACH)); moose.rotation.y = Math.atan2(fx, -fy); root.add(moose);
    model('moose_', 0, 0, 0, 0, moose);
    const neck = new Group(), head = new Group(); neck.position.y = SHOULDER; head.position.z = 0.95; moose.add(neck); neck.add(head); model('neck_', 0, 0, 0, 0, neck); model('head_', 0, 0, 0, 0, head); model('antler_', 0, 0, 0, 0, head);

    for (const [x, y, r] of circlesOf(h)) model('agaric_', x, y, heightOf(h, x, y) - 0.01, x * 7, root, r / 0.056);
    // round posts where the timber ends, at the two openings between the ways
    const wood = new MeshStandardMaterial({ color: '#a8743f', roughness: 0.6 }); for (const y of [3.5, 4.6, 6.9, 8]) { const o = new Mesh(new CylinderGeometry(0.075, 0.075, WALL_H + 0.09, 24), wood); o.position.set(-0.625, heightOf(h, -0.6, y) + (WALL_H - 0.05) / 2, -y); o.castShadow = o.receiveShadow = true; root.add(o); }
    // the boulders between the two ways
    for (const [x, y, s, yaw] of [[-0.93, 5.02, 0.80, 0.2], [-0.91, 5.5, 0.86, 2.9], [-0.95, 6.0, 0.78, 0.9], [-0.92, 6.42, 0.84, 3.3]] as const) model('rock_', x, y, heightOf(h, x, y) - 0.02, yaw, root, s);
    const ground = (x: number, y: number) => { const [wx, , wz] = fromHole(i, x, y); return groundAt(wx, wz) - p.y; };
    for (const [x, y, s] of [[1.35, 3.1, 1.2], [-2.75, 5.7, 1.5], [1.9, 7.6, 1.6], [-1.75, 2.6, 0.9]] as const) model('rock_', x, y, ground(x, y) - 0.04, x * 5, root, s);
    model('stub_', -1.35, 1.75, ground(-1.35, 1.75)); const owl = model('owl_', -1.35, 1.75, ground(-1.35, 1.75) + 0.30, 0.5);

    const at = (x: number, y: number, s: number, yaw: number) => { const [wx, , wz] = fromHole(i, x, y); return { x: wx, y: groundAt(wx, wz) - 0.05, z: wz, s, yaw }; };
    const trees = [[-3.7, 5.6, 1.1], [-3.2, 8.1, 1.25], [2.9, 8.5, 1.1], [3.7, 6.6, 1.3], [-4.0, 2.9, 1.2], [-2.5, 10.7, 1.15], [2.5, 11.1, 1.3], [0.4, 12.3, 1.2], [-4.6, 10.2, 1.4], [4.5, 9.4, 1.45], [-1.2, 13.4, 1.5]].map(([x, y, s], k) => at(x!, y!, s!, k * 2.4));
    const caps = Array.from({ length: 26 }, (_, k) => { const a = rnd2(k, 921) * 6.28, c = [[-2.8, 7.4], [1.7, 2.3], [2.3, 7.2], [-1.6, 9.6], [-1.9, 1.6]][k % 5]!, r = 0.12 + 0.35 * rnd2(k, 922); return at(c[0]! + Math.cos(a) * r, c[1]! + Math.sin(a) * r, 0.35 + 0.6 * rnd2(k, 923), a); });
    const loose = [...many(oneMesh(m, 'spruce_'), mat, trees, 1e6), ...many(oneMesh(m, 'agaric_'), mat, caps, 1e6)];

    return {
        root, loose,
        update(t: number) {
            const k = grazes(t), idle = 1 - k; // up: looking about; down: cropping the grass
            neck.rotation.x = -0.72 + 1.36 * k + 0.02 * Math.sin(t * 1.3); neck.rotation.y = 0.16 * Math.sin(t * 0.6) * idle;
            head.rotation.set(0.90 + 0.30 * k + 0.03 * Math.sin(t * 5) * idle, 0.25 * Math.sin(t * 0.9) * idle, 0.05 * Math.sin(t * 1.1) * idle);
            const look = Math.sin(t * 0.37); owl.rotation.y = 0.5 + 0.9 * Math.sign(look) * smooth(0.2, 0.5, Math.abs(look));
        },
    };
}
