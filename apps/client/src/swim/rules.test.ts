import { expect, it } from 'vitest';
import { COLD, DEEP, FLOAT, REACH, STAND, buoyancy, drag, entrySpeed, pull, strokePhase, inWater, isSwim, swims, wadePace, waterTemp, within } from './rules.ts';

it('swims from the chest, and stands again a little shallower', () => {
    expect(swims(false, DEEP - 0.01, 1)).toBe(false);
    expect(swims(false, DEEP + 0.01, DEEP)).toBe(true);
    expect(swims(false, 2, 0.1)).toBe(false);     // on a jetty or just over the surface
    expect(swims(true, STAND + 0.05, 1)).toBe(true);
    expect(swims(true, STAND, 1)).toBe(false);
    expect(wadePace(0)).toBe(1);
    expect(wadePace(DEEP)).toBe(0.5);
});

it('is warm in summer and cold from mid-October to early May', () => {
    for (const d of ['2026-06-06', '2026-07-24', '2026-09-20', '2026-05-15']) expect(waterTemp(d), d).toBeGreaterThan(COLD);
    for (const d of ['2026-10-25', '2026-12-22', '2027-01-15', '2026-04-20']) expect(waterTemp(d), d).toBeLessThan(COLD);
    expect(waterTemp('2027-01-22')).toBeGreaterThan(1);
});

it('comes up to float whatever way one went in', () => {
    for (const v0 of [-9, 0, 3]) {
        let y = 0, v = v0, low = 0;
        for (let i = 0; i < 60 * 6; i++) { v = buoyancy(v, y, -FLOAT, 1 / 60); y += v / 60; low = Math.min(low, y); }
        expect(y).toBeCloseTo(-FLOAT, 1);
        expect(low).toBeGreaterThan(-3.2);
    }
});

it('goes no farther out than one may, but along and back', () => {
    const shore = [0, 0] as const;
    expect(within(10, 0, 2, 0, shore)).toEqual([2, 0]);
    expect(within(REACH, 0, 2, 1, shore)).toEqual([0, 1]);
    expect(within(REACH, 0, -2, 1, shore)).toEqual([-2, 1]);
    expect(within(REACH, 0, 2, 0, null)).toEqual([2, 0]);
});

it('tells who is in the water', () => {
    expect(['swim', 'swim-float', 'swim-under'].every(inWater)).toBe(true);
    expect(inWater('swim-dive') || isSwim('walk')).toBe(false);
});

const low = (fall: number) => {
    let v = -fall, y = -0.3, bottom = y;
    for (let i = 0; i < 180; i++) {
        v = buoyancy(v, y, -FLOAT, 1 / 60);
        y += v / 60;
        bottom = Math.min(bottom, y);
    }
    return bottom;
};

it('a harder entry goes deeper, a stroke accelerates through the pull and drag grows at speed', () => {
    expect(entrySpeed(-5, 6)).toBeGreaterThan(entrySpeed(-5, 0));
    expect(low(11)).toBeLessThan(low(4) - 0.3);
    expect(drag(3)).toBeGreaterThan(drag(1));
    expect(pull(1.7, 1, strokePhase(0.35))).toBeGreaterThan(pull(1.7, 1, strokePhase(1.05)));
    expect(strokePhase(140.35)).toBeCloseTo(strokePhase(0.35));
});

it('a player’s stroke timing repeats for that ID, with a different pull for a neighbour', () => {
    const phase = strokePhase(125, 23);
    expect(strokePhase(126.4, 23)).toBeCloseTo(phase);
    expect(Math.abs(pull(1.7, 1, phase) - pull(1.7, 1, strokePhase(125, 24)))).toBeGreaterThan(0.1);
});
