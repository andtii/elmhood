import { describe, expect, it } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { consist } from '../consist.ts';
import { BODY, REFUSED, between, enter, free, insideOf, keep, next, placeOf, refusal, seatNear, sit, stand, walk, type Coach, type Open, type Spot } from './walk.ts';

const train = (kind: string, cars?: number) => consist({ id: 'x', ident: '1084', kind, product: '', operator: '', from: '', to: 'Kalmar C', dir: 'N', track: '1', cars } as unknown as TrainCall);
const TRAINS: [string, Coach[]][] = [['krosatag', train('krosatag')], ['pagatag', train('pagatag')], ['oresund', train('oresund')]];
const SHUT: Open = { right: false, left: false }, OPEN: Open = { right: true, left: true };
/** Walks on along the aisle towards an end of the train, as somebody does who holds the key down. */
function along(cars: Coach[], s: Spot, towardsTail: boolean, metres: number) {
    const cars0 = new Set([s.car]);
    for (let m = 0; m < metres; m += 0.05) {
        // (the way they go is the train's: a car that runs backwards has it the other way round; back to the middle of the aisle)
        const way = (towardsTail ? -1 : 1) * (cars[s.car]!.flip ? -1 : 1);
        s = walk(cars, s, way * 0.05, -s.z * 0.1, SHUT).spot;
        cars0.add(s.car);
    }
    return { s, cars: cars0 };
}

describe.each(TRAINS)('walking through a %s', (_n, cars) => {
    it('goes from the first car to the last and back', () => {
        const s = enter(cars, 0, 0, 1)!, there = along(cars, s, true, 110);
        expect(there.s.car).toBe(cars.length - 1);
        expect([...there.cars].sort()).toEqual(cars.map((_, i) => i));
        const back = along(cars, there.s, false, 110);
        expect(back.s.car).toBe(0);
        // to the cab's wall, and no farther
        const p = insideOf(cars, 0)!;
        expect(back.s.x).toBeGreaterThan(p.x1 - BODY - 0.1); expect(back.s.x).toBeLessThan(p.x1);
    });
    it('crosses a joint without a jump', () => {
        for (let i = 0; i + 1 < cars.length; i++) {
            const dir = cars[i]!.flip ? 1 : -1, to = next(cars, i, dir)!;
            expect(to.car).toBe(i + 1);
            const x = dir * (cars[i]!.len / 2 - 0.02), { spot } = walk(cars, { car: i, x, y: 1, z: 0.1, yaw: 0, seat: -1 }, dir * 0.05, 0, SHUT);
            expect(spot.car).toBe(i + 1);
            expect(Math.abs(spot.x)).toBeCloseTo(cars[i + 1]!.len / 2 - 0.03, 6);
            expect(spot.z).toBeCloseTo(cars[i]!.flip === cars[i + 1]!.flip ? 0.1 : -0.1, 6);
            expect(Math.cos(spot.yaw)).toBeCloseTo(cars[i]!.flip === cars[i + 1]!.flip ? 1 : -1, 6);
        }
        expect(next(cars, 0, cars[0]!.flip ? -1 : 1)).toBe(null);
    });
    it('stays within the walls and out of the seats, wherever one pushes', () => {
        let r = 7;
        const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < cars.length; i++) {
            let s = enter(cars, i, 0, 1)!;
            for (let k = 0; k < 4000; k++) {
                if (k % 40 === 0) r += k;
                const a = Math.floor(k / 40) * 2.4 + rnd() * 0.4;
                s = walk(cars, s, Math.cos(a) * 0.06, Math.sin(a) * 0.06, SHUT).spot;
                const p = insideOf(cars, s.car)!;
                expect(Math.abs(s.z)).toBeLessThanOrEqual(p.half - BODY + 1e-6);
                expect(Number.isFinite(s.x + s.y + s.z)).toBe(true);
            }
        }
    });
    it('goes out only through an open door, on its side', () => {
        for (let i = 0; i < cars.length; i++) for (const side of [1, -1] as const) {
            const doors = insideOf(cars, i)!.doors;
            for (let d = 0; d < doors.length; d++) {
                const out = (o: Open) => { let s = enter(cars, i, d, side)!; for (let k = 0; k < 20; k++) { const q = walk(cars, s, 0, side * 0.06, o); if (q.out) return q.out; s = q.spot; } return null; };
                expect(out(OPEN)).toEqual({ door: d, side });
                expect(out(SHUT)).toBe(null);
                expect(out({ right: side < 0, left: side > 0 })).toBe(null);
            }
        }
    });
    it('finds every seat from beside it, sits in it and gets up again beside it', () => {
        for (let i = 0; i < cars.length; i++) {
            const p = insideOf(cars, i)!;
            p.seats.forEach((seat, k) => {
                const s = sit(p, i, k)!;
                expect([s.x, s.y, s.z]).toEqual([seat.x, seat.y, seat.z]);
                const up = stand(p, s);
                expect(up.seat).toBe(-1); expect(free(p, up), `seat ${k}`).toBe(true);
                expect(Math.hypot(up.x - s.x, up.z - s.z), `seat ${k}`).toBeLessThan(1.5);
                // with every other one taken, it is the one offered from somewhere one can stand
                let found = false;
                for (let x = -0.8; x <= 0.8 && !found; x += 0.1) for (let z = -1; z <= 1 && !found; z += 0.1) { const q = { x: s.x + x, z }; found = free(p, q) && seatNear(p, q, (n) => n !== k) === k; }
                expect(found, `seat ${k} at ${s.x.toFixed(2)}, ${s.z}`).toBe(true);
            });
        }
        const p = insideOf(cars, 0)!;
        expect(seatNear(p, p.seats[0]!, (n) => n === 0)).not.toBe(0);
        expect(seatNear(p, p.seats[0]!, () => true)).toBe(-1);
    });
});

