// The local player on a trampoline in a real Rapier world: up by the prompt or by jumping onto it, bouncing, and down again
// where they came from. In the game's order: the world steps, then the player moves.
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { MeshBuilder, trampoline, trampolines } from '@elmhood/town-kit';
import { Color } from 'three';
import { PlayerBody } from '../physics/playerBody.ts';
import { Jumper, roomBehind } from './jumper.ts';
import { allMats, layMats, matNear } from './mats.ts';
import { APART } from './room.ts';
import type { Other } from '../player/beside.ts';
import { isBounce } from './tricks.ts';

vi.mock('./sound.ts', () => ({ matSound() {}, upSound() {}, trickSound() {}, downSound() {} }));

const DT = 1 / 60, still = { press: false, held: false, trick: null };
beforeAll(async () => { await RAPIER.init(); });
afterEach(() => layMats('0 0', []));

/** A trampoline of the kit's at (0, 0), on flat ground at 0. */
function garden(others: () => Other[] = () => []) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), m = new MeshBuilder(), solid = new MeshBuilder();
    world.createCollider(RAPIER.ColliderDesc.cuboid(50, 1, 50).setTranslation(0, -1, 0));
    trampoline({ m, solid, y: () => 0, month: 6 }, 0, 0, new Color('#3a6ea8'));
    const t = solid.trimesh();
    world.createCollider(RAPIER.ColliderDesc.trimesh(t.vertices, t.indices));
    const b = new PlayerBody(RAPIER, world), j = new Jumper(others);
    /** As Player.tsx: on it the jumper moves the body, else they walk (`x`, m/s) and may jump. */
    const run = (s: number, x = 0, jump = false, each?: () => void) => {
        for (let t = 0; t < s; t += DT) {
            world.step();
            if (j.on) j.tick(b, still, DT);
            else { b.step(DT, { x, z: 0, jump }); jump = false; j.walked(b); }
            each?.();
        }
    };
    return { b, j, run };
}

describe('on a trampoline', () => {
    it("the kit's hands over its mat, to be drawn as it gives", () => {
        garden();
        expect(trampolines.take).not.toBeNull();
        expect([...allMats()]).toEqual([{ x: 0, y: 0.78, z: 0 }]);
        expect(matNear(2, 0, 0, 1.5)).toBeNull();
    });
    it('two bounce beside each other, also when they hop up in the same moment', () => {
        const on: Other[] = [{ x: 0.396, z: 0.057, first: true }], far = (b: PlayerBody) => Math.hypot(b.curr.x - on[0]!.x, b.curr.z - on[0]!.z);
        const { b, j, run } = garden(() => on);
        b.place(2.1, 0, 0.3); run(0.5); j.step(b); run(4);
        expect(far(b)).toBeGreaterThan(APART - 0.02);
        const late: Other[] = [], g = garden(() => late);
        g.b.place(2.1, 0, 0.3); g.run(0.5); g.j.step(g.b); g.run(0.6);
        expect(far(g.b)).toBeLessThan(0.1);
        late.push({ ...on[0]!, first: false }); g.run(3);
        expect(far(g.b)).toBeLessThan(0.1);
        late[0]!.first = true; g.run(4);
        expect(far(g.b)).toBeGreaterThan(APART - 0.02);
        expect(isBounce(g.j.anim)).toBe(true);
    });
    it('the prompt takes one up, one bounces by oneself, and gets down where one came from', () => {
        const { b, j, run } = garden();
        b.place(2.1, 0, 0.3);
        run(0.5);
        expect(j.near(b.curr)).not.toBeNull();
        expect(j.step(b)).toBe(true);
        let low = 9, high = -9, moved = 0;
        const last = b.curr.clone();
        run(4, 0, false, () => { low = Math.min(low, b.curr.y); high = Math.max(high, b.curr.y); moved = Math.max(moved, b.curr.distanceTo(last)); last.copy(b.curr); });
        expect(isBounce(j.anim)).toBe(true);
        expect(Math.hypot(b.curr.x, b.curr.z)).toBeLessThan(0.5);
        expect(low).toBeLessThan(0.7); expect(low).toBeGreaterThan(0.1);
        expect(high).toBeGreaterThan(1.05);
        expect(moved).toBeLessThan(0.25);
        j.off(b, () => 0);
        run(1.5);
        expect(j.on).toBeNull();
        expect(j.anim).toBe('');
        expect(Math.hypot(b.curr.x - 2.1, b.curr.z - 0.3)).toBeLessThan(0.1);
        expect(b.motor.grounded).toBe(true);
        expect(Math.abs(b.curr.y)).toBeLessThan(0.08);
    });
    it('a jump up onto the mat starts it too, and the way down is where one jumped from', () => {
        const { b, j, run } = garden();
        b.place(2.6, 0, 0);
        run(0.4);
        run(0.7, -2.4, true);
        expect(j.on).not.toBeNull();
        run(2);
        j.off(b, () => 0);
        run(1);
        expect(b.curr.x).toBeGreaterThan(1.7);
        expect(j.on).toBeNull();
    });
    it('put down on it from above, one gets down where it is clear', () => {
        const { b, j, run } = garden();
        b.place(0, 2, 0);
        run(1.5);
        expect(j.on).not.toBeNull();
        j.off(b, () => 0);
        run(1.2);
        expect(j.on).toBeNull();
        expect(Math.hypot(b.curr.x, b.curr.z)).toBeGreaterThan(1.6);
    });
});

it('one faces the way that leaves the camera room behind', () => {
    expect(roomBehind(1, () => Infinity, 5)).toBe(1);
    expect(roomBehind(0, (y) => (Math.abs(y) > 0.9 ? 9 : 1), 5)).toBe(1);
    expect(roomBehind(0, (y) => (Math.abs(y) > 3 ? 4 : 1), 5)).toBeCloseTo(Math.PI);
});
