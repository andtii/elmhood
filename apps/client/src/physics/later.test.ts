import { describe, expect, it, vi } from 'vitest';
import { REACH, SLOW, SolidLater, UNDER, VIEW, type Box } from './later.ts';

const box = (x: number, z: number, s = 250): Box => ({ minX: x, maxX: x + s, minZ: z, maxZ: z + s });

/** A clock that goes on 1/60 s each time it is read (once a tick: SolidLater.ride). */
const ticks = () => { let t = 0; return () => (t += 1000 / 60); };

/** A queue whose pump is run by hand: `pump()` makes what is due, one a step, and says in what order. */
function queue() {
    let next: (() => boolean) | null = null;
    const q = new SolidLater((n) => { next = n; }, ticks());
    const made: string[] = [];
    const job = (name: string, b: Box, ground = false) => q.make(name.split(':')[0]!, b, () => made.push(name), ground);
    const pump = () => { while (next && next()) { /* one a step */ } next = null; return made; };
    return { q, made, job, pump };
}

describe('the land made later while riding', () => {
    it('not riding, a collider is made at once, as before', () => {
        const { q, made, job } = queue();
        job('tile a:ground', box(0, 0), true);
        expect(made).toEqual(['tile a:ground']);
        expect(q.pending()).toBe(0);
    });

    it('riding fast, nothing is made: the land waits', () => {
        const { q, made, job, pump } = queue();
        q.ride(true, 0, 0);
        q.ride(true, 0.5, 0);            // 30 m/s
        for (let i = 0; i < 60; i++) q.ride(true, 0.5 * (i + 2), 0);
        expect(q.rider.speed).toBeGreaterThan(SLOW);
        job('tile a:ground', box(0, -10), true);
        job('light b:trunks', box(250, -10));
        q.ride(true, 31, 0);
        expect(pump()).toEqual([]);
        expect(made).toEqual([]);
        expect(q.pending()).toBe(2);
    });

    it('riding fast with the camera outside: the land within VIEW is made (the camera keeps out of houses by it), nothing farther', () => {
        const { q, job, pump } = queue();
        const go = (view: boolean) => { for (let i = 0; i < 60; i++) q.ride(true, 0, -i * 0.5, view); };
        go(false);
        job('beside:walls', box(10, -40, 20));
        job('far:walls', box(10 + VIEW + 20, -40, 20));
        q.ride(true, 0, -30.5, false);
        expect(pump()).toEqual([]);
        go(true);
        expect(q.rider.speed).toBeGreaterThan(SLOW);
        expect(pump()).toEqual(['beside:walls']);
        expect(q.pending('far')).toBe(1);
    });

    it("the vehicle's speed is by real time: a slow device's long frames (fewer ticks than they took) don't make a bus at 5 m/s look fast", () => {
        let t = 0;
        const q = new SolidLater(() => {}, () => t);
        // frames of half a second, each with the 4 ticks a frame may have (physics/loop.ts MAX_SUBSTEPS); the bus moved 2.5 m a frame
        for (let f = 0; f < 10; f++) for (let k = 0; k < 4; k++) { t = f * 500 + k * 0.2; q.ride(true, f * 2.5, 0); }
        expect(q.rider.speed).toBeGreaterThan(4);
        expect(q.rider.speed).toBeLessThan(SLOW);
    });

    it('slowing for a stop, what is within reach is made, nearest first; the rest waits', () => {
        const { q, job, pump } = queue();
        q.ride(true, 1000, 0);        // standing (boarded, not moving yet)
        job('far:ground', box(1000 + REACH + 50, 0), true);
        job('mid:objects', box(1100, 0));
        job('near:ground', box(990, -10), true);
        job('nearish:ground', box(1050, 0), true);
        // speeding up past the stop: nothing more
        expect(q.next()?.key).toBe('near');
        q.ride(true, 1000, 0);
        expect(pump()).toEqual(['near:ground', 'nearish:ground', 'mid:objects']);
        expect(q.pending()).toBe(1);
        expect(q.pending('far')).toBe(1);
    });

    it('off the vehicle: the ground under the feet at once, then all the rest nearest first', () => {
        const { q, made, job, pump } = queue();
        q.ride(true, 0, 0);
        for (let i = 1; i < 60; i++) q.ride(true, i * 0.5, 0);
        job('b:ground', box(-600, 0), true);
        job('a:objects', box(-10, -10, 40));
        job('a:ground', box(-10, -10, 40), true);
        job('c:ground', box(300, 0), true);
        expect(made).toEqual([]);
        q.ride(false, 0, 0);
        // before anything else this tick: the ground under them (and not its other colliders)
        expect(made).toEqual(['a:ground']);
        expect(pump()).toEqual(['a:ground', 'a:objects', 'c:ground', 'b:ground']);
        expect(q.pending()).toBe(0);
    });

    it('put down anywhere (a jump, thrown off, a late stop): the ground there is made at once, even at speed', () => {
        const { q, made, job } = queue();
        q.ride(true, 0, 0);
        for (let i = 1; i < 60; i++) q.ride(true, i * 0.5, 0);
        job('x:ground', box(5000, 5000), true);
        job('x:objects', box(5000, 5000));
        job('y:ground', box(5250 + 2 * UNDER + 1, 5000), true);
        q.ensure(5100, 5100);
        expect(made).toEqual(['x:ground']);
        // at its edge, the ground beside it too
        q.ensure(5250 + UNDER / 2, 5100);
        expect(made).toEqual(['x:ground']);
        q.ensure(5250 + UNDER + 1.5, 5100);
        expect(made).toEqual(['x:ground', 'y:ground']);
    });

    it("a tile's hand-made content waits for its ground: made first even at speed, one a step, never in a burst", async () => {
        let next: (() => boolean) | null = null;
        const q = new SolidLater((n) => { next = n; }, ticks());
        const made: string[] = [];
        q.ride(true, 0, 0);
        for (let i = 1; i < 60; i++) q.ride(true, i * 0.5, 0);
        q.make('tile 1', box(0, 0), () => made.push('1 terrain'), true);
        q.make('tile 1', box(0, 0), () => made.push('1 trees'));
        q.make('tile 1', box(0, 0), () => made.push('1 streets'), true);
        q.make('tile 2', box(0, 0), () => made.push('2 terrain'), true);
        let built = false;
        const ready = q.ground('tile 1').then(() => { built = true; });
        // asking makes nothing at once: the queue's steps do, one each
        expect(made).toEqual([]);
        expect(next!()).toBe(true);
        expect(made).toEqual(['1 terrain']);
        await Promise.resolve();
        expect(built).toBe(false);
        expect(next!()).toBe(true);
        expect(made).toEqual(['1 terrain', '1 streets']);
        await ready;
        expect(built).toBe(true);
        // at speed, nothing else: its trees and the next tile wait
        expect(next!()).toBe(false);
        expect(q.pending()).toBe(2);
        // a tile with nothing waiting goes on at once
        await q.ground('tile 3');
    });

    it('waiting for a tile let go meanwhile ends', async () => {
        const q = new SolidLater(() => {}, ticks());
        q.ride(true, 0, 0);
        q.make('tile 1', box(0, 0), () => {}, true);
        const ready = q.ground('tile 1');
        q.cancel('tile 1');
        await ready;
        expect(q.pending()).toBe(0);
    });

    it('what is put down on the ground (boards, vans) can ask whether its ground still waits', () => {
        const { q, job, pump } = queue();
        q.ride(true, 0, 0);
        for (let i = 1; i < 60; i++) q.ride(true, i * 0.5, 0);
        job('t:trees', box(0, 0));
        expect(q.waitsAt(10, 10)).toBe(true);
        expect(q.waitsAt(10, 10, true)).toBe(false);
        job('t:ground', box(0, 0), true);
        expect(q.waitsAt(10, 10, true)).toBe(true);
        expect(q.waitsAt(300, 10, true)).toBe(false);
        q.ride(false, 10, 10);
        pump();
        expect(q.waitsAt(10, 10)).toBe(false);
    });

    it('one that cannot be made costs only itself: the rest comes after it', () => {
        const { q, made, job, pump } = queue(), said = vi.spyOn(console, 'error').mockImplementation(() => {});
        q.ride(true, 0, 0); q.ride(true, 0.5, 0);
        q.make('light x', box(0, 0), () => { throw new Error('no shape'); });
        job('tile a', box(0, 0)); job('tile b', box(300, 0));
        q.ride(false, 0, 0);
        pump();
        expect(made).toEqual(['tile a', 'tile b']);
        expect(q.pending()).toBe(0);
        expect(said).toHaveBeenCalledTimes(1);
        said.mockRestore();
    });

    it('a tile or cell let go is never made after', () => {
        const { q, made, job, pump } = queue();
        q.ride(true, 0, 0);
        job('gone:ground', box(0, 0), true);
        job('kept:ground', box(10, 0), true);
        q.cancel('gone');
        expect(q.waitsAt(5, 5)).toBe(false);
        expect(q.waitsAt(15, 5)).toBe(true);
        q.ride(false, 0, 0);
        pump();
        expect(made).toEqual(['kept:ground']);
    });
});

