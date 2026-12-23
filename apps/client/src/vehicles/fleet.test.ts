// Of the vehicles handed to a fleet those in view are drawn, and those whose shadow is seen; the parked ones and the moving ones both.
import { describe, expect, it } from 'vitest';
import { BoxGeometry, Color, Frustum, Matrix4, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, Quaternion, Scene, Vector3, type Camera, type InstancedMesh } from 'three';
import { lookFrom, shadowsFrom } from '../world/asSeen.ts';
import { MAP_REACH } from '../world/nearShadows.ts';
import { contacts } from '../world/contact.ts';
import { setCanvas } from '../world/shadersAhead.ts';
import { FAR, Fleet, IN_FULL } from './fleet.ts';

let s = 5;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = new Matrix4(), v = new Vector3(), one = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0);
const model = new BoxGeometry(1.8, 1.4, 4.4).translate(0, 0.7, 0);
model.userData = { near: [0, 36], far: [0, 36] };
type Car = { at: Matrix4; no: number };
const cars = (n: number, no: number): Car[] => Array.from({ length: n }, (_, i) => ({ at: new Matrix4().compose(new Vector3((r() - 0.5) * 500, 140 + r() * 4, (r() - 0.5) * 500), new Quaternion().setFromAxisAngle(UP, r() * 6), one), no: no + i }));
const eye = new PerspectiveCamera(65, 0.46, 0.1, 2000), sun = new OrthographicCamera(-MAP_REACH, MAP_REACH, MAP_REACH, -MAP_REACH, 10, 500);

describe('a fleet', () => {
    const fleet = new Fleet('cars', [model], new MeshBasicMaterial(), { near: 300, far: 300 }), paint = new Color(0.1, 0.2, 0.3);
    const [near, far] = [fleet.root.children[0], fleet.root.children[1]] as [InstancedMesh, InstancedMesh];
    const push = (c: Car, level: number) => fleet.push(0, level, c.at, paint, c.no, 0, 0, 0, 0, 0, 0, 0);
    /** The numbers of the cars drawn, each checked to stand where it should. */
    const drawn = (mesh: InstancedMesh, all: Car[]) => {
        const no = Array.from({ length: mesh.count }, (_, i) => mesh.geometry.getAttribute('iCar').getX(i));
        no.forEach((k, i) => { const c = all.find((q) => q.no === k)!; for (const e of [0, 12, 13, 14]) expect(mesh.instanceMatrix.array[i * 16 + e]).toBe(Math.fround(c.at.elements[e]!)); });
        expect(new Set(no).size).toBe(no.length);
        expect(mesh.visible).toBe(no.length > 0);
        return new Set(no);
    };
    const seenBy = (camera: Camera, all: Car[]) => {
        const f = new Frustum().setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), p = model.getAttribute('position');
        return all.filter((c) => { for (let i = 0; i < p.count; i++) if (f.containsPoint(v.fromBufferAttribute(p, i).applyMatrix4(c.at))) return true; return f.containsPoint(v.setFromMatrixPosition(c.at)); }).map((c) => c.no);
    };
    const look = (x: number, z: number, turn: number, up: number) => {
        const at = new Vector3(x, 141, z), way = new Vector3(Math.cos(up) * 0.6, Math.sin(up), Math.cos(up) * 0.8);
        eye.position.set(x, 143, z); eye.rotation.set(0, turn, 0); eye.updateMatrixWorld(true);
        shadowsFrom(at, way, true);
        sun.position.copy(at).addScaledVector(way, 250); sun.lookAt(at); sun.updateMatrixWorld(true);
        lookFrom(eye);
    };

    it('has every one in view or in the shadow map drawn as the camera turns and jumps, moving and parked, and few of the others', () => {
        const parked = cars(120, 0);
        let moving = cars(100, 1000), sum = 0, times = 0;
        fleet.park(() => { for (const c of parked) push(c, IN_FULL); });
        fleet.flush();
        for (let k = 0; k < 60; k++) {
            // a frame: the moving ones pushed as the last picture was seen, then the camera of this one
            for (const c of moving) push(c, IN_FULL);
            fleet.flush();
            look(k % 9 * 20 - 80, k % 7 * 20, k < 30 ? k * 0.9 : k * 0.04, k % 2 ? 0.8 : 0.15);
            const all = [...parked, ...moving], has = drawn(near, all);
            for (const no of [...seenBy(eye, all), ...seenBy(sun, all)]) expect(has.has(no), `${no} in frame ${k}`).toBe(true);
            sum += has.size / all.length; times++;
            if (k === 30) moving = cars(40, 2000);   // (fewer than before: nothing of the old ones is left)
            for (const c of moving) c.at.elements[12] += 0.4;
        }
        expect(sum / times).toBeLessThan(0.65);
    });
    it('has those far off that throw no shadow drawn only when they are in view, and none when none are pushed', () => {
        const all = cars(200, 0);
        far.castShadow = false;
        fleet.park(() => {});
        for (const c of all) push(c, FAR);
        fleet.flush();
        look(0, 0, 1, 0.8);
        const has = drawn(far, all);
        for (const no of seenBy(eye, all)) expect(has.has(no)).toBe(true);
        expect(has.size).toBeLessThan(0.4 * all.length);
        fleet.flush();
        expect(far.count).toBe(0);
        expect(near.count).toBe(0);
    });
    it('has no dark patch under a vehicle before the vehicles are drawn: made, and in the scene', async () => {
        let made!: () => void;
        setCanvas({ all: () => new Promise<void>((r) => { made = r; }) } as never);
        const f = new Fleet('cars', [model], new MeshBasicMaterial(), { near: 1, far: 1 }), scene = new Scene().add(contacts.mesh);
        setCanvas(null);
        lookFrom(eye);
        const at = new Matrix4().setPosition(eye.position.clone().add(new Vector3(0, 0, -5).applyQuaternion(eye.quaternion)));
        const patches = () => { f.under(at, { width: 1.8, len: 4.4 }, 5); contacts.flush(); return contacts.mesh.count; };
        scene.add(f.root);
        expect(patches()).toBe(0);
        made();
        await new Promise((r) => { setTimeout(r); });
        expect(patches()).toBe(1);
        f.root.removeFromParent();
        expect(patches()).toBe(0);
        contacts.mesh.removeFromParent(); f.dispose();
    });
});
