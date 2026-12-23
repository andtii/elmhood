import { describe, expect, it } from 'vitest';
import { CLOUD_SIZE, cloudPixels } from '../world/ground/pixels.ts';
import { Light, lightAt } from './light.ts';
import { Passing, cloudIn } from './passing.ts';

const c = { data: cloudPixels(), width: CLOUD_SIZE }, sun = { x: 0.3, y: 0.75, z: 0.59 };
const drift = (s: number) => ({ x: (s * 0.00045) % 1, y: (-s * 0.0003) % 1 });
/** A day of 5 hours, every 10 s: the share of it with a cloud before the sun, and how often one comes. */
function day(cloud: number) {
    let under = 0, came = 0, was = false;
    for (let s = 0; s < 18000; s += 10) {
        const is = cloudIn(c, sun, drift(s), cloud, 0) > 0.5;
        if (is) under++;
        if (is && !was) came++;
        was = is;
    }
    return { share: under / 1800, came };
}

describe('clouds before the sun', () => {
    it('come as often as there are clouds', () => {
        const few = day(0.2), some = day(0.4), many = day(0.75);
        expect(cloudIn(c, sun, drift(0), 0, 0)).toBe(0);
        expect(few.share).toBeLessThan(some.share); expect(some.share).toBeLessThan(many.share);
        expect(some.share).toBeGreaterThan(0.1); expect(some.share).toBeLessThan(0.7);
        // minutes, not seconds: no flicker
        expect(some.came).toBeLessThan(18000 / 60);
    });
    it('dim the light softly, never at a blow, and nothing before the picture has come', () => {
        const p = new Passing();
        let was = p.step(0.1, c, sun, drift(0), 0.45, 0);
        for (let s = 0.1; s < 3000; s += 0.1) { const k = p.step(0.1, c, sun, drift(s), 0.45, 0); expect(Math.abs(k - was)).toBeLessThan(0.045); was = k; }
        expect(new Passing().step(0.1, { data: [128, 128, 128, 128], width: 1 }, sun, drift(0), 0.5, 0)).toBe(0);
    });
    it('take more than half of the sun and leave the shade as light as it was', () => {
        const q = { sun: 45, moon: -20, moonLit: 0, cloud: 0.4, fog: 0, rain: 0, snowfall: 0, snowCover: 0, dark: 0 };
        const a = lightAt({ ...q, before: 0 }, new Light()), b = lightAt({ ...q, before: 1 }, new Light());
        expect(b.keyIntensity / a.keyIntensity).toBeCloseTo(0.38);
        expect(b.shadow).toBeLessThan(0.4); expect(b.envIntensity).toBeGreaterThan(a.envIntensity);
        // a grey sky has no sun to go before, nor has the night
        expect(lightAt({ ...q, cloud: 1, before: 1 }, new Light()).keyIntensity).toBeCloseTo(lightAt({ ...q, cloud: 1, before: 0 }, new Light()).keyIntensity);
        expect(lightAt({ ...q, sun: -30, before: 1 }, new Light()).envIntensity).toBe(lightAt({ ...q, sun: -30, before: 0 }, new Light()).envIntensity);
    });
});
