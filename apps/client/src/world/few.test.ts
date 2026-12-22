// Of the many things in one instanced mesh only those in view are drawn, and only those that throw a shadow into the map throw one (few.ts).
import { describe, expect, it } from 'vitest';
import { BoxGeometry, Color, Frustum, InstancedMesh, Matrix4, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, Quaternion, Vector3, type Camera } from 'three';
import { lookFrom, shadowsFrom } from './asSeen.ts';
import { onlySeen } from './few.ts';
import { MAP_REACH } from './nearShadows.ts';

const N = 1200;
let s = 11;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = new Matrix4(), v = new Vector3();
/** Things of 2.4 x 3 x 1 m, turned and larger or smaller, all over nine tiles off the world's middle; each coloured by its number. */
function things() {
    const mesh = new InstancedMesh(new BoxGeometry(2.4, 3, 1).translate(0, 1.5, 0), new MeshBasicMaterial(), N);
    for (let i = 0; i < N; i++) {
        const k = 0.6 + r();
        mesh.setMatrixAt(i, m.compose(new Vector3(1000 + (r() - 0.5) * 750, 140 + r() * 10, -500 + (r() - 0.5) * 750), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r() * 6), new Vector3(k, k * (1 + r()), k)));
        mesh.setColorAt(i, new Color(i / N, 0, 0));
    }
    mesh.castShadow = true;
    return mesh;
}
const eye = new PerspectiveCamera(65, 0.46, 0.1, 2000), sun = new OrthographicCamera(-MAP_REACH, MAP_REACH, MAP_REACH, -MAP_REACH, 10, 500);
const number = (mesh: InstancedMesh, i: number) => Math.round(mesh.instanceColor!.array[i * 3]! * N);

describe('onlySeen', () => {
    const all = things(), places = all.instanceMatrix.array.slice(), mesh = all, corners = Array.from({ length: 24 }, (_, i) => new Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), i));
    const stop = onlySeen(mesh);
    /** The numbers of those that a camera sees a corner or the middle of. */
    const seenBy = (camera: Camera) => {
        const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), out: number[] = [];
        for (let i = 0; i < N; i++) { m.fromArray(places, i * 16); if (f.containsPoint(v.set(0, 1.5, 0).applyMatrix4(m)) || corners.some((c) => f.containsPoint(v.copy(c).applyMatrix4(m)))) out.push(i); }
        return out;
    };
    const look = (x: number, y: number, z: number, turn: number, down: number, up: number, on = true) => {
        eye.position.set(x, y, z); eye.rotation.set(-down, turn, 0, 'YXZ'); eye.updateMatrixWorld(true);
        // the map's middle is the player, a few metres ahead of the camera
        const at = new Vector3(x - Math.sin(turn) * 4, 142, z - Math.cos(turn) * 4), way = new Vector3(Math.cos(up) * 0.6, Math.sin(up), Math.cos(up) * 0.8);
        shadowsFrom(at, way, on);
        sun.position.copy(at).addScaledVector(way, 250); sun.lookAt(at); sun.updateMatrixWorld(true);
        lookFrom(eye);
        (mesh.onBeforeShadow as unknown as () => void)();
        const throwing = mesh.count;
        (mesh.onAfterShadow as unknown as () => void)();
        const drawn = Array.from({ length: mesh.count }, (_, i) => number(mesh, i));
        return { drawn, thrown: new Set(drawn.slice(0, throwing)) };
    };

    it('has each thing once, in its own place and colour, all that are in view, and all whose shadows fall in the map', () => {
        let drawnAll = 0, thrownAll = 0, looks = 0;
        for (const [x, y, z, down] of [[1000, 144, -500, 0], [1180, 143, -300, 0.2], [700, 250, -500, 0.8], [1300, 143, -900, -0.2]] as const) for (const up of [0.9, 0.3, 0.12]) for (let k = 0; k < 10; k++) {
            const { drawn, thrown } = look(x + k * 1.3, y, z, k < 7 ? k * 0.9 : k * 0.07, down, up), has = new Set(drawn);
            expect(has.size).toBe(drawn.length);
            drawn.forEach((n, i) => { for (const e of [0, 12, 14]) expect(mesh.instanceMatrix.array[i * 16 + e]).toBe(places[n * 16 + e]); });
            expect(seenBy(eye).filter((n) => !has.has(n))).toEqual([]);
            expect(seenBy(sun).filter((n) => !thrown.has(n))).toEqual([]);
            drawnAll += drawn.length; thrownAll += thrown.size; looks++;
        }
        expect(drawnAll / looks).toBeLessThan(0.45 * N);
        expect(thrownAll / looks).toBeLessThan(0.3 * N);
    });
    it('throws none when nothing throws a shadow, and does again when it does', () => {
        expect(look(1000, 144, -500, 0, 0, 0.9, false).thrown.size).toBe(0);
        expect(look(1000, 144, -500, 0, 0, 0.9).thrown.size).toBeGreaterThan(10);
    });
    it('is left as it is once it is stopped', () => {
        stop();
        const was = mesh.count;
        look(700, 250, -500, 2, 0.8, 0.9);
        expect(mesh.count).toBe(was);
    });
});
