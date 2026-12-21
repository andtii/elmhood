import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Flipper, R, TABLES } from '../games/flipper.ts';
import { DT, NO_PAD } from '../games/types.ts';
import { PinballCamera, playbackRate } from './camera.ts';

it.each([.56, 1.65])('tracks a full launch at aspect %s and lifts before the turn', aspect => {
    const f = new Flipper(TABLES.mockeln!, 42);
    const cam = new PinballCamera();
    cam.aspect = aspect;
    const b = f.balls[0]!;
    for (let i = 0; i < 65; i++) {
        f.step({ ...NO_PAD, down: true }, NO_PAD);
        cam.track(f, DT, true);
    }
    expect(cam.position.x).toBeCloseTo(b.x, 1);
    expect(cam.position.z).toBeGreaterThan(b.y);
    expect(cam.position.y).toBeLessThan(45);
    f.step(NO_PAD, NO_PAD);
    expect(playbackRate(f, true)).toBeLessThan(.5);
    expect(playbackRate(f, false)).toBe(1);
    for (let i = 0; i < 24; i++) {
        cam.track(f, DT / playbackRate(f, true), true);
        const q = new Vector3(b.x, R, b.y).project(cam);
        expect(Math.max(Math.abs(q.x), Math.abs(q.y))).toBeLessThan(.87);
        expect(q.z).toBeLessThan(1);
        f.step(NO_PAD, NO_PAD);
    }
    expect(cam.position.y).toBeGreaterThan(200);
});

it('zooms on a reward and restores full speed for the flippers and multiball', () => {
    const f = new Flipper(TABLES.anga!, 42);
    const cam = new PinballCamera();
    const b = f.balls[0]!;
    Object.assign(b, { lane: false, x: 95, y: 120 });
    f.newsT = 1.85;
    expect(playbackRate(f, true)).toBeLessThan(1);
    for (let i = 0; i < 24; i++) cam.track(f, DT, true);
    expect(cam.position.y).toBeLessThan(210);
    b.y = 220;
    expect(playbackRate(f, true)).toBe(1);
    cam.track(f, DT, true);
    for (const x of [62, 160]) expect(new Vector3(x, 4, 301).project(cam).y).toBeGreaterThan(-.85);
    b.y = 120;
    f.balls.push({ ...b });
    expect(playbackRate(f, true)).toBe(1);
});
