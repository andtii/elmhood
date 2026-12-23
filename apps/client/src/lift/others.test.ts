// Two pages, each with its own car, hearing of each other a quarter of a second late: how far apart the cars get.
import { expect, it } from 'vitest';
import type { Entity } from '@elmhood/protocol';
import type { Sample } from '../net/samples.ts';
import { inCar, toWorld } from './geom.ts';
import { newLift, stepLift, type LiftState } from './machine.ts';
import { othersIn } from './others.ts';
import type { Lift } from './types.ts';

const LIFT: Lift = {
    id: 'bro-t', x: 10, z: -20, front: [0, -1], width: 1.4, depth: 1.6, height: 2.3, doorWidth: 1, doorHeight: 2.1,
    stops: [{ y: 100, side: -1, name: 'Perrong' }, { y: 106.6, side: 1, name: 'Bron' }],
};
const DT = 1 / 60, LATE = 150;
/** Where somebody is: `d` m out from the car's middle; in the car they stand on its floor on their own page, else at `y`. */
type Where = { d: number; y?: number };
class Page {
    s: LiftState = newLift(LIFT); sent: Sample[] = [];
    private at = { x: 0, y: 100, z: 0 };
    step(w: Where, other: Page, now: number, i: number) {
        const [x, z] = toWorld(LIFT, 0, w.d), y = w.y ?? this.s.y;
        this.at = { x, y, z };
        const o = othersIn(LIFT, this.s, [{ samples: other.sent.filter((q) => q.t <= now) }], now);
        stepLift(LIFT, this.s, { player: this.at, remote: o.y, rides: o.rides, held: o.held }, DT);
        const rides = inCar(LIFT, this.s.y, x, w.y ?? this.s.y, z);
        if (i % 4 === 0) this.sent.push({ t: now + LATE, e: { ...this.at, y: w.y ?? this.s.y, vx: 0, vy: 0, vz: 0, yaw: 0, anim: 'idle', ...(rides ? { aboard: { t: LIFT.id, c: 0, x: 0, y: 0, z: 0, yaw: 0 } } : {}) } as unknown as Entity });
    }
}
function play(secs: number, a: (t: number, s: LiftState) => Where, b: (t: number, s: LiftState) => Where, each: (t: number, a: LiftState, b: LiftState) => void) {
    const A = new Page(), B = new Page();
    for (let i = 0; i < secs / DT; i++) {
        const t = i * DT, now = 1e5 + t * 1000;
        A.step(a(t, A.s), B, now, i); B.step(b(t, B.s), A, now, i);
        each(t, A.s, B.s);
    }
    return [A.s, B.s] as const;
}
const OUT = { d: -2, y: 100 }, SILL = { d: -0.95, y: 100 }, IN = { d: 0 };

it('two in the car go together, though one got in a second later', () => {
    let far = 0, up = 0;
    const [a, b] = play(16, (t) => (t < 2 ? OUT : IN), (t) => (t < 3 ? OUT : IN), (_, p, q) => { far = Math.max(far, Math.abs(p.y - q.y)); up = Math.max(up, q.y); });
    expect(far).toBeLessThan(1);
    expect(up).toBe(106.6);
    expect(a.stop).toBe(b.stop);
});
it('somebody in the doorway holds the car on both pages, and it goes when they are in', () => {
    play(9, (t) => (t < 2 ? OUT : IN), (t) => (t < 2.5 ? OUT : SILL), (_, p, q) => { expect(p.y).toBe(100); expect(q.y).toBe(100); });
    const [a] = play(23, (t) => (t < 2 ? OUT : IN), (t) => (t < 2.5 ? OUT : t < 9 ? SILL : IN), () => {});
    expect(a.stop).toBe(1);
    // but not for ever: their page may be asleep
    let top = 0;
    play(30, (t) => (t < 2 ? OUT : IN), (t) => (t < 2.5 ? OUT : SILL), (_, p) => { top = Math.max(top, p.y); });
    expect(top).toBe(106.6);
});
it('whoever stands before the doors sees the other go, and gets the car afterwards', () => {
    let far = 0, gone = false, back = false;
    const [, b] = play(45, (t) => (t < 2 ? OUT : t < 14 ? IN : { d: 3, y: 106.6 }), () => OUT, (t, p, q) => {
        if (t < 13) far = Math.max(far, Math.abs(p.y - q.y));
        if (q.y > 106) gone = true;
        if (gone && q.y === 100 && q.doors === 1) back = true;
    });
    expect(far).toBeLessThan(0.8);
    expect(gone && back).toBe(true);
    expect(b.stop).toBe(0);
});
it('a hop in the car is no ride, and one who stands still in it at the other end keeps it only a while', () => {
    const e = (y: number, up: number) => ({ x: 10, y, z: -20, vx: 0, vy: 0, vz: 0, yaw: 0, anim: 'idle', aboard: { t: 'bro-t', c: 0, x: 0, y: up, z: 0, yaw: 0 } }) as unknown as Entity;
    expect(othersIn(LIFT, { stop: 0 }, [{ samples: [{ t: 0, e: e(100, 0) }, { t: 60, e: e(100.9, 0.9) }] }], 200).y).toBeCloseTo(100);
    const s = newLift(LIFT), [x, z] = toWorld(LIFT, 0, -2);
    let away = false;
    for (let i = 0; i < 40 / DT; i++) { stepLift(LIFT, s, { player: { x, y: 100, z }, remote: 106.6, rides: true }, DT); away ||= s.y > 106; }
    expect(away).toBe(true);
    expect(s.y).toBe(100);
});
it('comes level with the floor for whoever waits in the doorway of a car that comes with the other', () => {
    const s = newLift(LIFT), [x, z] = toWorld(LIFT, 0, -1.2);
    s.y = 106.6; s.stop = 1;
    for (let i = 0; i < 12 / DT; i++) stepLift(LIFT, s, { player: { x, y: 100, z }, remote: 100, rides: true }, DT);
    expect(s.y).toBe(100);
    expect(s.doors).toBe(1);
});
it('waits at the stop for another in it whose page is behind, instead of going back without them', () => {
    const s = newLift(LIFT), [x, z] = toWorld(LIFT, 0, 0);
    let t = 0, low = 1e9;
    for (; t < 24; t += DT) {
        // theirs stands still for 5 s on the way up
        const theirs = Math.min(106.6, 100 + (t < 6 ? Math.max(0, t - 4) : Math.max(2, t - 9)));
        stepLift(LIFT, s, { player: { x, y: s.y, z }, remote: theirs, rides: true }, DT);
        if (t > 14 && t < 19) low = Math.min(low, s.y);
    }
    expect(low).toBe(106.6);
});
