// The railway round the green of hole 1: ballast, sleepers and rails, the little steam engine with its tender
// and coach, and the crossing with its bars and lamps. All of it goes by the same clock as the ball.
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, BoxGeometry, Vector3 } from 'three';
import { RAIL, RAIL_LENGTH, railAt, trainAt, TRAIN_V } from '../holes.ts';
import { PLACES, rnd2 } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat, patch, shared } from './mats.ts';
import { makePuffs } from './steam.ts';

const SIZE = 0.1, GAUGE = 0.072;
/** A band along the rails: its section [out from the middle, up] swept once round. */
function along(sect: [number, number][], n: number): BufferGeometry {
    const pos: number[] = [], idx: number[] = [], m = sect.length;
    for (let i = 0; i <= n; i++) { const r = railAt((i / n) * RAIL_LENGTH - 1e-6 * (i === n ? 1 : 0)); for (const [d, u] of sect) pos.push(r.x - r.dir[1] * d, u, -(r.y + r.dir[0] * d)); }
    for (let i = 0; i < n; i++) for (let k = 0; k + 1 < m; k++) { const a = i * m + k, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function makeTrain(models: Models) {
    const p = PLACES[0]!, root = new Group(), mat = modelMat(); root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const put = (m: Mesh, to: Group = root) => { m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    // the bed, the sleepers, the rails; over the lane the sleepers lie flush in boards
    put(new Mesh(along([[0.24, -0.075], [0.15, -0.012], [-0.15, -0.012], [-0.24, -0.075]], 260), patch(new MeshStandardMaterial({ roughness: 1 }), 'sommar-ballast', { colour: 'float g1 = texture2D(uNoise, vWorld.xz * 9.0).b, g2 = texture2D(uNoise, vWorld.xz * 2.3).a; diffuseColor.rgb = mix(vec3(0.13, 0.115, 0.105), vec3(0.42, 0.37, 0.32), g1 * 0.75 + g2 * 0.25);' })));
    const n = Math.round(RAIL_LENGTH / 0.095), sleepers = new InstancedMesh(new BoxGeometry(0.036, 0.018, 0.23), new MeshStandardMaterial({ roughness: 0.9 }), n), M = new Matrix4(), c = new Color();
    for (let i = 0; i < n; i++) { const r = railAt((i / n) * RAIL_LENGTH); M.makeRotationY(Math.atan2(r.dir[1], r.dir[0])).setPosition(r.x, -0.010, -r.y); sleepers.setMatrixAt(i, M); sleepers.setColorAt(i, c.setRGB(0.17, 0.10, 0.06).multiplyScalar(0.75 + 0.6 * rnd2(i, 5))); }
    sleepers.receiveShadow = true; root.add(sleepers);
    const steel = new MeshStandardMaterial({ color: '#b9b4ab', roughness: 0.28, metalness: 0.9 });
    for (const s of [-1, 1]) put(new Mesh(along([[0.007, -0.006], [0.0055, 0.010], [-0.0055, 0.010], [-0.007, -0.006]].map(([d, u]) => [d! + s * GAUGE, u!]) as [number, number][], 320), steel));
    const boards = put(new Mesh(new BoxGeometry(1.38, 0.012, 0.13), new MeshStandardMaterial({ color: '#8a6137', roughness: 0.85 }))); boards.position.set(0, 0.002, -RAIL.y);

    // the train: each part on its own place along the rails, turned the way they lead there
    const part = (at: number, ...names: string[]) => { const g = new Group(); g.scale.setScalar(SIZE); g.userData.at = at; put(new Mesh(oneMesh(models.train, ...names), mat), g); root.add(g); return g; };
    const engine = part(0.70, 'engine'), tender = part(0.03, 'tender'), coach = part(-0.63, 'coach'), cars = [engine, tender, coach];
    const big = oneMesh(models.train, 'wheelBig'), small = oneMesh(models.train, 'wheelSmall'), rodGeo = oneMesh(models.train, 'rod');
    const spin: { m: Mesh; r: number; a: number }[] = [], rods: { m: Mesh; a: number }[] = [];
    const wheel = (to: Group, geo: BufferGeometry, r: number, x: number, z: number, a: number) => { const m = put(new Mesh(geo, mat), to); m.position.set(x, r, z); if (z < 0) m.scale.z = -1; spin.push({ m, r, a }); };
    for (const s of [-1, 1]) {
        const a = s > 0 ? 0 : Math.PI / 2;
        for (const x of [-1.65, 0.1, 1.85]) wheel(engine, big, 0.78, x, s * 0.72, a);
        for (const x of [3.0]) wheel(engine, small, 0.42, x, s * 0.72, 0);
        for (const x of [-1.2, 1.2]) wheel(tender, small, 0.42, x, s * 0.72, 0);
        for (const x of [-2.6, 2.6]) wheel(coach, small, 0.42, x, s * 0.72, 0);
        const rod = put(new Mesh(rodGeo, mat), engine); rod.position.set(0.1, 0.78, s * 1.0); rods.push({ m: rod, a });
    }

    // the crossing: bars either side of the rails, lamps that blink in turn, a red cross
    const things = models.things, arms: Group[] = [], lamps: MeshStandardMaterial[] = [];
    for (const [y, s] of [[4.3, 1], [5.7, -1]] as const) {
        const stand = put(new Mesh(oneMesh(things, 'boomStand'), mat)); stand.position.set(-0.86 * s, -0.05, -y); stand.scale.setScalar(0.62);
        const arm = new Group(); put(new Mesh(oneMesh(things, 'boomArm'), mat), arm); arm.position.set(-0.86 * s, 0.075, -y); arm.rotation.y = s > 0 ? 0 : Math.PI; root.add(arm); arms.push(arm);
        const post = new Group(); post.position.set(0.98 * s, -0.04, -y); post.rotation.y = s > 0 ? 0 : Math.PI; put(new Mesh(oneMesh(things, 'crossing'), mat), post);
        for (const k of ['lampA', 'lampB']) { const lm = new MeshStandardMaterial({ color: '#4a0a08', emissive: '#ff1a08', emissiveIntensity: 0, roughness: 0.3 }); lamps.push(lm); post.add(new Mesh(oneMesh(things, k), lm)); }
        root.add(post);
    }
    const station = put(new Mesh(oneMesh(things, 'station'), mat)); station.position.set(0.4, -0.02, -(RAIL.back + 1.05)); station.scale.setScalar(1.05);

    const steam = makePuffs(130, 3.4, 0.035, 0.42, 0.62, 0.62), top = new Vector3(), V = TRAIN_V; let beat = 0;
    return {
        root, steam: steam.mesh,
        /** Where the train's middle is, in the world. */
        middle: (out: Vector3) => tender.getWorldPosition(out),
        update(t: number, dt: number) {
            const s = trainAt(t);
            for (const g of cars) { const r = railAt(s + g.userData.at), a = g.userData.at as number; g.position.set(r.x, 0.010, -r.y); g.rotation.y = Math.atan2(r.dir[1], r.dir[0]); g.rotation.z = 0.004 * Math.sin(s * 9 + a * 4); }
            const turn = -((s / SIZE) % 1000);
            for (const w of spin) w.m.rotation.z = turn / w.r + w.a;
            for (const r of rods) { const a = turn / 0.78 + r.a; r.m.position.x = 0.1 + Math.cos(a) * 0.36; r.m.position.y = 0.78 + Math.sin(a) * 0.36; }
            const q = ((t % RAIL.period) + RAIL.period) % RAIL.period, down = 5.2, closing = Math.max(0, 1 - (RAIL.period - q) / 1.1), opening = q < down ? 1 : Math.max(0, 1 - (q - down) / 1.1), shut = Math.max(closing, opening), k = shut * shut * (3 - 2 * shut);
            for (const a of arms) a.rotation.z = (1 - k) * 1.36;
            const warn = q > RAIL.period - 2.4 || q < down; lamps.forEach((l, i) => { l.emissiveIntensity = warn && Math.floor(t * 2.6) % 2 === i % 2 ? 5 : 0; });
            // a puff for each beat of the engine, and a wisp between them
            beat += dt * 7.5; while (beat > 1) {
                beat -= 1; engine.localToWorld(top.set(3.35, 4.45, 0)); const r = railAt(s + 0.7), e = rnd2(Math.floor(shared.uTime.value * 60), 9);
                steam.puff(top, r.dir[0] * V * 0.45 + (e - 0.5) * 0.08, 0.35 + 0.25 * e, -r.dir[1] * V * 0.45, e);
            }
        },
    };
}
