import { describe, expect, it } from 'vitest';
import { carIn, shareOf, stallsOf, type When } from './parked.ts';
import type { Bays } from '../world/ground/streetPaint.ts';

const row = (use: Bays['use'], n = 400): Bays => ({ id: 'w1', kind: 'perpendicular', w: 2.5, l: 5, use, at: Array.from({ length: n }, (_, i) => [i * 2.5, 10, 0.5]) });
const at = (hour: number, weekday = 3, day = 20000): When => ({ hour, weekday, day });
const taken = (use: Bays['use'], w: When) => stallsOf([row(use)]).filter((s) => carIn(s, w) >= 0).length / 400;

describe('parked cars', () => {
    it('leaves out the bays no car can stand in', () => {
        expect(stallsOf([{ ...row('home', 5), no: [1, 4] }]).length).toBe(3);
    });
    it('stands each car close to its bay', () => {
        for (const [i, s] of stallsOf([row('shop', 50)]).entries()) expect(Math.hypot(s.x - i * 2.5, s.z - 10)).toBeLessThan(0.2);
    });
    it('gives everyone the same cars', () => {
        const all = () => stallsOf([row('work')]).map((s) => carIn(s, at(10)));
        expect(all()).toEqual(all());
    });
    it('fills IKEA\'s and the station\'s car parks in office hours', () => {
        expect(taken('station', at(10))).toBeGreaterThan(0.88);
        expect(taken('station', at(23))).toBeLessThan(0.25);
    });
    it('empties the centre at night and fills the homes', () => {
        expect(taken('shop', at(12))).toBeGreaterThan(0.5);
        expect(taken('shop', at(2))).toBeLessThan(0.15);
        expect(taken('home', at(2))).toBeGreaterThan(taken('home', at(11)) + 0.2);
    });
    it('keeps a car at home in its bay from day to day and over midnight', () => {
        for (const s of stallsOf([row('home', 60)])) {
            expect(carIn(s, at(23.99))).toBe(carIn(s, at(0, 4, 20001)));
        }
    });
    it('changes the cars at work overnight, not at midnight', () => {
        const ss = stallsOf([row('work')]);
        expect(ss.map((s) => carIn(s, at(23.999)))).toEqual(ss.map((s) => carIn(s, at(0, 4, 20001))));
        expect(ss.map((s) => carIn(s, at(10)))).not.toEqual(ss.map((s) => carIn(s, at(10, 4, 20001))));
    });
    it('has a share between 0 and 1 at every hour', () => {
        for (const use of ['home', 'shop', 'work', 'station', 'mixed'] as const) for (let d = 1; d <= 7; d++) for (let h = 0; h < 24; h += 0.25) {
            const s = shareOf(use, at(h, d));
            expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(1);
        }
    });
});
