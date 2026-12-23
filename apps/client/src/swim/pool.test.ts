// A hall's pool: its sums, and the local player in one in a real Rapier world.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { inHall, trappedUnder } from '../hall/geom.ts';
import type { Hall } from '../hall/types.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { BOARD, RIM_PUSH, SPRING, bottomAt, depthAt, inFrame, inPool, onPool, onSpring, outOf, poolLevel, type Pool } from './pool.ts';
import { blocks, poolSolid } from './poolModel.ts';
import { DEEP, FLOAT, SWIM } from './rules.ts';
import { Swimmer, type Lake } from './swimmer.ts';

const DT = 1 / 60;
const pool: Pool = { x: 100, z: -40, yaw: 0.7, len: 25, wid: 12.5, y: 5, depth: [1.3, 3.2], lanes: 5, boards: [-5] };
beforeAll(async () => { await RAPIER.init(); });

describe('its sums', () => {
    it('a place in its frame and back', () => {
        for (const [a, b] of [[0, 0], [12, -6], [-3, 5]] as const) { const [x, z] = onPool(pool, a, b), f = inFrame(pool, x, z); expect(f.a).toBeCloseTo(a); expect(f.b).toBeCloseTo(b); }
        expect(inPool(pool, ...onPool(pool, 12.4, 6.2))).toBe(true);
        expect(inPool(pool, ...onPool(pool, 12.6, 0))).toBe(false);
    });
    it('deep enough to swim in all over, and deepest at the far end', () => {
        expect([depthAt(pool, -12.5), depthAt(pool, 0), depthAt(pool, 12.5)]).toEqual([1.3, 2.25, 3.2]);
        expect(depthAt(pool, -12.5)).toBeGreaterThan(DEEP);
    });
    it('one gets up on the rim the way one swims, and only near it', () => {
        const [x, z] = onPool(pool, 2, 6), [dx, dz] = [onPool(pool, 2, 7)[0] - x, onPool(pool, 2, 7)[1] - z];
        const f = inFrame(pool, ...outOf(pool, x, z, dx, dz)!);
        expect(f.a).toBeCloseTo(2); expect(f.b).toBeCloseTo(6.7);
        expect(outOf(pool, x, z, -dx, -dz)).toBeNull();
        expect(outOf(pool, pool.x, pool.z, dx, dz)).toBeNull();
    });
    it('a hall with one: who swims or dives is in it, not under its floor; under the floor beside it one is', () => {
        const c = (a: number, b: number) => onPool(pool, a, b);
        const h: Hall = { id: 'h', name: 'H', floor: [c(-16, -10), c(-16, 10), c(16, 10), c(16, -10)], floorY: 5, ceilingY: 12, boards: [], doors: [], pool };
        const [x, z] = c(10, 0), [x2, z2] = c(0, 9);
        for (const y of [poolLevel(pool) - FLOAT, poolLevel(pool) - 2.6]) { expect(inHall(h, x, y, z)).toBe(true); expect(trappedUnder([h], x, y, z, 4.4)).toBeNull(); }
        expect(trappedUnder([h], x2, 3.8, z2, 3.8)).toBe(h);
        const dry: Hall = { ...h, pool: undefined };
        expect(trappedUnder([dry], x, 3.7, z, 3.7)).toBe(dry);
    });
});

