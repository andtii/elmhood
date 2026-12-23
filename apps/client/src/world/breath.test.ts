// Breath in the cold: only when it is cold, in time with how hard one works, a small cloud that goes forward, spreads and is gone.
import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { Breath, breathAt, breatheOn, LASTS, muzzleOf, newLungs, pastLens } from './breath.ts';
import { deerHead } from '../wildlife/model.ts';

const puffsIn = (speed: number, s: number) => { const l = newLungs(); let n = 0; for (let t = 0; t < s; t += 1 / 60) if (breatheOn(l, 1 / 60, speed) >= 0) n++; return n; };
const inAir = (b: Breath, dt: number) => { const out: number[][] = []; b.flush(dt, (...p) => out.push(p)); return out; };

describe('breath', () => {
    it('is seen in the cold alone, the colder the more', () => {
        expect([breathAt(15), breathAt(7), breathAt(-4), breathAt(-20)]).toEqual([0, 0, 1, 1]);
        expect(breathAt(0)).toBeGreaterThan(breathAt(4));
    });

    it('comes quicker at a run', () => {
        expect(puffsIn(0, 60)).toBeGreaterThan(60);
        expect(puffsIn(5, 60)).toBeGreaterThan(2 * puffsIn(0, 60));
    });

    it('goes out before the mouth, spreads, thins and is gone; nobody else sees any while it is warm or indoors', () => {
        const b = new Breath(), l = newLungs(0.999), one = () => b.breathe(l, 1 / 60, 0, 0, 1.4, 0, 0, -1, 1);
        one();
        expect(inAir(b, 0.1)).toEqual([]);
        b.now = 1;
        l.at = 0.999; l.out = 9;
        one();
        const near = inAir(b, 0.2)[0]!, later = inAir(b, 0.8)[0]!;
        expect(near[2]).toBeLessThan(-0.2);   // (clear of the face)
        expect(later[2]).toBeLessThan(near[2]!);
        expect(later[3]).toBeGreaterThan(near[3]!);
        expect(later[4]).toBeLessThan(near[4]!);
        expect(inAir(b, LASTS)).toEqual([]);
        b.hidden = () => true;
        l.at = 0.999; l.out = 9;
        one();
        expect(inAir(b, 0.1)).toEqual([]);
    });

    it("of one's own is a little smaller, fainter, lower, aside and sooner gone, and nobody's is before the lens", () => {
        const me = new Group(), one = (whose: Group) => {
            const b = new Breath(), l = newLungs();
            b.now = 1; b.mine = me; l.at = 0.999; l.out = 9;
            b.breathe(l, 1 / 60, 0, 0, 1.4, 0, 0, -1, 1, whose);
            return { at: inAir(b, 0.4)[0]!, late: inAir(b, LASTS * 0.85 - 0.4) };
        };
        const own = one(me), other = one(new Group());
        expect(own.at[3]!).toBeLessThan(0.95 * other.at[3]!);
        expect(own.at[4]!).toBeLessThan(0.8 * other.at[4]!);
        expect(own.at[1]!).toBeLessThan(other.at[1]! - 0.04);
        expect(Math.abs(own.at[0]!)).toBeGreaterThan(0.1);
        expect([own.late.length, other.late.length]).toEqual([0, 1]);
        expect([pastLens(0.1), pastLens(0.5), pastLens(1.3), pastLens(4)]).toEqual([0, 0, 1, 1]);
    });

    it("comes out of an animal's muzzle, the foremost of its head", () => {
        const m = muzzleOf(deerHead());
        expect(m.z).toBeLessThan(-0.1);
        expect(m.big).toBeGreaterThan(0.2);
        expect(m.big).toBeLessThan(1.6);
    });
});
