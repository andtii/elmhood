// When a bus makes which sound (soundRules.ts).
import { describe, expect, it } from 'vitest';
import { announcement, blinkSide, blinking, busEvents, IDLE, revs, TOP, type BusState } from './soundRules.ts';

describe('the engine', () => {
    it('idles standing, revs up through each gear and shifts down the revs, and cruises in the top gear', () => {
        expect(revs(0, 0).rpm).toBe(IDLE);
        let last = revs(0.5, 0.5);
        let shifts = 0;
        for (let v = 0.5; v < 20.9; v += 0.1) {
            const r = revs(v, 0.5);
            expect(r.rpm).toBeGreaterThanOrEqual(IDLE);
            expect(r.rpm).toBeLessThanOrEqual(TOP);
            if (r.gear !== last.gear) { shifts++; expect(r.rpm).toBeLessThan(last.rpm); }
            last = r;
        }
        expect(shifts).toBe(3);
        expect(revs(10, 1).load).toBeGreaterThan(revs(10, 0).load);
        expect(revs(10, -1).load).toBe(0);
    });
});

describe('a stop', () => {
    const at = (v: number, standing: boolean, open: number, t: number): BusState => ({ v, standing, open, yaw: 0, t });
    it('squeals, lets out air and kneels as it stops; opens; chimes, closes and rises; leaves', () => {
        const seq = [at(5, false, 0, 0), at(1.2, false, 0, 1), at(0, true, 0, 2), at(0, true, 0.3, 3), at(0, true, 1, 4), at(0, true, 1, 20), at(0, false, 0.6, 21), at(2, false, 0, 23)];
        const all = seq.slice(1).flatMap((b, i) => busEvents(seq[i]!, b));
        expect(all).toEqual(['squeal', 'air', 'kneel', 'open', 'chime', 'close', 'rise', 'leave']);
    });
    it('makes no sound driving on, nor standing on', () => {
        expect(busEvents(at(10, false, 0, 0), at(11, false, 0, 1))).toEqual([]);
        expect(busEvents(at(0, true, 1, 0), at(0, true, 1, 1))).toEqual([]);
    });
});

describe('the indicator and the voice', () => {
    it('blinks left pulling out, and the way it turns at a junction', () => {
        expect(blinking(1, 2, 0)).toBe(true);
        expect(blinkSide(1, 0.5)).toBe(-1);
        expect(blinking(20, 12, 0)).toBe(false);
        expect(blinking(20, 4, 0.3)).toBe(true);
        expect(blinkSide(20, 0.3)).toBe(-1);
        expect(blinkSide(20, -0.3)).toBe(1);
        expect(blinking(20, 4, 0.02)).toBe(false);
    });
    it('says the next stop, and nothing at the end', () => {
        expect(announcement('Nästa: Stortorget')).toBe('Nästa hållplats: Stortorget');
        expect(announcement('Nästa: Älmhult station · Slutstation')).toBe('Nästa hållplats: Älmhult station');
        expect(announcement('Ljungby')).toBe('');
    });
});
