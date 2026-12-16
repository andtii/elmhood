import { describe, expect, it } from 'vitest';
import { Group, InstancedMesh, LOD, Matrix4, Mesh, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { surfaceMaterial } from '../world/ground/materials.ts';
import { sleeperMeshes } from '../world/rail/trackMesh.ts';
import { PAIRS } from './pairs.ts';
import type { Stage } from './parts.ts';

/** A hundred metres of track, seen from its one end, a street and its ground, named as in a tile. */
function town() {
    const scene = new Scene(), camera = new PerspectiveCamera(), tiles = new Group(), tile = new Group();
    tile.name = 'tile +0_+0'; tiles.name = 'tile-+0_+0';
    const street = new Mesh(undefined, surfaceMaterial), house = new Mesh();
    street.name = 'ground-surfaces'; house.name = 'buildings';
    scene.add(tiles.add(tile.add(street, house, ...sleeperMeshes(Array.from({ length: 160 }, (_, i) => new Matrix4().makeTranslation(1, 0, i * 0.6 + 1)), []))));
    const drawn = () => {
        let tris = 0;
        scene.updateMatrixWorld();
        scene.traverse((o) => { if (o instanceof LOD) o.update(camera); });
        scene.traverseVisible((o) => { if (o instanceof InstancedMesh) tris += o.count * o.geometry.attributes.position!.count / 3; });
        return tris;
    };
    drawn();
    return { stage: { scene, camera, gl: {} as WebGLRenderer } as Stage, street, house, drawn };
}
const pair = (name: string) => PAIRS.find((p) => p.name.startsWith(name))!;

describe('ways on trial, against how it is drawn now', () => {
    it('lighter sleepers: a third of the triangles near by gone, and back again', () => {
        const t = town(), now = t.drawn(), things = t.stage.scene.children.length, back = pair('sliprarna').off(t.stage), light = t.drawn();
        expect(light).toBeGreaterThan(160 * 10);
        expect(light).toBeLessThan(now * 0.65);
        back();
        expect(t.drawn()).toBe(now);
        expect(t.stage.scene.children.length).toBe(things);
    });
    it('the puddles: the streets keep their material, so their place in the picture; its shader is put back', () => {
        const t = town(), was = surfaceMaterial.defines, version = surfaceMaterial.version, back = pair('pölarna').off(t.stage);
        expect(t.street.material).toBe(surfaceMaterial);
        expect(surfaceMaterial.defines).toEqual({ ...was, FEWER_PATCHES: '' });
        expect(surfaceMaterial.version).toBeGreaterThan(version);
        back();
        expect(surfaceMaterial.defines).toBe(was);
    });
    it('the ground last: only the ground, and back again', () => {
        const t = town(), back = pair('marken').off(t.stage);
        expect([t.street.renderOrder, t.house.renderOrder]).toEqual([1, 0]);
        back();
        expect(t.street.renderOrder).toBe(0);
    });
    it('beside a control that changes nothing, looked at as often as they are', () => {
        expect(PAIRS[0]!.name).toBe('kontroll, inget ändrat');
        expect(new Set(PAIRS.map((p) => p.times)).size).toBe(1);
    });
});
