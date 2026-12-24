// Only the stretch of a tile's houses, gardens and streets that is in view is drawn (inView.ts), and never too little.
import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Color, Frustum, Group, Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, Vector3, type Camera } from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshBuilder, refineBuildings, type GenTile, type V3 } from '@elmhood/town-kit';
import { decodeMid } from './mid/format.ts';
import { midGround, midSolids } from './mid/mesh.ts';
import { unpack } from './packed.ts';
import { workTile } from './tileWork.ts';
import { drawBandsInView, drawInView, inParts } from './inView.ts';
import { fitDetail } from './lod.ts';
import type { Parts } from '../../../../packages/town-kit/src/in-parts.ts';

/** Small triangles all over a 250 m tile, and a few long ones across it, off the world's middle. */
function town(n = 6000) {
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pos: number[] = [];
    for (let i = 0; i < n; i++) { const x = r() * 250 - 125, z = r() * 250 - 125, y = r() * 9, w = i % 500 ? 1.5 : 90; for (let k = 0; k < 3; k++) pos.push(x + (r() - 0.5) * w, y + r(), z + (r() - 0.5) * w); }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3));
    g.setIndex(Array.from({ length: n * 3 }, (_, i) => i));
    return g;
}
const key = (a: ArrayLike<number>, o: number) => `${a[o]} ${a[o + 1]} ${a[o + 2]}`;
const keys = (a: ArrayLike<number>, from = 0, to = a.length) => Array.from({ length: (to - from) / 3 }, (_, i) => key(a, from + i * 3));

describe('a mesh in parts', () => {
    const plain = town(), g = inParts(town()), { from } = g.userData.parts as Parts;
    it('has every triangle once, wound as before, those of a part in the order they came', () => {
        const now = keys(g.index!.array), was = keys(plain.index!.array);
        expect(now.toSorted()).toEqual(was.toSorted());
        expect(from.at(-1)).toBe(g.index!.count);
        const at = new Map(was.map((k, i) => [k, i]));
        for (let k = 0; k + 1 < from.length; k++) { const inIt = keys(g.index!.array, from[k], from[k + 1]).map((q) => at.get(q)!); expect(inIt).toEqual(inIt.toSorted((a, b) => a - b)); }
    });
    it('selects one complete terrain band at a time, including on the way back', () => {
        const bands = town(100), split = 210, mesh = new Mesh(inParts(bands, 300, [split]));
        let coarse = false;
        drawInView(mesh, () => coarse);
        const camera = new OrthographicCamera(-150, 150, 150, -150, .1, 500);
        camera.position.set(0, 100, 0);
        camera.rotation.x = -Math.PI / 2;
        camera.updateMatrixWorld();
        for (const far of [false, true, false]) {
            coarse = far;
            (mesh.onBeforeRender as unknown as (r: null, s: null, c: Camera) => void)(null, null, camera);
            expect(bands.drawRange).toEqual({ start: far ? split : 0, count: far ? 300 - split : split });
        }
    });
    it('goes from each part to one right beside it', () => {
        const cells = new BufferGeometry(), pos: number[] = [];
        for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) pos.push(x, 0, z, x + 1, 0, z, x, 0, z + 1);
        cells.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)).setIndex(Array.from({ length: 192 }, (_, i) => i));
        const at = Array.from(inParts(cells).index!.array).filter((_, i) => i % 3 === 0).map((v) => [pos[v * 3]!, pos[v * 3 + 2]!] as const);
        for (let k = 0; k < 63; k++) expect(Math.abs(at[k + 1]![0] - at[k]![0]) + Math.abs(at[k + 1]![1] - at[k]![1])).toBe(1);
    });
    it('draws all that is in view, in the picture and in the shadow map, and far from everything', () => {
        const mesh = new Mesh(g);
        mesh.position.set(-1375, 0, 1125);
        mesh.updateMatrixWorld(true);
        drawInView(mesh);
        const eye = new PerspectiveCamera(65, 0.5, 0.1, 1200), sun = new OrthographicCamera(-70, 70, 70, -70, 10, 500), range = g.drawRange, p = g.getAttribute('position'), q = new Vector3();
        const check = (camera: Camera) => {
            const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
            let missing = 0;
            const drawn = new Set(keys(g.index!.array, range.start, range.start + range.count)), v = (i: number) => new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
            for (let i = 0; i < g.index!.count; i += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => v(g.index!.array[i + k]!)) as [Vector3, Vector3, Vector3];
                if (drawn.has(key(g.index!.array, i))) continue;
                // not drawn: no point of it is in view
                for (let u = 0; u <= 8; u++) for (let w = 0; u + w <= 8; w++) if (f.containsPoint(q.set(0, 0, 0).addScaledVector(a, u / 8).addScaledVector(b, w / 8).addScaledVector(c, 1 - (u + w) / 8))) missing++;
            }
            expect(missing).toBe(0);
            return range.count / g.index!.count;
        };
        const shares: number[] = [];
        const look = (x: number, y: number, z: number, turn: number, down: number) => {
            eye.position.set(x - 1375, y, z + 1125);
            eye.rotation.set(-down, turn, 0, 'YXZ');
            eye.updateMatrixWorld(true);
            (mesh.onBeforeRender as unknown as (r: null, s: null, c: Camera) => void)(null, null, eye);
            return check(eye);
        };
        for (const aspect of [0.46, 1.44, 2.2]) {
            eye.aspect = aspect; eye.updateProjectionMatrix();
            for (const [x, z] of [[0, 0], [100, -90], [-120, 60], [0, 180]] as const) for (let turn = 0; turn < 6.28; turn += 0.785) shares.push(look(x, 3, z, turn, 0));
            // from a ride's camera, a balloon, over the map: down, a little down, straight down
            for (const [y, down] of [[14, 0.3], [60, 0.6], [150, 1.2], [300, 1.5707]] as const) for (let turn = 0.2; turn < 6.28; turn += 1.57) look(40, y, -30, turn, down);
        }
        // the sun high, low, and lower still: what stands behind one throws its shadow into the map
        for (const [x, z] of [[0, 0], [100, -90], [-120, 60], [0, 180]] as const) for (const up of [200, 60, 15]) for (let turn = 0; turn < 6.28; turn += 1.05) {
            sun.position.set(x - 1375 + Math.sin(turn) * 180, up, z + 1125 + Math.cos(turn) * 180);
            sun.lookAt(x - 1375, 0, z + 1125);
            sun.updateMatrixWorld(true);
            (mesh.onBeforeShadow as unknown as (r: null, o: null, c: null, s: Camera) => void)(null, null, null, sun);
            check(sun);
        }
        expect(shares.reduce((a, b) => a + b) / shares.length).toBeLessThan(0.6);
        // the one looking away from it, out of a corner
        expect(Math.min(...shares)).toBeLessThan(0.1);
    });
    it('has none of it drawn when only its bounding ball is in view', () => {
        const mesh = new Mesh(inParts(town())), eye = new PerspectiveCamera(30, 1, 0.1, 100);
        drawInView(mesh);
        eye.position.set(150, 3, 150); eye.lookAt(300, 3, 300); eye.updateMatrixWorld(true);
        (mesh.onBeforeRender as unknown as (r: null, s: null, c: Camera) => void)(null, null, eye);
        expect(mesh.geometry.drawRange.count).toBe(0);
    });
});

