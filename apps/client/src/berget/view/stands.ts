// What stands on the mountain, drawn from the models: spruces and rocks many at once, in three steps of
// detail by how far they are; the kickers laid on the slope; the hut, the lift, the piste's poles.
import { BufferAttribute, BufferGeometry, ConeGeometry, Euler, Group, InstancedBufferAttribute, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, type Camera, type MeshStandardMaterial, type Object3D } from 'three';
import { KICKER, KICKERS, type World } from '../features.ts';
import { RAMP } from '../rails.ts';
import { heightAt } from '../terrain.ts';
import { coarse } from './coarse.ts';
import { makeRailMeshes } from './rails.ts';
import { board } from './sign.ts';
import { asMade, melting, thing } from './things.ts';

const part = (g: Group, name: string) => { const o = g.getObjectByName(name)!; let m = o as Mesh; if (!m.isMesh) o.traverse((k) => { if ((k as Mesh).isMesh) m = k as Mesh; }); return m; };
const YA = new Vector3(0, 1, 0);

export type Stands = { root: Group; /** too far off to throw a shade that is drawn */ noShade: Object3D[]; sort(cam: Camera, eye: Vector3): void; tick(t: number): void; dispose(): void };

export function makeStands(w: World, models: { trees: Group; rocks: Group; things: Group }, detail: number, light = false): Stands {
    const root = new Group(), made: { dispose(): void }[] = [];
    const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), E = new Euler();

    // --- many at once
    type Many = { m: Float32Array; x: Float32Array; steps: Step[]; tall: number };
    type Set = { meshes: InstancedMesh[]; n: number; buf: InstancedBufferAttribute };
    /** those on their way out of this step into the next, and those of the next on their way in */
    type Step = Set & { to: number; over: number; go: Set | null; come: Set | null };
    const many: Many[] = [];
    const add = (list: { x: number; y: number; z: number }[], mat: (i: number) => Matrix4, steps: { meshes: [Mesh, ShaderMaterial][]; to: number; cap: number }[], tall: number, melt = false) => {
        const m = new Float32Array(list.length * 16), x = new Float32Array(list.length * 3);
        list.forEach((o, i) => { mat(i).toArray(m, i * 16); x[i * 3] = o.x; x[i * 3 + 1] = o.y; x[i * 3 + 2] = o.z; });
        const set = (meshes: [Mesh, ShaderMaterial][], most: number): Set => {
            const cap = Math.min(most, list.length), buf = new InstancedBufferAttribute(new Float32Array(cap * 16), 16);
            return { n: 0, buf, meshes: meshes.map(([g, t]) => { const k = new InstancedMesh(g.geometry, t, cap); k.instanceMatrix = buf; k.frustumCulled = false; k.count = 0; root.add(k); made.push(k); return k; }) };
        };
        many.push({ m, x, tall, steps: steps.map((s, i) => {
            const next = melt ? steps[i + 1] : undefined, over = Math.min(28, s.to * 0.3), soft = (l: [Mesh, ShaderMaterial][], out: boolean) => l.map(([g, t]): [Mesh, ShaderMaterial] => { const q = melting(t, s.to, over, out); made.push(q); return [g, q]; });
            return { ...set(s.meshes, s.cap), to: s.to, over, go: next ? set(soft(s.meshes, true), s.cap) : null, come: next ? set(soft(next.meshes, false), s.cap) : null };
        }) });
    };
    const needles = thing({ color: '#1d2f22', rough: 0.95, snow: 0.72, kind: 1, double: true }), needlesFar = thing({ color: '#22352a', rough: 0.95, snow: 0.58, kind: 1, double: true }), bark = thing({ color: '#3a2d24', rough: 0.95, snow: 0.1 });
    made.push(needles, needlesFar, bark);
    // the farthest one has no trunk: its lowest branches go down into the snow, or it would hang over a slope
    const rooted = (m: Mesh) => { const g = m.geometry.clone(), p = g.getAttribute('position') as BufferAttribute; g.computeBoundingBox(); const low = g.boundingBox!.min.y + 0.3; for (let i = 0; i < p.count; i++) if (p.getY(i) < low) p.setY(i, -0.7); g.computeBoundingSphere(); made.push(g); return new Mesh(g); };
    // where the machine is small, one a long way off is a cone: it is a few points high there, and there are thousands of them
    const cone = (m: Mesh) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!, g = new ConeGeometry((b.max.x - b.min.x) * 0.36, b.max.y + 0.7, 5, 1, true); g.translate(0, (b.max.y - 0.7) / 2, 0); made.push(g); return new Mesh(g); };
    (['A', 'B', 'C'] as const).forEach((k, kind) => {
        const list = w.trees.filter((t) => t.kind === kind), near = [46, 36, 24][kind]! * detail, mid = [190, 150, 90][kind]! * (0.4 + 0.6 * detail);
        add(list, (i) => { const t = list[i]!; return M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(YA, t.yaw), S.set(t.size, t.size * (0.92 + 0.16 * ((t.yaw * 7) % 1)), t.size)); }, [
            { to: near, cap: 90, meshes: [[part(models.trees, `spruce${k}0Needles`), needles], [part(models.trees, `spruce${k}0Trunk`), bark]] },
            { to: mid, cap: 900, meshes: [[part(models.trees, `spruce${k}1Needles`), needles], [part(models.trees, `spruce${k}1Trunk`), bark]] },
            { to: light ? 350 + 600 * detail : 1e9, cap: 9000, meshes: [[rooted(part(models.trees, `spruce${k}2Needles`)), needlesFar]] },
            ...(light ? [{ to: 1e9, cap: 9000, meshes: [[cone(part(models.trees, `spruce${k}2Needles`)), needlesFar]] as [Mesh, ShaderMaterial][] }] : []),
        ], [12, 8, 4][kind]!, true);
    });
    // (where the machine is small, a rock some way off has fewer folds)
    const rock = (m: Mesh): { meshes: [Mesh, ShaderMaterial][]; to: number; cap: number }[] => { if (!light) return [{ to: 700, cap: 900, meshes: [[m, stone]] }]; const a = new Mesh(coarse(m.geometry, 0.085)), b = new Mesh(coarse(m.geometry, 0.2)); made.push(a.geometry, b.geometry); return [{ to: 38, cap: 60, meshes: [[m, stone]] }, { to: 170, cap: 300, meshes: [[a, stone]] }, { to: 700, cap: 900, meshes: [[b, stone]] }]; };
    const stone = thing({ kind: 2, snow: 0.8 }); made.push(stone);
    (['rockA', 'rockB', 'crag'] as const).forEach((name, kind) => {
        const list = w.rocks.filter((r) => r.kind === kind);
        add(list, (i) => { const r = list[i]!; return M.compose(P.set(r.x, r.y, r.z), Q.setFromEuler(E.set(r.tilt * 0.6, r.yaw, 0, 'YXZ')), S.set(r.size, r.size, r.size)); }, rock(part(models.rocks, name)), 6);
    });

    // --- the kickers: every point of the model lifted onto the snow under it
    const packed = thing({ kind: 4, rough: 0.6 }), paint = asMade(part(models.things, 'lip').material as MeshStandardMaterial); made.push(packed, paint);
    const lay = (g: BufferGeometry, mat: ShaderMaterial, k: { x: number; z: number; yaw: number }, size: number, len: number) => {
        const p = g.getAttribute('position') as BufferAttribute, s = Math.sin(k.yaw), c = Math.cos(k.yaw);
        for (let i = 0; i < p.count; i++) {
            // the model runs along x with its lip near +4.5; here that is the way it throws
            const t = (p.getX(i) - len / 2) * size, u = p.getZ(i) * size, y = p.getY(i) * size, x = k.x + s * t + c * u, z = k.z + c * t - s * u;
            p.setXYZ(i, x, heightAt(w.field.h, x, z) + y, z);
        }
        // laid out like this it is a mirror image: turn the triangles back
        const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
        g.computeVertexNormals(); g.computeBoundingSphere(); const m = new Mesh(g, mat); root.add(m); made.push(g);
    };
    for (const k of KICKERS) { lay(mound({ ...KICKER, rise: (t) => KICKER.H * t ** KICKER.P }), packed, k, k.size, KICKER.len); lay(part(models.things, 'lip').geometry.clone(), paint, k, k.size, KICKER.len); }
    // the rails, each with its little ramp
    for (const q of w.rails) lay(mound(RAMP), packed, q, 1, RAMP.len);
    const rails = makeRailMeshes(w, (n) => part(models.things, n)); root.add(...rails.meshes); made.push(rails);

    // --- the hut and the lift
    const hut = new Group(); hut.position.set(w.hut.x, w.hut.y, w.hut.z); hut.rotation.y = w.hut.yaw;
    for (const n of ['hutWood', 'hutStone', 'hutRoof', 'hutSnow', 'hutGlass', 'hutFrame']) {
        const m = part(models.things, n), t = n === 'hutSnow' ? packed : asMade(m.material as MeshStandardMaterial, n === 'hutGlass' ? { glow: '#8a5a2c' } : { snow: n === 'hutWood' || n === 'hutStone' ? 0.55 : 0 });
        hut.add(new Mesh(m.geometry, t)); made.push(t);
    }
    root.add(hut);
    const steel = asMade(part(models.things, 'tower').material as MeshStandardMaterial, { snow: 0.5 }), chairs = asMade(part(models.things, 'chair').material as MeshStandardMaterial, { snow: 0.5 }), pole = asMade(part(models.things, 'marker').material as MeshStandardMaterial);
    made.push(steel, chairs, pole);
    const T = w.lift.towers, towers = new InstancedMesh(part(models.things, 'tower').geometry, steel, T.length);
    T.forEach((t, i) => towers.setMatrixAt(i, M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(YA, w.lift.yaw), S.set(1, 1, 1)))); towers.frustumCulled = false; root.add(towers); made.push(towers);
    const poles = [...w.markers, ...w.rails.flatMap((q) => [-1, 1].map((s) => { const x = q.x + Math.cos(q.yaw) * s * 1.75, z = q.z - Math.sin(q.yaw) * s * 1.75; return { x, y: heightAt(w.field.h, x, z), z }; }))]; // (two beside each rail's ramp: it is seen from afar)
    const mk = new InstancedMesh(part(models.things, 'marker').geometry, pole, poles.length); poles.forEach((t, i) => mk.setMatrixAt(i, M.makeTranslation(t.x, t.y, t.z))); mk.frustumCulled = false; root.add(mk); made.push(mk);
    // the ropes hang a little between the towers; the chairs go round on them
    const rx = Math.cos(w.lift.yaw) * 2.55, rz = -Math.sin(w.lift.yaw) * 2.55, rope: number[] = [], ropeAt = (d: number, side: number, o: Vector3) => {
        const q = Math.max(0, Math.min(T.length - 1.0001, d)), i = Math.floor(q), f = q - i, a = T[i]!, b = T[i + 1]!;
        return o.set(a.x + (b.x - a.x) * f + rx * side, a.y + (b.y - a.y) * f + 9.55 - 4 * f * (1 - f) * 2.6, a.z + (b.z - a.z) * f + rz * side);
    };
    for (const s of [-1, 1]) for (let i = 0; i < (T.length - 1) * 8; i++) for (const o of [0, 1]) { ropeAt((i + o) / 8, s, P); rope.push(P.x, P.y, P.z); }
    const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(new Float32Array(rope), 3));
    const rm = new LineBasicMaterial({ color: '#20242a' }), lines = new LineSegments(rg, rm); lines.frustumCulled = false; root.add(lines); made.push(rg, rm);
    const C = 64, seats = new InstancedMesh(part(models.things, 'chair').geometry, chairs, C); seats.frustumCulled = false; root.add(seats); made.push(seats);

    // --- a sign at the start of the piste
    const sign = new Group(), sx = 7, sz = 21; sign.position.set(sx, heightAt(w.field.h, sx, sz), sz); sign.rotation.y = Math.PI + 0.35;
    const sw = part(models.things, 'signWood'), swm = asMade(sw.material as MeshStandardMaterial, { snow: 0.6 }); sign.add(new Mesh(sw.geometry, swm));
    const plate = board(1.98, 0.79, '#17323b', '#f3ecd9', [{ text: 'PARADISFJÄLLET', size: 0.25, y: 0.27 }, { text: 'Toppen 900 m  ·  OakValley rakt fram', size: 0.14, weight: 500, y: 0.56 }, { text: 'Åk var du vill', size: 0.14, weight: 500, y: 0.76 }], made); plate.position.set(0, 1.72, 0.032); sign.add(plate); root.add(sign); made.push(swm);

    const view = new Matrix4(), e = view.elements;
    const noShade: Object3D[] = [...many.flatMap((k) => k.steps.slice(k.tall === 6 ? 1 : 2).flatMap((s) => s.meshes)), lines, seats];
    return {
        root, noShade,
        sort(cam, eye) {
            const put = (m: Float32Array, i: number, s: Set) => { const at = (i / 3) * 16, to = s.n++ * 16, a = s.buf.array as Float32Array; for (let c = 0; c < 16; c++) a[to + c] = m[at + c]!; };
            view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
            for (const k of many) {
                for (const s of k.steps) { s.n = 0; if (s.go) s.go.n = s.come!.n = 0; }
                for (let i = 0; i < k.x.length; i += 3) {
                    const x0 = k.x[i]!, y0 = k.x[i + 1]!, z0 = k.x[i + 2]!, dx = x0 - eye.x, dz = z0 - eye.z, d = Math.sqrt(dx * dx + dz * dz);
                    // what the camera can't see is left out (near ones stay: their shadows are seen)
                    const cw = e[3]! * x0 + e[7]! * y0 + e[11]! * z0 + e[15]!;
                    if (d > 40) {
                        if (cw < -k.tall) continue;
                        const cx = e[0]! * x0 + e[4]! * y0 + e[8]! * z0 + e[12]!;
                        if (Math.abs(cx) > cw * 1.25 + k.tall * 2) continue;
                    } else if (d > 25 && cw < -25) continue;
                    let q = 0; while (q < k.steps.length && d > k.steps[q]!.to) q++;
                    if (q >= k.steps.length) continue;
                    let s = k.steps[q]!; if (s.n >= s.buf.count) { s = k.steps[Math.min(q + 1, k.steps.length - 1)]!; if (s.n >= s.buf.count) continue; }
                    // (some metres more than it takes: one rides on before they are sorted again)
                    const melts = s.go && d > s.to - s.over - 4 && s.go.n < s.go.buf.count ? s : q && k.steps[q - 1]!.go && s === k.steps[q] && d < k.steps[q - 1]!.to + 4 && k.steps[q - 1]!.go!.n < k.steps[q - 1]!.go!.buf.count ? k.steps[q - 1]! : null;
                    if (melts) { put(k.m, i, melts.go!); put(k.m, i, melts.come!); } else put(k.m, i, s);
                }
                for (const t of k.steps) for (const s of t.go ? [t, t.go, t.come!] : [t]) { s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, s.n * 16); s.buf.needsUpdate = true; for (const m of s.meshes) { m.count = s.n; m.visible = s.n > 0; } }
            }
        },
        tick(t) {
            const L = T.length - 1;
            for (let i = 0; i < C; i++) {
                const d = ((((i / C) * 2 * L + t * 0.021) % (2 * L)) + 2 * L) % (2 * L), up = d < L;
                ropeAt(up ? d : 2 * L - d, up ? 1 : -1, P); seats.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(Math.sin(t * 0.9 + i) * 0.03, w.lift.yaw + (up ? 0 : Math.PI), Math.sin(t * 0.7 + i * 2) * 0.02)), S.set(1, 1, 1)));
            }
            seats.instanceMatrix.needsUpdate = true;
        },
        dispose() { for (const m of made) m.dispose(); },
    };

    /** The kicker's snow, with enough points along its curve to lie on the slope (the model has few). */
    function mound(o: { len: number; H: number; half: number; rise(t: number): number }): BufferGeometry {
        const n = 30, m = 8, pos: number[] = [], idx: number[] = [], H = o.len / 2;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
            const t = i / n, q = (j / m) * 2 - 1, side = Math.abs(q) > 0.76, y = o.rise(t);
            // the last points on each side go down into the snow
            pos.push(-H + t * o.len, side ? (Math.abs(q) > 0.99 ? -0.35 : y) : y, side ? Math.sign(q) * (Math.abs(q) > 0.99 ? o.half + 0.16 + 0.34 * y : o.half) : (q / 0.76) * o.half * 0.98);
        }
        const v = (i: number, j: number) => i * (m + 1) + j;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) idx.push(v(i, j), v(i, j + 1), v(i + 1, j), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1));
        // the back wall
        const b = pos.length / 3;
        for (let j = 0; j <= m; j++) { const k = v(n, j) * 3; pos.push(pos[k]!, pos[k + 1]!, pos[k + 2]!, pos[k]! + o.H, -0.4, pos[k + 2]! * 1.12); }
        for (let j = 0; j < m; j++) idx.push(b + j * 2, b + j * 2 + 2, b + j * 2 + 1, b + j * 2 + 1, b + j * 2 + 2, b + j * 2 + 3);
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return g;
    }
}