describe('getting off onto land that waited (a real Rapier world)', () => {
    it('the body put down where the ground had not been made stands on it, and the rest comes after', async () => {
        const RAPIER = (await import('@dimforge/rapier3d-compat')).default;
        await RAPIER.init();
        const { PlayerBody } = await import('./playerBody.ts');
        const { solidLater } = await import('./later.ts');
        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        // riding fast past a stop's land: its ground (top at y = 0) and a wall on it wait
        solidLater.ride(true, 0, 0);
        for (let i = 1; i < 60; i++) solidLater.ride(true, i * 0.5, 0);
        const ground = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
        solidLater.make('stop', ground, () => { world.createCollider(RAPIER.ColliderDesc.cuboid(50, 1, 50).setTranslation(0, -1, 0)); }, true);
        solidLater.make('stop', ground, () => { world.createCollider(RAPIER.ColliderDesc.cuboid(0.2, 2, 5).setTranslation(10, 2, 0)); });
        expect(world.colliders.len()).toBe(0);
        // put off at the stop (late: the vehicle still counts as moving): the ground at once, the wall not yet
        const p = new PlayerBody(RAPIER, world);
        const before = world.colliders.len();
        p.place(0, 0, 0);
        expect(world.colliders.len()).toBe(before + 1);
        for (let i = 0; i < 120; i++) { world.step(); p.step(1 / 60, { x: 0, z: 0, jump: false }); }
        expect(p.curr.y).toBeGreaterThan(-0.05);
        expect(p.curr.y).toBeLessThan(0.1);
        // off the vehicle: the rest (the wall) is made too
        solidLater.ride(false, 0, 0);
        let guard = 0;
        while (solidLater.pending() && guard++ < 10) solidLater.step();
        expect(solidLater.pending()).toBe(0);
        expect(world.colliders.len()).toBe(before + 2);
        world.free();
    });
});