describe('the town as it is', () => {
    const json = (id: string, name: string) => JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/${name}.gen.json`), 'utf8'));
    const eye = new PerspectiveCamera(65, 0.46, 0.1, 2200), sun = new OrthographicCamera(-70, 70, 70, -70, 10, 500), m = new Matrix4(), f = new Frustum(), q = new Vector3(), v = [new Vector3(), new Vector3(), new Vector3()] as const;
    type Hook = (r: null, s: null, c: Camera, ...rest: unknown[]) => void;
    /** How many points of what isn't drawn are in view, and what share of the mesh is drawn. */
    const left = (mesh: Mesh, camera: Camera, shadow = false) => {
        const g = mesh.geometry, ix = g.index!.array, p = g.getAttribute('position').array;
        if (shadow) (mesh.onBeforeShadow as unknown as (r: null, o: null, c: null, s: Camera) => void)(null, null, null, camera); else (mesh.onBeforeRender as unknown as Hook)(null, null, camera);
        const from = g.drawRange.start, to = from + g.drawRange.count;
        f.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld));
        let missing = 0;
        for (let i = 0; i < ix.length; i += 3) {
            if (i >= from && i < to) continue;
            for (let k = 0; k < 3; k++) v[k]!.fromArray(p as unknown as number[], ix[i + k]! * 3);
            for (let a = 0; a <= 3; a++) for (let b = 0; a + b <= 3; b++) if (f.containsPoint(q.set(0, 0, 0).addScaledVector(v[0], a / 3).addScaledVector(v[1], b / 3).addScaledVector(v[2], 1 - (a + b) / 3))) missing++;
        }
        return [missing, (to - from) / ix.length] as const;
    };
    it('has nothing in view left out, of the station\'s tile or of the country round it', () => {
        const t = json('+0_+0', 'tile') as GenTile, w = workTile({ tile: { ...t, buildings: refineBuildings(t.buildings) }, streets: json('+0_+0', 'streets'), hand: [], shops: [], gardens: true });
        const far = decodeMid(new Uint8Array(readFileSync(resolve(process.cwd(), '../../town/far/f-1_-1.bin')))), meshes: [string, Mesh][] = [];
        for (const k of ['surface', 'structures', 'marks', 'buildings'] as const) meshes.push([k, new Mesh(unpack(w[k]!))]);
        for (const make of [midGround, midSolids]) {
            const b = make(far, { stride: 4, sink: 1.5, skirts: false }), g = new BufferGeometry();
            g.setAttribute('position', new BufferAttribute(b.pos, 3)).setIndex(new BufferAttribute(b.index, 1));
            g.userData.parts = b.parts;
            const mesh = new Mesh(g);
            mesh.position.set(far.bx * far.size, 0, -(far.by + 1) * far.size);
            meshes.push([`far ${make.name}`, mesh]);
        }
        for (const [name, mesh] of meshes) {
            mesh.updateMatrixWorld(true);
            drawInView(mesh);
            let sum = 0, n = 0;
            for (const [x, y, z, down] of [[66, 145, -54, 0], [128, 145, -48, 0.1], [200, 230, -200, 0.8], [-900, 150, 900, 0]] as const) for (let turn = 0.3; turn < 6.28; turn += 1.57) {
                eye.position.set(x, y, z); eye.rotation.set(-down, turn, 0, 'YXZ'); eye.updateMatrixWorld(true);
                const [missing, share] = left(mesh, eye);
                expect(missing, name).toBe(0);
                sum += share; n++;
            }
            expect(sum / n, name).toBeLessThan(0.6);
            sun.position.set(180, 200, 60); sun.lookAt(66, 140, -54); sun.updateMatrixWorld(true);
            expect(left(mesh, sun, true)[0], name).toBe(0);
        }
    }, 60_000);
    it('has the ground that is cut away in places drawn whole there, beside the stretch in view of the rest', () => {
        const g = town(3000), before = Array.from(g.index!.array), mesh = new Mesh(inParts(g, 6000));
        drawInView(mesh);
        expect(Array.from(g.index!.array).slice(6000)).toEqual(before.slice(6000));
        expect(keys(g.index!.array, 0, 6000).toSorted()).toEqual(keys(before, 0, 6000).toSorted());
        eye.position.set(150, 3, 150); eye.lookAt(300, 3, 300); eye.updateMatrixWorld(true);
        (mesh.onBeforeRender as unknown as Hook)(null, null, eye, g, null, { start: 0, count: 6000 });
        expect(g.drawRange.count).toBe(0);
        (mesh.onBeforeRender as unknown as Hook)(null, null, eye, g, null, { start: 6000, count: 3000 });
        expect(g.drawRange).toEqual({ start: 0, count: Infinity });
    });
});

describe('a hand-made mesh, its triangles in bands by width', () => {
    const grey = new Color('#808080');
    /** Boards of every width, standing all over a yard 60 m wide, each in its own place; `n` of them. */
    const yard = (n: number) => {
        let s = 11;
        const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = new MeshBuilder();
        for (let i = 0; i < n; i++) { const x = r() * 60 - 30, z = r() * 60 - 30, y = r() * 8, w = [2, 0.3, 0.2, 0.12, 0.08, 0.04, 0.01][i % 7]!, at = (a: number, b: number): V3 => [x + a, y + b, z + a / 3]; m.quad(at(0, 0), at(2.5, 0), at(2.5, w), at(0, w), grey, [0, 0, 1]); }
        return m.geometry();
    };
    type Hook = (r: null, s: null, c: Camera, ...rest: unknown[]) => void;
    const eye = new PerspectiveCamera(65, 0.7, 0.1, 1200), sun = new OrthographicCamera(-12, 12, 12, -12, 10, 500), f = new Frustum(), q = new Vector3();
    const setUp = (n = 3500) => { const mesh = new Mesh(yard(n)), root = new Group().add(mesh); mesh.position.set(200, 140, -80); root.updateMatrixWorld(true); return { mesh, root, g: mesh.geometry }; };
    /** How many of the first `most` indices' triangles that aren't drawn have a corner or their middle in `camera`'s view. */
    const missing = (mesh: Mesh, camera: Camera, most: number) => {
        const g = mesh.geometry, ix = g.index!, p = g.getAttribute('position'), { start, count } = g.drawRange, mid = new Vector3();
        f.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        let k = 0;
        for (let i = 0; i < most; i += 3) {
            if (i >= start && i < start + count) continue;
            mid.set(0, 0, 0);
            for (let j = 0; j < 3; j++) { q.fromBufferAttribute(p, ix.getX(i + j)); mid.addScaledVector(q, 1 / 3); if (f.containsPoint(q.applyMatrix4(mesh.matrixWorld))) k++; }
            if (f.containsPoint(mid.applyMatrix4(mesh.matrixWorld))) k++;
        }
        return k;
    };
    it('has every triangle in its band still, and the bands where they were', () => {
        const g = yard(3500), { from } = g.userData.parts as Parts, wide = g.userData.wide as number[], p = g.getAttribute('position'), ix = g.index!;
        expect(Array.from(from).filter((_, i) => i % 64 === 0)).toEqual([0, ...wide, ix.count]);
        const high = (i: number) => Math.max(...[0, 1, 2].map((k) => p.getY(ix.getX(i + k)))) - Math.min(...[0, 1, 2].map((k) => p.getY(ix.getX(i + k))));
        for (let i = 3; i < ix.count; i += 3) expect(high(i)).toBeLessThan(high(i - 3) + 1e-4);
        expect(new Set(Array.from({ length: ix.count / 3 }, (_, i) => key(ix.array, i * 3))).size).toBe(7000);
        expect(yard(400).userData.parts).toBeUndefined();   // a small one is drawn whole
    });
    it('leaves nothing out that is in view, near or far, and draws less than all; the range is whole again after', () => {
        const { mesh, root, g } = setUp();
        const shares: number[] = [];
        for (const [x, z] of [[0, 0], [25, -20], [-34, 5], [0, 90], [300, 40]] as const) for (let turn = 0; turn < 6.28; turn += 0.785) {
            eye.position.set(200 + x, 142, z - 80); eye.rotation.set(-0.05, turn, 0, 'YXZ'); eye.updateMatrixWorld(true);
            fitDetail(root, eye, 800);
            const whole = { ...g.drawRange };
            expect(whole.start).toBe(0);
            (mesh.onBeforeRender as unknown as Hook)(null, null, eye);
            expect(missing(mesh, eye, whole.count)).toBe(0);
            expect(g.drawRange.start + g.drawRange.count).toBeLessThanOrEqual(whole.count);
            shares.push(g.drawRange.count / whole.count);
            (mesh.onAfterRender as unknown as Hook)(null, null, eye);
            expect(g.drawRange).toEqual(whole);
        }
        expect(shares.reduce((a, b) => a + b) / shares.length).toBeLessThan(0.75);
    });
    it('keeps the shadow of what is out of view: that goes by the shadow map, not by the picture', () => {
        const { mesh, root, g } = setUp(), throws = (g.userData.wide as number[])[3]!;
        const shadow = (camera: Camera) => (mesh.onBeforeShadow as unknown as (r: null, o: null, c: Camera, s: Camera) => void)(null, null, camera, sun);
        // looking away from all of it, the sun behind
        eye.position.set(200, 142, -30); eye.rotation.set(0, Math.PI, 0, 'YXZ'); eye.updateMatrixWorld(true);
        fitDetail(root, eye, 800);
        const whole = { ...g.drawRange };
        (mesh.onBeforeRender as unknown as Hook)(null, null, eye);
        expect(g.drawRange.count).toBe(0);
        (mesh.onAfterRender as unknown as Hook)(null, null, eye);
        for (const [x, z] of [[0, 0], [20, 18], [-25, -10]] as const) {
            sun.position.set(200 + x + 60, 240, z - 80 + 90); sun.lookAt(200 + x, 142, z - 80); sun.updateMatrixWorld(true);
            shadow(eye);
            expect(g.drawRange.count).toBeGreaterThan(0);
            expect(g.drawRange.start + g.drawRange.count).toBeLessThanOrEqual(throws);
            expect(missing(mesh, sun, throws)).toBe(0);
            (mesh.onAfterShadow as unknown as () => void)();
            expect(g.drawRange).toEqual(whole);
        }
    });
    it('is set up once, and calls what the mesh had to do before it is drawn', () => {
        const { mesh, root } = setUp();
        let own = 0;
        mesh.onBeforeRender = () => { own++; };
        for (let i = 0; i < 3; i++) fitDetail(root, eye, 800);
        (mesh.onBeforeRender as unknown as Hook)(null, null, eye);
        expect(own).toBe(1);
        const bare = new Mesh(yard(3500)), all = bare.geometry.index!.count;
        drawBandsInView(bare, all);
        eye.position.set(0, 60, 0); eye.rotation.set(-Math.PI / 2, 0, 0); eye.updateMatrixWorld(true);
        (bare.onBeforeRender as unknown as Hook)(null, null, eye);
        expect(bare.geometry.drawRange.count).toBeGreaterThan(all / 2);
    });
});
