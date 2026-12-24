import { describe, expect, it } from 'vitest';
import { anew, BOOK, closeBy, doing, isClose, KEPT, keptClose, onSeat, PHONE, sittersGeometry, sittingClose, sittingFigure, SITS, whoSits, type OnWay } from './sitters.ts';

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
    it('is from close by the townsfolk\'s own figure, that keeps to its seat', () => {
        const does = [0, 0, 0];
        for (let who = 0; who < 400; who++) does[doing(who)]!++;
        expect(does[PHONE]!).toBeGreaterThan(80); expect(does[BOOK]!).toBeGreaterThan(20); expect(does[0]!).toBeGreaterThan(130);
        let all = 0;
        for (let who = 0; who < 72; who++) {
            const g = sittingClose(who), n = g.attributes.position!.count / 3;
            g.computeBoundingBox();
            const b = g.boundingBox!;
            all += n;
            expect(n).toBeLessThan(1400);
            expect(Math.max(b.max.x, -b.min.x), `${who}`).toBeLessThan(0.29);   // (half a seat is some 0.24: shoulders may touch, no hand goes through a wall)
            expect(b.max.y).toBeLessThan(1.65); expect(b.max.z).toBeLessThan(0.3);
            expect(b.min.y).toBeGreaterThan(0.1); expect(b.min.z).toBeGreaterThan(-0.6);
        }
        expect(all / 72).toBeLessThan(950);
    });
    it('is made one a picture when somebody comes near, and only then shown', () => {
        const who = [5001, 5002, 5003];
        let asked = 0;
        while (!closeBy(who)) asked++;
        expect(asked).toBeLessThanOrEqual(3);
        expect(closeBy(who)).toBe(true);
        expect(isClose(3, false)).toBe(true); expect(isClose(20, true)).toBe(false);
        const d = 7.5;
        expect(isClose(d, true)).toBe(true); expect(isClose(d, false)).toBe(false);   // (not back and forth on the line)
    });
    it('keeps no more figures than those who sit in what is near', () => {
        // a long ride: thirty others in it at every stop, and a second vehicle beside it now and then
        for (let stop = 0; stop < 12; stop++) {
            const here = Array.from({ length: 30 }, (_, i) => stop * 41 + i * 7), beside = Array.from({ length: 18 }, (_, i) => stop * 53 + i * 11 + 3);
            for (let k = 0; !closeBy(here); k++) expect(k).toBeLessThan(31);
            expect(keptClose()).toBeLessThanOrEqual(KEPT);
            if (stop % 3 === 0) for (let k = 0; !closeBy(beside); k++) expect(k).toBeLessThan(19);
            expect(keptClose()).toBeLessThanOrEqual(KEPT);
        }
    });
    it('comes to an end for two cars side by side, with more people than are kept', () => {
        for (let ride = 0; ride < 5; ride++) {
            const cars = [0, 1].map((c) => ({ s: { who: '-', close: false }, who: Array.from({ length: 32 }, (_, i) => ride * 401 + c * 97 + i * 5) }));
            let pictures = 0;
            while (cars.some((c) => !c.s.close)) { for (const c of cars) anew(c.s, c.who, c.who.join(), 2); expect(++pictures).toBeLessThan(70); }
            for (let k = 0; k < 20; k++) for (const c of cars) expect(anew(c.s, c.who, c.who.join(), 2)).toBe(false);
            expect(keptClose()).toBeLessThanOrEqual(KEPT);
        }
    });
    it('changes when all are made, and shows those it has till then', () => {
        const s = { who: '-', close: false }, pictures = (who: number[], away: number, n: number) => Array.from({ length: n }, () => anew(s, who, who.join(), away));
        expect(pictures([9001, 9002, 9003], 30, 3)).toEqual([true, false, false]);     // from afar, at once
        expect(s.close).toBe(false);
        const near = pictures([9001, 9002, 9003], 2, 6);
        expect(near.filter(Boolean).length).toBe(1); expect(near[0]).toBe(false); expect(s.close).toBe(true);
        const next = pictures([9001, 9004], 2, 4);
        expect(next.filter(Boolean).length).toBe(1); expect(s).toEqual({ who: '9001,9004', close: true });   // (never back to those from afar)
        // others have taken their place meanwhile: nothing is made anew while nobody gets on or off
        for (let i = 0; i < 90; i++) sittingClose(i * 13);
        expect(pictures([9001, 9004], 2, 3)).toEqual([false, false, false]);
        expect(pictures([9001, 9004], 30, 2)).toEqual([true, false]); expect(s.close).toBe(false);
    });
    it('is one geometry for them all', () => {
        const one = sittingFigure(3).attributes.position!.count, g = sittersGeometry([{ x: 1, y: 0.4, z: -2, look: 3 }, { x: -1, y: 0.4, z: 2, look: 3 }]);
        expect(g.attributes.position!.count).toBe(2 * one);
        expect(g.attributes.aKind!.count).toBe(2 * one);
        expect(sittersGeometry([]).attributes.position!.count).toBe(0);
    });
});