describe('the player in it', () => {
    /** The pool in a floor of four slabs round it, as a hall's building leaves it. */
    function hall(a: number, b: number, up = 0) {
        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), q = { x: 0, y: Math.sin(pool.yaw / 2), z: 0, w: Math.cos(pool.yaw / 2) };
        const slab = (a0: number, a1: number, b0: number, b1: number) => { const [x, z] = onPool(pool, (a0 + a1) / 2, (b0 + b1) / 2); world.createCollider(RAPIER.ColliderDesc.cuboid((b1 - b0) / 2, 0.2, (a1 - a0) / 2).setTranslation(x, pool.y - 0.2, z).setRotation(q)); };
        slab(12.5, 20, -12, 12); slab(-20, -12.5, -12, 12); slab(-12.5, 12.5, 6.25, 12); slab(-12.5, 12.5, -12, -6.25);
        const t = poolSolid(pool);
        world.createCollider(RAPIER.ColliderDesc.trimesh(t.vertices, t.indices));
        const inside = (x: number, z: number) => inPool(pool, x, z);
        const water: Lake = {
            level: (x, z) => (inside(x, z) ? poolLevel(pool) : null), ground: (x, z) => (inside(x, z) ? bottomAt(pool, x, z) : null), shore: () => null, over: () => null, cold: () => false,
            deck: (x, z, dx, dz) => { const to = outOf(pool, x, z, dx, dz); return to && { x: to[0], y: pool.y, z: to[1], push: RIM_PUSH }; },
            spring: (x, y, z) => (onSpring(pool, x, y, z) ? SPRING : 1),
        };
        const p = new PlayerBody(RAPIER, world), s = new Swimmer(), seen = new Set<string>(), [x, z] = onPool(pool, a, b);
        p.place(x, pool.y + up, z);
        let top = -99, low = 99;
        /** For `secs`, `va` towards the deep end and `vb` to the right of it (m/s). */
        const run = (secs: number, va = 0, vb = 0, press = false) => {
            const o = onPool(pool, 0, 0), t1 = onPool(pool, va, vb), vx = t1[0] - o[0], vz = t1[1] - o[1];
            top = -99; low = 99;
            for (let k = 0; k < secs; k += DT) {
                world.step();
                if (s.on) s.tick(p, { vx, vz, dive: press }, water, DT); else { p.step(DT, { x: vx, z: vz, jump: press }); s.walked(p, water); }
                press = false; seen.add(s.anim); top = Math.max(top, p.curr.y); low = Math.min(low, p.curr.y);
            }
        };
        return { p, s, run, seen, at: () => inFrame(pool, p.curr.x, p.curr.z), top: () => top - pool.y, low: () => low };
    }

    it('walks in over the rim, swims a length, turns at its end, and gets out where they push at the rim', () => {
        const { p, s, run, at } = hall(-15, 0);
        run(2.5, 3);
        expect(s.on).toBe(true);
        run(13, SWIM);
        expect(at().a).toBeGreaterThan(11);
        run(0.3, SWIM);
        run(3, -SWIM);
        expect(s.on).toBe(true);
        expect(p.curr.y).toBeCloseTo(poolLevel(pool) - FLOAT, 1);
        run(5, 0, SWIM);
        expect(s.on).toBe(false);
        expect(at().b).toBeGreaterThan(6.25);
        expect(p.curr.y).toBeCloseTo(pool.y, 1);
    });
    it('dives to the bottom of the deep end and not through it', () => {
        const { p, s, run, low } = hall(9, 1, -0.5);
        run(2); expect(s.on).toBe(true);
        run(2, 0, 0, true);
        expect(low()).toBeLessThan(poolLevel(pool) - 2);
        expect(low()).toBeGreaterThan(poolLevel(pool) - 3.25);
        run(3, 0, 0, true);
        expect(p.curr.y).toBeCloseTo(poolLevel(pool) - FLOAT, 1);
    });
    it('goes up the steps to the springboard, is thrown higher from its tip than from the floor, and goes in head first', () => {
        const f = hall(15, 3);
        f.run(0.5); f.run(1, 0, 0, true);
        const floor = f.top(), h = hall(12.5 + BOARD.back + 1.6, -5);
        h.run(1.45, -3);
        expect(h.p.curr.y).toBeCloseTo(pool.y + BOARD.up, 1);
        while (h.at().a > 11.4) h.run(DT, -4.5);
        h.run(1.2, -4.5, 0, true);
        expect(h.top() - BOARD.up).toBeGreaterThan(floor * 1.4);
        expect(h.seen.has('swim-dive')).toBe(true);
        h.run(1);
        expect(h.s.on).toBe(true);
    });
    it('no starting block stands in a springboard\'s way', () => { expect(blocks(pool).length).toBe(4); });
});
