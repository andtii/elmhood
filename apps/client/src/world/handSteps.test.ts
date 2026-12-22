import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { MeshBuilder, frameBox, LocalFrame, type GenBuilding, type GenTile, type HandDoor } from '@elmhood/town-kit';
import { siteOf } from './site.ts';
import { stepsUp } from './handSteps.ts';
import { Heights, type Mesh } from './triangles.ts';

const house = { id: 'w1', kind: 'yes', footprint: [[0, 0], [12, 0], [12, 8], [0, 8]], base: 11, height: 4 } as unknown as GenBuilding;
/** A door in the middle of its north wall, its sill 1 m over the ground (10). */
const door: HandDoor = { x: 6, y: 11, z: 0, nx: 0, nz: -1, w: 1, h: 2.1, double: false, glazed: 0, colour: 0, way: false };
const tile = (o: Partial<GenTile> = {}) => ({ id: '+0_+0', bounds: { minX: 0, maxX: 250, minZ: -250, maxZ: 0 }, buildings: [house], roads: [], rails: [], areas: [], props: [], trees: [], terrain: [], ...o }) as unknown as GenTile;
const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Mesh => { const m = new MeshBuilder(); frameBox(m, new LocalFrame(0, 0, 0, 0), x0, x1, z0, z1, y0, y1, new Color()); const { vertices, indices } = m.trimesh(); return { position: vertices, index: indices }; };
/** What is drawn for the door: its height at a point, or null when nothing is. */
function steps(d: HandDoor, made: Mesh[] = [], t = tile(), bins: [number, number][] = []) {
    const m = new MeshBuilder(), did = stepsUp(m, d, [house], made, () => 10, siteOf(t), bins);
    expect(m.triangles > 0).toBe(did);
    if (!did) return null;
    const { vertices, indices } = m.trimesh(), h = new Heights().add({ position: vertices, index: indices });
    return (x: number, z: number) => h.top(x, z);
}

describe('the steps up to a hand-made door', () => {
    it('go from the ground to its sill, each low enough to step up', () => {
        const top = steps(door)!;
        expect(top(6, -0.5)).toBeCloseTo(11);
        let y = 10;
        for (let z = -4; z < -0.3; z += 0.05) { const h = Math.max(10, top(6, z)); expect(h - y).toBeLessThan(0.26); expect(h).toBeGreaterThan(y - 1e-6); y = h; }
    });
    it('are not drawn where the house has its own, for a door on the ground, or for a balcony\'s', () => {
        expect(steps(door, [box(5, 7, -1, 0, 9.8, 11)])).toBeNull();
        expect(steps({ ...door, y: 10.2 })).toBeNull();
        expect(steps({ ...door, y: 13 })).toBeNull();
        expect(steps({ ...door, z: -20 })).toBeNull(); // (in no hand-made house)
    });
    it('go along the wall where a street, a car park, the bins or a post is before the door', () => {
        const road = tile({ roads: [{ pts: [[-20, -3.5], [40, -3.5]], width: 4, kind: 'residential' }] as unknown as GenTile['roads'] });
        const lot = tile({ areas: [{ kind: 'parking', ring: [[-20, -9], [40, -9], [40, -1.3], [-20, -1.3]] }] as unknown as GenTile['areas'] });
        for (const top of [steps(door, [], road)!, steps(door, [], lot)!, steps(door, [box(5.8, 6.2, -1.8, -1.4, 10, 13)])!, steps(door, [], tile(), [[6, -1.9]])!]) {
            expect(top(6, -0.5)).toBeCloseTo(11);
            expect(top(6, -1.7)).toBe(-Infinity);
            expect(Math.max(top(4.6, -0.4), top(7.4, -0.4))).toBeGreaterThan(10);
        }
    });
    it('are as wide as the door between the sides of a porch', () => {
        const top = steps(door, [box(5.2, 5.4, -3, 0, 10, 13), box(6.6, 6.8, -3, 0, 10, 13)])!;
        expect(top(6, -0.5)).toBeCloseTo(11);
        expect(top(6, -1.3)).toBeGreaterThan(10);
        expect(top(5.45, -0.5)).toBe(-Infinity);
    });
    it('nothing is drawn where nothing fits', () => {
        const wall = tile({ buildings: [house, { ...house, id: 'w2', footprint: [[0, -4], [12, -4], [12, -0.4], [0, -0.4]] } as GenBuilding] });
        expect(steps(door, [], wall)).toBeNull();
    });
});
