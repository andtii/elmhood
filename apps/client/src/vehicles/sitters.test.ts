import { describe, expect, it } from 'vitest';
import { onSeat, sittersGeometry, sittingFigure, SITS, whoSits, type OnWay } from './sitters.ts';

const seats = Array.from({ length: 32 }, (_, i) => i);
const drives = (leg: number, o: Partial<OnWay> = {}): OnWay => ({ leg, stay: -1, starts: false, ends: false, ...o });
const key = (l: [number, number][]) => l.map((x) => x.join(':'));

describe('who sits in a bus', () => {
    it('is about a third of its seats, for some stops each', () => {
        let sat = 0, changed = 0, n = 0;
        for (let bus = 0; bus < 40; bus++) for (let leg = 1; leg < 12; leg++) {
            const now = key(whoSits(seats, bus / 40, drives(leg))), before = new Set(key(whoSits(seats, bus / 40, drives(leg - 1))));
            sat += now.length; n++;
            changed += now.filter((k) => !before.has(k)).length;
        }
        expect(sat / n / seats.length).toBeGreaterThan(0.24);
        expect(sat / n / seats.length).toBeLessThan(0.36);
        expect(changed / n).toBeGreaterThan(1);     // some get on at a stop…
        expect(changed / sat).toBeLessThan(0.45);   // …and most stay on
    });
    it('changes at the stop: off first, then on one by one, and nobody after the doors have shut', () => {
        for (let bus = 0; bus < 20; bus++) for (let leg = 0; leg < 8; leg++) {
            const seed = bus / 20, before = key(whoSits(seats, seed, drives(leg))), after = key(whoSits(seats, seed, drives(leg + 1)));
            const mid = key(whoSits(seats, seed, drives(leg, { stay: 0.3 })));
            expect(mid).toEqual(before.filter((k) => after.includes(k)));
            let was = before.length;
            for (let stay = 0; stay < 0.3; stay += 0.03) { const l = key(whoSits(seats, seed, drives(leg, { stay }))); expect(l.length).toBeLessThanOrEqual(was); was = l.length; for (const k of l) expect(before).toContain(k); }
            was = mid.length;
            for (let stay = 0.3; stay <= 1; stay += 0.05) { const l = key(whoSits(seats, seed, drives(leg, { stay }))); expect(l.length).toBeGreaterThanOrEqual(was); was = l.length; }
            expect(key(whoSits(seats, seed, drives(leg, { stay: 1 })))).toEqual(after);
        }
    });
    it('is nobody before the first stop and after the last', () => {
        expect(whoSits(seats, 0.4, drives(0, { starts: true }))).toEqual([]);
        expect(whoSits(seats, 0.4, drives(0, { starts: true, stay: 1 }))).toEqual(whoSits(seats, 0.4, drives(1)));
        expect(whoSits(seats, 0.4, drives(9, { ends: true, stay: 0.3 }))).toEqual([]);
        expect(onSeat(0.4, 3, 5)).toBe(onSeat(0.4, 3, 5));
    });
});

describe('how they sit', () => {
    it('is a figure of few triangles, its seat at the height it sits', () => {
        const g = sittingFigure(5), n = g.attributes.position!.count / 3;
        g.computeBoundingBox();
        const b = g.boundingBox!;
        expect(n).toBeLessThan(480);
        expect(b.max.y - b.min.y).toBeLessThan(1.65);
        expect(SITS).toBeGreaterThan(b.min.y);
        expect(b.min.z).toBeLessThan(-0.3);          // the feet, out in front
        expect(b.max.z).toBeLessThan(0.23);
    });
    it('is one geometry for them all', () => {
        const one = sittingFigure(3).attributes.position!.count, g = sittersGeometry([{ x: 1, y: 0.4, z: -2, look: 3 }, { x: -1, y: 0.4, z: 2, look: 3 }]);
        expect(g.attributes.position!.count).toBe(2 * one);
        expect(g.attributes.aKind!.count).toBe(2 * one);
        expect(sittersGeometry([]).attributes.position!.count).toBe(0);
    });
});
