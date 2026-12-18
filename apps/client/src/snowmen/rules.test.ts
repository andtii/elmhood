import { describe, expect, it } from 'vitest';
import { aimable, aimAt, ballAt, flight, FAR, FIRST, isSnowman, launch, ONE_IN, snowSeason, throwsNow, touches, AGAIN, ANY, type Target, type Throwing, type Throws } from './rules.ts';

const onFoot: Target = { anim: 'walk', bike: false, bus: false, game: false, indoors: false };

describe('who is a snowman, and when', () => {
    it('is about one resident in ONE_IN, the same for everyone', () => {
        let n = 0;
        for (let pid = 0; pid < 6000; pid++) if (isSnowman(pid, false, null)) n++;
        expect(n).toBeGreaterThan(6000 / ONE_IN / 2);
        expect(n).toBeLessThan((6000 / ONE_IN) * 2);
        for (let pid = 0; pid < 500; pid++) expect(isSnowman(pid, false, null)).toBe(isSnowman(pid, false, null));
    });
    it('never rides a bicycle or has company along', () => {
        const pid = [...Array(5000).keys()].find((p) => isSnowman(p, false, null))!;
        expect(isSnowman(pid, true, null)).toBe(false);
        expect(isSnowman(pid, false, 'dog')).toBe(false);
    });
    it('comes November to March by the calendar, unless forced', () => {
        expect(snowSeason('2026-12-18', null)).toBe(true);
        expect(snowSeason('2027-03-31', null)).toBe(true);
        expect(snowSeason('2027-04-01', null)).toBe(false);
        expect(snowSeason('2026-07-01', null)).toBe(false);
        expect(snowSeason('2026-07-01', 'on')).toBe(true);
        expect(snowSeason('2026-12-18', 'off')).toBe(false);
    });
});

describe('whom a snowman throws at', () => {
    it('only somebody on foot, outdoors, not playing', () => {
        expect(aimable(onFoot)).toBe(true);
        expect(aimable({ ...onFoot, anim: 'idle' })).toBe(true);
        expect(aimable({ ...onFoot, anim: 'blow' })).toBe(true);
        for (const anim of ['ski', 'skate', 'sit', 'sled', 'fly', 'train', 'jog'] as const) expect(aimable({ ...onFoot, anim })).toBe(false);
        expect(aimable({ ...onFoot, bike: true })).toBe(false);
        expect(aimable({ ...onFoot, bus: true })).toBe(false);
        expect(aimable({ ...onFoot, game: true })).toBe(false);
        expect(aimable({ ...onFoot, indoors: true })).toBe(false);
    });
    it('waits a moment after the player comes near, then long between throws', () => {
        const me: Throwing = { next: Number.NaN }, all: Throws = { next: 0, flying: false };
        expect(throwsNow(me, all, 1000, 8, 0, 0, true, 0)).toBe(false);
        expect(me.next).toBe(1000 + FIRST);
        expect(throwsNow(me, all, 1000 + FIRST - 1, 8, 0, 0, true, 0)).toBe(false);
        expect(throwsNow(me, all, 1000 + FIRST, 8, 0, 0, true, 0)).toBe(true);
        expect(me.next).toBe(1000 + FIRST + AGAIN);
        expect(all.next).toBe(1000 + FIRST + ANY);
        expect(throwsNow(me, all, 1000 + FIRST + 100, 8, 0, 0, true, 0)).toBe(false);
    });
    it('never from too near, too far, behind its back, or when it may not', () => {
        const fresh = () => ({ next: 0 }), all: Throws = { next: 0, flying: false };
        expect(throwsNow(fresh(), all, 5000, 2, 0, 0, true, 0)).toBe(false);
        expect(throwsNow(fresh(), all, 5000, FAR + 1, 0, 0, true, 0)).toBe(false);
        expect(throwsNow(fresh(), all, 5000, 8, 3, 0, true, 0)).toBe(false);
        expect(throwsNow(fresh(), all, 5000, 8, 0, 2.5, true, 0)).toBe(false);
        expect(throwsNow(fresh(), all, 5000, 8, 0, 0, false, 0)).toBe(false);
        expect(throwsNow(fresh(), { next: 0, flying: true }, 5000, 8, 0, 0, true, 0)).toBe(false);
        expect(throwsNow(fresh(), { next: 9000, flying: false }, 5000, 8, 0, 0, true, 0)).toBe(false);
    });
});

describe('the ball', () => {
    it('reaches where it was aimed in the time given, in an arc', () => {
        const a = { x: 0, y: 1.3, z: 0 }, b = { x: 9, y: 1.1, z: -4 }, t = flight(Math.hypot(9, 4));
        const v = launch(a, b, t), p = { x: 0, y: 0, z: 0 };
        ballAt(a, v, t, p);
        expect(p.x).toBeCloseTo(b.x); expect(p.y).toBeCloseTo(b.y); expect(p.z).toBeCloseTo(b.z);
        ballAt(a, v, t / 2, p);
        expect(p.y).toBeGreaterThan(1.8);
    });
    it('aimed to hit, touches the player; aimed to miss, passes beside them', () => {
        const from = { x: 0, y: 0, z: 0 }, feet = { x: 8, y: 0, z: 0 }, still = { x: 0, y: 0, z: 0 };
        expect(touches(aimAt(from, feet, still, 1, false, 0), feet)).toBe(true);
        const wide = aimAt(from, feet, still, 1, true, 0.2);
        expect(touches(wide, feet)).toBe(false);
        expect(Math.abs(wide.z)).toBeGreaterThan(1.2);
        expect(wide.x).toBeCloseTo(8);
    });
});
