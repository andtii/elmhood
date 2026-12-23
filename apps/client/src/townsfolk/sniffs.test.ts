import { describe, expect, it } from 'vitest';
import type { Walk } from './plan.ts';
import { sniffing, sniffs } from './sniffs.ts';
import { wayAt } from './town.ts';

const path = { len: 600, cross: [{ from: 100, to: 108, x: 0, z: 0 }, { from: 300, to: 307, x: 0, z: 0 }] };
const w = { start: 1000, speed: 1.25, hurry: 1 } as Walk;

describe('a dog out with its walker', () => {
    it('stops at places of its own, never in a street or right by a door', () => {
        for (let i = 0; i < 200; i++) {
            const l = sniffs(`w${i}`, path);
            expect(l.length).toBeGreaterThan(5); expect(l.length).toBeLessThan(28);
            for (const q of l) {
                expect(q.s).toBeGreaterThan(11); expect(q.s).toBeLessThan(589);
                for (const c of path.cross) expect(q.s < c.from - 2.9 || q.s > c.to + 2.9).toBe(true);
            }
            expect(sniffs(`w${i}`, path)).toEqual(l);
        }
    });
    it('and they walk on after each: never back, never a jump, as long later as they stood', () => {
        const list = sniffs('w7', path), k = { w, pause: null, sniffs: list };
        let was = wayAt(k, w.start), stood = 0, t = w.start;
        for (; was < path.len; t += 100) {
            const s = wayAt(k, t);
            expect(s).toBeGreaterThanOrEqual(was);
            expect(s - was).toBeLessThan(0.126);
            if (sniffing(list, s)) stood += 100;
            was = s;
        }
        const long = list.reduce((n, q) => n + q.ms, 0);
        expect(Math.abs(stood - long)).toBeLessThan(100 * list.length + 1);
        expect((t - w.start) / 1000).toBeCloseTo(path.len / 1.25 + long / 1000, 0);
        // held up by a car they are as much later
        expect(wayAt(k, w.start + 50_000, 7000)).toBe(wayAt(k, w.start + 43_000));
    });
});
