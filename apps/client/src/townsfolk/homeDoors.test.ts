// The homes' doors: where they are, that they open for whoever comes, and that a shut one costs nothing.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { Group, InstancedMesh, Matrix4, Vector3 } from 'three';
import { DOOR_GLSL, buildingFacade, doorPaint, homeDoors, houseLook, packDoors, unpackDoors, type HomeDoor } from '@elmhood/town-kit';
import { layPath, pathAt, treads } from '@elmhood/walk';
import { doorWays, mapped } from '../../../../tools/scripts/doorWays.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { siteOf } from '../world/site.ts';
import { byHand, standingIn } from '../world/standing.ts';
import { me } from '../state.ts';
import { doorOf, HomeDoors, inside, tileDoors } from './homeDoors.ts';

const tiles = ['-2_+2', '+0_-3', '+0_-4', '+1_+0'].map((id) => loadedTile(resolve(process.cwd(), '../..'), id)!);
const doors = tiles.flatMap((l) => { const site = siteOf(l.t, [...standingIn(l.streets!), ...byHand(l.t.id)]); return l.t.buildings.filter((b) => !l.hand.has(b.id)).flatMap((b) => { const o = site.door(b); return homeDoors(b, o, o); }); });
const one: HomeDoor = { x: 10, y: 100, z: 20, nx: 0, nz: 1, w: 1, h: 2.1, r: 0.1, g: 0.1, b: 0.1, glass: false, right: true, out: 0.02 };

describe("the homes' doors", () => {
    it('stand where people come out, as high as they walk there', () => {
        let n = 0;
        for (const l of tiles) {
            const site = siteOf(l.t, [...standingIn(l.streets!), ...byHand(l.t.id)]);
            for (const [id, ways] of doorWays(l).ways) for (const [a] of ways) {
                n++;
                if (doors.some((d) => Math.hypot(d.x - a![0], d.z - a![1]) < 0.75)) continue;
                // (one in a recess isn't in the wall: it stays shut)
                expect(l.t.buildings.some((b) => mapped(b.id) === id && buildingFacade(b, { ...site.door(b), style: houseLook(b).style })?.recessed), id).toBe(true);
            }
        }
        expect(n).toBeGreaterThan(80);
        for (const d of doors) { expect(d.w).toBeGreaterThan(0.6); expect(d.h).toBeGreaterThan(1.7); expect(Math.hypot(d.nx, d.nz)).toBeCloseTo(1, 3); }
        const back = unpackDoors(packDoors(doors));
        expect(back.length).toBe(doors.length);
        expect(back[3]!.glass).toBe(doors[3]!.glass);
        expect(back[3]!.x).toBeCloseTo(doors[3]!.x, 2);
    });
    it('open near the player only, and are nothing at all when shut', () => {
        tileDoors.set('t', [one]);
        me.position.set(12, 100, 25);
        expect(doorOf(10, 20.35)).toBe(one);
        expect(doorOf(12, 20.35)).toBeNull();
        const root = new Group(), set = new HomeDoors(root), [leaves, halls] = root.children as [InstancedMesh, InstancedMesh];
        expect(root.children.length).toBe(2);
        set.update(0.1, 0);
        expect(leaves.visible || halls.visible).toBe(false);
        for (let i = 0; i < 10; i++) { set.wants(one); set.update(0.1, 0); }
        expect(set.openOf(one)).toBe(1);
        expect([leaves.visible, halls.visible, halls.count, leaves.count]).toEqual([true, true, 1, 4]);
        // hinged at the side its handle isn't, swung out over the step: never back into the house
        const m = new Matrix4(), v = new Vector3();
        leaves.getMatrixAt(0, m); v.setFromMatrixPosition(m);
        expect(v.x).toBeLessThan(9.7);
        expect(v.z).toBeGreaterThan(20.3);
        // by day no light falls out of it
        const hall = halls.material as unknown as { color: { r: number } };
        expect(hall.color.r).toBeLessThan(0.05);
        for (let i = 0; i < 25; i++) set.update(0.1, 1);
        expect(leaves.visible || halls.visible).toBe(false);
        me.position.set(60, 100, 20);
        expect(doorOf(10, 20.35)).toBeNull();
        set.dispose();
        tileDoors.delete('t');
    });
    it("have the shut door's paint: the shader's line is written from the same numbers", () => {
        const got = [0.01, 0.03, 0.045, 0.057, 0.07].map((seed) => doorPaint(seed));
        expect(new Set(got).size).toBe(5);
        for (const c of got) expect(DOOR_GLSL).toContain(`vec3(${c.join(', ')})`);
    });
    it('let people come from behind the wall, and are left behind evenly', () => {
        expect(inside(0)).toBeGreaterThan(0.75);
        expect(inside(1.4)).toBe(0);
        for (let s = 0; s < 1.4; s += 0.1) expect(inside(s) - inside(s + 0.1)).toBeLessThan(0.1);
    });
});

describe('down the steps', () => {
    it('one stands on each tread, up as down', () => {
        expect(treads(0, 1.2, 0.8)).toBe(0);
        expect(treads(1, 1.2, 0.8)).toBeCloseTo(0.8);
        // in the middle of the second tread from the foot
        expect(treads(0.375, 1.2, 0.8)).toBeCloseTo(0.2);
        for (let u = 0; u < 1; u += 0.02) expect(treads(u + 0.02, 1.2, 0.8)).toBeGreaterThanOrEqual(treads(u, 1.2, 0.8));
        const net = { x: Float64Array.of(0, 1.2, 9), z: Float64Array.of(0, 0, 0), lift: Float32Array.of(0.83, 0.03, 0.03), y: new Float32Array(3).fill(NaN) }, none = { crossing: () => false };
        const down = layPath(net, none, [0, 1, 2], 0), up = layPath(net, none, [2, 1, 0], 0), o = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        for (let x = 0.05; x < 1.2; x += 0.1) {
            const a = pathAt(down, x, o).lift, b = pathAt(up, 9 - x, o).lift;
            expect(a).toBeCloseTo(b, 4);
            // never under the tread one is on
            expect(a).toBeGreaterThan(0.03 + 0.8 * (1 - (Math.floor(x / 0.3) + 1) / 4) - 1e-3);
        }
    });
});