describe('a train that changes under its riders', () => {
    const long = train('krosatag', 4), short = train('krosatag'), at = (car: number, seat = -1): Spot => ({ car, x: 2, y: 1.08, z: 0, yaw: 1, seat });
    it('keeps them where they are while their car is there', () => {
        const s = at(1, 5);
        expect(keep(short, s, short[1]!.type)).toBe(s);
    });
    it('moves them into a car it has, on their feet, when it is shorter', () => {
        const s = keep(short, at(3, 12), short[1]!.type)!;
        expect(s.car).toBe(1); expect(s.seat).toBe(-1); expect(free(insideOf(short, 1)!, s)).toBe(true);
        expect(long.length).toBeGreaterThanOrEqual(short.length);
    });
    it('finds another car when theirs is of another kind, and says so when there is none', () => {
        const other = train('pagatag');
        const s = keep(other, at(0, 3), 'x11')!;
        expect(insideOf(other, s.car)).not.toBe(null); expect(s.seat).toBe(-1);
        expect(keep([], at(0), 'x11')).toBe(null);
        expect(keep(train('sj'), at(1), 'x11')).toBe(null);
    });
    it('never throws at what another player says, and falls back when it makes no sense', () => {
        const a = { t: 'x', c: 1, x: 2, y: 1, z: 0, yaw: 0 };
        expect(placeOf(short, a)).toMatchObject({ car: 1, x: 2, seat: -1 });
        expect(placeOf(short, { ...a, s: 3 })).toMatchObject({ car: 1, seat: 3 });
        for (const b of [{ c: 2 }, { c: -1 }, { c: 0.5 }, { c: NaN }, { x: 99 }, { x: NaN }, { z: 9 }, { yaw: Infinity }, { s: 999 }, { s: -2 }]) expect(placeOf(short, { ...a, ...b }), JSON.stringify(b)).toBe(null);
        expect(placeOf([], a)).toBe(null); expect(placeOf(train('sj'), a)).toBe(null);
    });
});

describe('somebody else, between two of their messages', () => {
    const a = { car: 1, x: 2, y: 1.08, z: 0, yaw: 3, seat: -1 }, b = { car: 1, x: 3, y: 1.08, z: 0.2, yaw: -3, seat: -1 };
    it('walks on evenly, and turns the short way round', () => {
        const s = between(a, b, 0.5);
        expect(s.x).toBeCloseTo(2.5, 9); expect(s.z).toBeCloseTo(0.1, 9);
        expect(Math.cos(s.yaw)).toBeCloseTo(-1, 3);
        expect(between(a, b, 7).x).toBe(3);   // (no farther than they have said)
    });
    it('is at once in another car, and at once in a seat', () => {
        expect(between(a, { ...b, car: 2, x: -8 }, 0.1)).toEqual({ ...b, car: 2, x: -8 });
        expect(between(a, { ...b, seat: 4 }, 0.1).seat).toBe(4);
    });
});

describe('a seat somebody else was first on', () => {
    it('is stood up from at the first word of it, and only then', () => {
        const dt = 1 / 60;
        let wait = 0, seat = 7, ups = 0, t = 0;
        // the server answers every state we had sent before it heard that we stand: some ten of them
        for (; t < 0.4; t += dt) {
            const r = refusal(t < 0.35, seat, wait, dt);
            wait = r.wait;
            if (r.up) { ups++; seat = -1; }
            expect(seat).toBe(-1);
            expect(wait).toBeGreaterThan(0);        // no seat to press for, so none is lost to a late answer
        }
        expect(ups).toBe(1);
        for (; t < REFUSED + 0.1; t += dt) wait = refusal(false, seat, wait, dt).wait;
        expect(wait).toBe(0);
    });
    it('changes nothing for who keeps their seat, or stands', () => {
        expect(refusal(false, 7, 0, 0.1)).toEqual({ up: false, wait: 0 });
        expect(refusal(true, -1, 0, 0.1)).toEqual({ up: false, wait: 0 });
    });
});
