import { expect, it } from 'vitest';
import { DEEP, lakeDepth } from './lake.ts';
import { amplitude, SWELLS, WAVE_PERIOD, waveAt } from './waves.ts';

it('gives the tangent to the moving surface, including across the clock wrap', () => {
    const x = -432.5, z = -2029.8, t = WAVE_PERIOD * 14000000, e = 0.0001;
    const out = { dx: 0, dz: 0 };
    const h = waveAt(x, z, t, 8, DEEP, out);
    const at = (u: number, v: number) => waveAt(u, v, t, 8, DEEP);
    expect(out.dx).toBeCloseTo((at(x + e, z) - at(x - e, z)) / (2 * e), 6);
    expect(out.dz).toBeCloseTo((at(x, z + e) - at(x, z - e)) / (2 * e), 6);
    expect(h).toBeCloseTo(waveAt(x, z, t - e, 8, DEEP), 3);
    expect(h).toBeCloseTo(waveAt(x, z, t + e, 8, DEEP), 3);
});

it('keeps pools flat, ponds sheltered and a calm lake nearly still', () => {
    const peak = (wind: number, depth: number) => {
        let high = 0;
        for (let i = 0; i < 1000; i++) high = Math.max(high, Math.abs(waveAt(1200, -4000, i / 10, wind, depth)));
        return high;
    };
    expect(peak(14, 0)).toBe(0);
    expect(peak(14, lakeDepth(6))).toBeLessThan(0.015);
    expect(peak(0, DEEP)).toBeLessThan(0.007);
    expect(peak(12, DEEP)).toBeGreaterThan(0.18);
    expect(peak(50, DEEP)).toBeLessThanOrEqual(0.26);
});

it('turns the energy with the wind without moving the phase grid', () => {
    for (let i = 0; i < 360; i++) {
        const a = i * Math.PI / 180;
        const wind = { x: Math.cos(a), z: Math.sin(a) };
        let sum = 0;
        for (const w of SWELLS) {
            const h = amplitude(w, wind);
            if (w.x * wind.x + w.z * wind.z <= 0) expect(h).toBe(0);
            sum += h;
        }
        expect(sum).toBeCloseTo(0.26, 10);
    }
});
