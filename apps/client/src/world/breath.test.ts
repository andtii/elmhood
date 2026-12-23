// Breath in the cold: only when it is cold, in time with how hard one works, a small cloud that goes forward, spreads and is gone.
import { describe, expect, it } from 'vitest';
import { Breath, breathAt, breatheOn, LASTS, muzzleOf, newLungs } from './breath.ts';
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

    it("comes out of an animal's muzzle, the foremost of its head", () => {
        const m = muzzleOf(deerHead());
        expect(m.z).toBeLessThan(-0.1);
        expect(m.big).toBeGreaterThan(0.2);
        expect(m.big).toBeLessThan(1.6);
    });
});
