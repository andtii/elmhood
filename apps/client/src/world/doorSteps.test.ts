// A generated building's front door can be walked up to: it goes on a wall where the ground is near the floor, and has
// steps where it still stands over the ground, whatever its roof and whatever it is (town-kit's facade.ts, house-details.ts, block-details.ts).
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { MeshBuilder, addBuilding, buildingFacade, doorEdge, frontDoor, sideSteps, stepsFoot, type BuildingOptions, type GenBuilding, type XZ } from '@elmhood/town-kit';

const block = (o: Partial<GenBuilding> = {}): GenBuilding => ({
    id: 'w1', kind: 'house', footprint: [[0, 0], [14, 0], [14, 10], [0, 10]], base: 10, ground: 7, height: 3.6, levels: 1,
    roof: { shape: 'gabled', height: 2.5 }, heightSource: 'osm', rect: 1, obb: { cx: 7, cz: 5, angle: 0, len: 14, wid: 10 }, area: 140, ...o,
});
/** The street lies south of it (z > 10). */
const street: XZ = [7, 30];
/** The highest thing one can stand on in front of the door, no higher than its foot; the ground where there is nothing. */
function before(b: GenBuilding, groundAt: (x: number, z: number) => number, bare?: (x: number, z: number) => boolean, taken?: (x: number, z: number, built?: boolean) => boolean) {
    const opts: BuildingOptions = { street, groundAt, taken }, solid = new MeshBuilder();
    addBuilding(new MeshBuilder(), b, { ...opts, details: { solid, site: { groundAt, taken }, bare } });
    const d = frontDoor(b, buildingFacade(b, opts)!)!, x = d.x + d.nx * 0.5, z = d.z + d.nz * 0.5, { vertices: v, indices: t } = solid.trimesh();
    let top = groundAt(x, z);
    const [p, q, r, at] = [0, 0, 0, 0].map(() => new Vector3()) as [Vector3, Vector3, Vector3, Vector3];
    for (let i = 0; i < t.length; i += 3) {
        [p, q, r].forEach((c, k) => c.fromArray(v, t[i + k]! * 3));
        const area = (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
        if (Math.abs(area) < 1e-6) continue;
        const u = ((q.x - x) * (r.z - z) - (q.z - z) * (r.x - x)) / area, w = ((r.x - x) * (p.z - z) - (r.z - z) * (p.x - x)) / area;
        at.copy(p).multiplyScalar(u).addScaledVector(q, w).addScaledVector(r, 1 - u - w);
        if (u >= 0 && w >= 0 && u + w <= 1 && at.y < b.base + 0.5) top = Math.max(top, at.y);
    }
    return { door: d, up: b.base - top };
}
const level = (y: number) => () => y;

describe('a front door', () => {
    it('faces the street, but not from high up when another wall stands at the ground', () => {
        const facing = (g: (x: number, z: number) => number) => { const d = before(block(), g).door; return [Math.round(d.nx) + 0, Math.round(d.nz) + 0]; };
        expect(facing(level(10))).toEqual([0, 1]);
        expect(facing((_, z) => (z > 10 ? 9 : 10))).toEqual([0, 1]);    // a metre: steps
        expect(facing((_, z) => (z > 10 ? 6.5 : 10))).not.toEqual([0, 1]);
        expect(facing(level(6.5))).toEqual([0, 1]);                       // no wall is better
    });
    it('of an angled house is not across its own yard', () => {
        // a U, open away from the street: the bottom of its yard faces the street, through the wing before it
        const u = block({ footprint: [[0, 0], [30, 0], [30, 8], [8, 8], [8, 22], [30, 22], [30, 30], [0, 30]], obb: { cx: 15, cz: 15, angle: 0, len: 30, wid: 30 }, area: 724 });
        const at = (taken?: (x: number, z: number) => boolean) => frontDoor(u, buildingFacade(u, { street: [15, 45], taken })!)!;
        expect(at().z).toBeCloseTo(30);
        // with something along all of the front it goes round the corner, not into the yard
        const d = at((_, z) => z > 30);
        expect([d.x, d.z].some((v) => v < 0.01 || v > 29.99)).toBe(true);
    });
    it('stands where its wall is free when something is before a part of it', () => {
        const b = block({ footprint: [[0, 0], [24, 0], [24, 10], [0, 10]], obb: { cx: 12, cz: 5, angle: 0, len: 24, wid: 10 }, area: 240 });
        for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) for (const hidden of [(x: number) => x < 12, (x: number) => x > 13]) {
            const c = { ...b, id }, d = frontDoor(c, buildingFacade(c, { street: [12, 30], taken: (x, z) => z > 10 && hidden(x) })!)!;
            expect(d.nz, id).toBeCloseTo(1);
            expect(hidden(d.x), id).toBe(false);
        }
    });
    it('goes towards the end of its wall when a garage stands before the middle of it', () => {
        const b = block({ footprint: [[0, 0], [18, 0], [18, 10], [0, 10]], obb: { cx: 9, cz: 5, angle: 0, len: 18, wid: 10 }, area: 180 }), garage = (x: number, z: number) => z > 10 && z < 16 && x > 5 && x < 18;
        for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) {
            const c = { ...b, id }, d = frontDoor(c, buildingFacade(c, { street: [9, 30], taken: garage })!)!;
            if (d.nz > 0.9) expect(garage(d.x, d.z + 0.8), id).toBe(false);
        }
    });
    it('that was seen to face the street stays there', () => {
        expect(Math.round(before(block({ front: 180 }), (_, z) => (z > 10 ? 6.5 : 10)).door.nz)).toBe(1);
    });
    it('has steps under it, on every roof and in every kind of building', () => {
        for (const shape of ['gabled', 'hipped', 'flat', 'pyramidal']) expect(before(block({ roof: { shape, height: shape === 'flat' ? 0 : 2.5 } }), level(8.8)).up, shape).toBeLessThan(0.05);
        const big = { footprint: [[0, 0], [40, 0], [40, 10], [0, 10]] as XZ[], obb: { cx: 20, cz: 5, angle: 0, len: 40, wid: 10 }, area: 400, roof: { shape: 'flat', height: 0 }, height: 6 };
        for (const kind of ['apartments', 'office', 'retail', 'school', 'church']) expect(before(block({ ...big, kind }), level(8.8)).up, kind).toBeLessThan(0.05);
        // a gate has a ramp: half a metre out it is a little lower
        expect(before(block({ ...big, kind: 'industrial' }), level(8.8)).up).toBeLessThan(0.15);
    });
    it('has them along the wall where the street is too near for them straight out', () => {
        const near = (_: number, z: number, built?: boolean) => !built && z > 11.05;
        for (const id of ['w1', 'w2', 'w3', 'w4']) expect(before(block({ id }), level(8.8), undefined, near).up, id).toBeLessThan(0.05);
        const flats = block({ kind: 'apartments', footprint: [[0, 0], [40, 0], [40, 10], [0, 10]], obb: { cx: 20, cz: 5, angle: 0, len: 40, wid: 10 }, area: 400, roof: { shape: 'flat', height: 0 }, height: 6 });
        expect(before(flats, level(8.8), undefined, near).up).toBeLessThan(0.05);
    });
    it('has them along the wall too where only the foot of the flight would stand in the street', () => {
        // (1.75 m to the street: room for the landing, not for the steps under it)
        const near = (_: number, z: number, built?: boolean) => !built && z > 11.75, b = (id: string) => block({ id });
        for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) {
            const site = { street: [6, 30] as [number, number], taken: near, groundAt: level(9) }, foot = stepsFoot(b(id), buildingFacade(b(id), site)!, site);
            expect(foot, id).not.toBeNull();
            expect(before(b(id), level(9), undefined, near).up, id).toBeLessThan(0.05);
        }
    });
    it('a gate too high up for a ramp has steps', () => {
        expect(before(block({ kind: 'industrial', footprint: [[0, 0], [40, 0], [40, 10], [0, 10]], obb: { cx: 20, cz: 5, angle: 0, len: 40, wid: 10 }, area: 400, roof: { shape: 'flat', height: 0 }, height: 6 }), level(8.3)).up).toBeLessThan(0.05);
    });
    it('stands where a neighbour\'s wall hides no part of it', () => {
        for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) {
            const b = block({ id, footprint: [[0, 0], [15, 0], [15, 10], [0, 10]], obb: { cx: 7.5, cz: 5, angle: 0, len: 15, wid: 10 }, area: 150 });
            const d = frontDoor(b, buildingFacade(b, { street: [7.5, 30], taken: (x, z) => z > 10 && x < 7.4 })!)!;
            expect(d.nz, id).toBeCloseTo(1);
            expect(d.x - 0.5, id).toBeGreaterThan(7.4);
        }
    });
    it('has none where a shop\'s own front is, and has them where that is by another door', () => {
        const shop = block({ kind: 'retail', roof: { shape: 'flat', height: 0 } });
        expect(before(shop, level(8.8), () => true).up).toBeCloseTo(1.2);
        expect(before(shop, level(8.8), () => false).up).toBeLessThan(0.05);
    });
});

