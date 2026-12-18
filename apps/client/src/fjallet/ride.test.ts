import { describe, expect, it } from 'vitest';
import { BUMPS, FINISH, RAILS, groundAt, mid, railEnds } from './course.ts';
import { NO_INPUT, downhill, newRider, speedOf, step, trickOf, type Event, type Input, type Rider } from './ride.ts';

const DT = 1 / 60;
/** Rides until `until` says stop (or `max` s), steering for the run's middle ahead unless `steer` is given. */
function ride(r: Rider, input: (r: Rider) => Partial<Input>, until: (r: Rider, ev: Event[]) => boolean, max = 200): Event[] {
    const all: Event[] = [];
    for (let i = 0; i < max / DT; i++) {
        const s = -r.z, aim = Math.atan2(-(mid(s + 15) - r.x), 15);
        let e = aim - r.yaw;
        while (e > Math.PI) e -= 2 * Math.PI;
        while (e < -Math.PI) e += 2 * Math.PI;
        const ev = step(r, { ...NO_INPUT, steer: r.air ? 0 : Math.max(-1, Math.min(1, -e * 3)), tuck: true, ...input(r) }, DT);
        all.push(...ev);
        if (until(r, ev)) break;
    }
    return all;
}
/** A rider standing still at `s`, `d`, facing down the run, at `v` m/s. */
function at(s: number, d: number, v: number): Rider {
    const r = newRider('board');
    r.started = true;
    r.x = mid(s) + d; r.z = -s; r.y = groundAt(r.x, r.z); r.yaw = downhill(s);
    r.vx = -Math.sin(r.yaw) * v; r.vz = -Math.cos(r.yaw) * v;
    return r;
}

describe('riding Paradisfjället', () => {
    it('waits at the start until it is started', () => {
        const r = newRider('ski'), z = r.z;
        for (let i = 0; i < 120; i++) step(r, { ...NO_INPUT, tuck: true }, DT);
        expect(r.z).toBe(z);
        expect(r.t).toBe(0);
    });
    it('runs from the top to the finish, through every stretch, without a fall, at a good speed', () => {
        const r = newRider('board');
        r.started = true;
        let top = 0;
        const ev = ride(r, () => ({}), (x) => { top = Math.max(top, speedOf(x)); return x.finished !== null; });
        expect(r.finished).not.toBeNull();
        expect(r.finished!).toBeGreaterThan(35);
        expect(r.finished!).toBeLessThan(100);
        expect(ev.filter((e) => e.type === 'crash')).toHaveLength(0);
        expect(ev.filter((e) => e.type === 'section').map((e) => (e as { name: string }).name)).toContain('Halfpipen');
        expect(top * 3.6).toBeGreaterThan(120);
        expect(top * 3.6).toBeLessThan(230);
        expect(ev.at(-1)).toMatchObject({ type: 'finish' });
        expect(-r.z).toBeGreaterThanOrEqual(FINISH);
    });
    it('flies off a kicker, and lands a 360 with a grab for points', () => {
        const k = BUMPS.find((b) => b.kind === 'kicker' && b.h > 2.5)!;
        const r = at(k.s0 - 25, k.d, 17);
        let air = 0;
        const ev = ride(r, (x) => (x.air ? { steer: Math.abs(x.spin) < 2 * Math.PI - 0.6 ? 1 : 0, grab: 1 } : { steer: 0 }), (x, e) => { air = Math.max(air, x.airT); return e.some((v) => v.type === 'land' || v.type === 'crash'); }, 12);
        expect(air).toBeGreaterThan(0.9);
        const t = ev.find((e) => e.type === 'trick') as { name: string; points: number } | undefined;
        expect(t?.name).toBe('360 Indy');
        expect(t!.points).toBeGreaterThan(400);
        expect(r.combo.mult).toBe(1);
    });
    it('falls when it comes down sideways or upside down, and gets up again', () => {
        const k = BUMPS.find((b) => b.kind === 'kicker' && b.h > 2.5)!;
        const r = at(k.s0 - 25, k.d, 17);
        const ev = ride(r, (x) => (x.air ? { pitch: x.flip < Math.PI ? 1 : 0 } : { steer: 0 }), (_, e) => e.some((v) => v.type === 'land' || v.type === 'crash'), 12);
        expect(ev.some((e) => e.type === 'crash')).toBe(true);
        expect(r.crashT).toBeGreaterThan(0);
        expect(r.combo.points).toBe(0);
        ride(r, () => ({}), (x) => x.crashT <= 0, 5);
        expect(r.crashT).toBe(0);
    });
    it('names tricks by their turns, flips and grabs', () => {
        const b = { gear: 'board' as const, airT: 1.5, grabT: [0, 0, 0, 0, 0] };
        expect(trickOf({ ...b, spin: Math.PI * 3, flip: 0 }).name).toBe('540');
        expect(trickOf({ ...b, spin: 0, flip: -2 * Math.PI }).name).toBe('Backflip');
        expect(trickOf({ ...b, spin: 2 * Math.PI, flip: 4 * Math.PI, grabT: [0, 0, 0.8, 0, 0] }).name).toBe('Dubbel frontflip 360 Melon');
        expect(trickOf({ ...b, gear: 'ski', spin: 0, flip: 0, grabT: [0, 0.5, 0, 0, 0] }).name).toBe('Mute');
        expect(trickOf({ ...b, spin: 4 * Math.PI, flip: 0 }).points).toBeGreaterThan(trickOf({ ...b, spin: 2 * Math.PI, flip: 0 }).points);
    });
    it('grinds a rail along it and leaves it at its end with a slide', () => {
        const rail = RAILS.find((x) => x.kind === 'rail' && Math.abs(x.a[2] - x.b[2]) < 0.2)!;
        const { a, b } = railEnds(rail);
        const r = newRider('board');
        r.started = true;
        // coming down onto it from just above its start, going along it
        const ux = b[0] - a[0], uz = b[2] - a[2], l = Math.hypot(ux, uz);
        r.x = a[0] + (ux / l) * 1.2; r.z = a[2] + (uz / l) * 1.2; r.y = a[1] + 0.5;
        r.vx = (ux / l) * 9; r.vz = (uz / l) * 9; r.vy = -1; r.air = true;
        const ev = ride(r, () => ({}), (_, e) => e.some((v) => v.type === 'grind' && !v.on), 8);
        expect(ev.find((e) => e.type === 'grind')).toMatchObject({ on: true, kind: 'rail' });
        expect(ev.some((e) => e.type === 'trick' && e.name === 'Railslide')).toBe(true);
    });
    it('boosts on the meter, and a full meter starts the turbo', () => {
        const r = at(120, 0, 10), m = r.meter;
        const plain = at(120, 0, 10);
        ride(r, () => ({ boost: true }), () => false, 2);
        ride(plain, () => ({}), () => false, 2);
        expect(speedOf(r)).toBeGreaterThan(speedOf(plain) + 3);
        expect(r.meter).toBeLessThan(m);
        const t = at(120, 0, 10);
        t.meter = 99;
        t.air = true; t.airT = 1; t.spin = 2 * Math.PI; t.y += 0.01;
        const ev = ride(t, () => ({}), (_, e) => e.some((v) => v.type === 'land'), 3);
        expect(ev.some((e) => e.type === 'turbo')).toBe(true);
        expect(t.turbo).toBeGreaterThan(5);
    });
});
