import { expect, it } from 'vitest';
import { rng } from '../world/nature/rand.ts';
import { burnerSound, BURNER_EAR, burning, creak, windAloft } from './sound.ts';
import { COUNT } from './company.ts';

it('roars over one\'s head, and is fainter and duller from the balloons round about', () => {
    const own = burnerSound(2, 1), near = burnerSound(150, 1), far = burnerSound(400, 1);
    expect(own.gain).toBeGreaterThan(0.35); expect(own.gain).toBeLessThan(0.45);
    expect(near.gain).toBeLessThan(own.gain * 0.6); expect(far.gain).toBeLessThan(near.gain * 0.4);
    expect(far.bright).toBeLessThan(near.bright); expect(near.bright).toBeLessThan(own.bright);
    expect(burnerSound(BURNER_EAR, 1).gain).toBe(0); expect(burnerSound(2, 0).gain).toBe(0);
});

it('hears the three nearest that burn', () => {
    const at = new Float32Array(COUNT * 6), who: number[] = [], far: number[] = [];
    const put = (i: number, x: number, fire: number, size = 1) => at.set([x, 0, 0, size, 0, fire], i * 6);
    put(3, 500, 1); put(9, 200, 1); put(12, 90, 0); put(20, 300, 1); put(21, 100, 0.8); put(22, 50, 1, 0); put(23, 700, 1);
    expect(burning(at, 0, 0, 0, who, far)).toBe(3);
    expect(who.slice(0, 3)).toEqual([21, 9, 20]);
    expect(burning(at, 9000, 0, 0, who, far)).toBe(0);
});

it('creaks shortly and softly, never twice the same; the wind grows as it climbs', () => {
    const r = rng(5), a = creak(r), b = creak(r);
    expect(a).not.toEqual(b);
    for (const c of [a, b, creak(r), creak(r)]) { expect(c.length).toBeLessThan(22); expect(c.at(-1)!.t).toBeLessThan(1.1); expect(c.every((g) => g.f > 250 && g.f < 1300 && g.g < 1.4)).toBe(true); }
    expect(windAloft(0)).toBe(0); expect(windAloft(120)).toBeGreaterThan(windAloft(30)); expect(windAloft(500)).toBeLessThan(0.5);
});