it('a door goes on another wall than one with a building a metre and a half before it; a street so near is no hindrance', () => {
    // 12 by 8, the street to the south (z grows); a shed 1.2 m before the whole south wall
    const ring: [number, number][] = [[0, 0], [12, 0], [12, 8], [0, 8]], street: [number, number] = [6, 20], shed = (_: number, z: number) => z > 9.2 && z < 12;
    expect(doorEdge(ring, street, () => false)).toBe(2);
    expect(doorEdge(ring, street, (x, z) => shed(x, z))).not.toBe(2);
    expect(doorEdge(ring, street, (x, z, built) => !built && shed(x, z))).toBe(2);
});

describe('steps along the wall', () => {
    const strip = (_: number, o: number) => o < 1.05, down = (g: number) => () => -g;
    it('go to the side where the wall goes on, and from the ground to the sill', () => {
        const s = sideSteps(0.3, strip, down(0.9), [2, 8])!;
        expect(s.way).toBe(1);
        expect(s.blocks[0]!.slice(0, 2)).toEqual([-s.hw, s.hw]);
        const tops = s.blocks.map((b) => b[3]);
        tops.forEach((y, i) => { if (i) expect(tops[i - 1]! - y).toBeLessThan(0.21); });
        expect(tops.at(-1)! + 0.9).toBeLessThan(0.21);
        expect(sideSteps(0.3, strip, down(0.9), [8, 2])!.way).toBe(-1);
    });
    it('are narrower between two walls, and none where nothing fits or the ground is near', () => {
        expect(sideSteps(0.3, (a) => Math.abs(a) < 0.8, down(0.9), [5, 5])).toMatchObject({ way: 0, hw: 0.75 });
        expect(sideSteps(0.3, (_, o) => o < 0.5, down(0.9), [5, 5])).toBeNull();
        expect(sideSteps(0.3, () => true, down(0), [5, 5])).toBeNull();
    });
});
