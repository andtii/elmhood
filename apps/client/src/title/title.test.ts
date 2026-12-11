import { describe, expect, it } from 'vitest';
import { checkName } from '@elmhood/protocol';
import { BASE, palette, skySpot, titleSky, weatherWord } from './sky.ts';
import { FUN_NAMES, funName } from './names.ts';

const fair = { cloudCover: 0.2, fog: 0, snowCover: 0, snowfall: 0, rain: 0 };
const HEX = /^#[0-9a-f]{6}$/;

describe('the title sky', () => {
    it('is a bright day at noon and dark with stars at midnight', () => {
        const noon = titleSky({ ...fair, sunElevation: 50, daylight: 1 });
        const night = titleSky({ ...fair, sunElevation: -40, daylight: 0 });
        expect(noon.night).toBe(0);
        expect(noon.glow).toBe(0);
        expect(night.night).toBeGreaterThan(0.7);
        expect(night.glow).toBe(1);
        const lum = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
        expect(lum(noon.top)).toBeGreaterThan(lum(night.top) * 2);
        for (const s of [noon, night]) for (const c of [s.top, s.mid, s.low]) expect(c).toMatch(HEX);
    });
    it('paints every colour of the town, lit windows at night', () => {
        const night = palette(titleSky({ ...fair, sunElevation: -40, daylight: 0 }));
        const noon = palette(titleSky({ ...fair, cloudCover: 0, sunElevation: 50, daylight: 1 }));
        for (const k of Object.keys(BASE)) expect(night[`--c-${k}`]).toMatch(HEX);
        expect(noon['--c-red']).toBe(BASE.red.toLowerCase());
        expect(night['--c-win']).toBe('#ffb85c');
    });
    it('greys over and whitens the roofs in snow', () => {
        const snow = titleSky({ ...fair, cloudCover: 1, snowfall: 0.5, snowCover: 0.1, sunElevation: 5, daylight: 0.6 });
        expect(snow.grey).toBeGreaterThan(0.8);
        expect(snow.snow).toBeGreaterThanOrEqual(0.5);
        expect(weatherWord({ ...fair, cloudCover: 1, snowfall: 0.5, sunElevation: 5, daylight: 0.6, airTemperature: -2 })).toBe('snöfall');
    });
    it('puts the sun in the south at the top and the east on the left', () => {
        const south = skySpot(40, 180), east = skySpot(5, 100);
        expect(south.x).toBe(50);
        expect(east.x).toBeLessThan(10);
        expect(east.y).toBeGreaterThan(south.y);
    });
});

describe('made-up names', () => {
    it('all pass the name rules', () => {
        for (const n of FUN_NAMES) expect(checkName(n), n).toMatchObject({ ok: true, name: n });
    });
    it('a second press gives another one', () => {
        let i = 0;
        const r = () => [0, 0, 0.5][i++ % 3];
        expect(funName(r, FUN_NAMES[0])).not.toBe(FUN_NAMES[0]);
    });
});
