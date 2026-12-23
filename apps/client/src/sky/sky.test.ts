import { describe, expect, it } from 'vitest';
import { DataUtils, ShaderChunk } from 'three';
import type { ForecastData, WeatherReply } from '@elmhood/protocol';
import { daylightOf, moonAt, sunAt } from './sun.ts';
import { environment, parseOverrides, shownTime, updateEnvironment } from './environment.ts';
import { EyesInDark, half, lampFalloff, lampsRound, platformLamps, splat, type Lamp } from './lamps.ts';
import { BakedLook, Light, lightAt, litShare, inCellar, type LightIn } from './light.ts';
import { seasonOf } from './season.ts';
import { asIn, fairWeather, falls, fogOf, weatherFrom, weatherOverride, windVector } from './weather.ts';

const at = (s: string) => Date.parse(s);

describe('the sun over Älmhult', () => {
    // sunrise and sunset from the almanac (timeanddate.com's method), good to a few minutes
    const rises = (day: string, from: number, to: number) => {
        let prev = sunAt(at(day) + from * 60_000).elevation;
        for (let m = from + 1; m <= to; m++) {
            const h = sunAt(at(day) + m * 60_000).elevation;
            if (prev < -0.27 !== h < -0.27) return m;      // its upper edge on the horizon
            prev = h;
        }
        return NaN;
    };
    it('sets at half past three in December and at ten in June', () => {
        // 15:33 CET on 21 December, 21:59 CEST on 21 June (UTC minutes), give or take ten minutes
        expect(Math.abs(rises('2026-12-21T00:00Z', 12 * 60, 18 * 60) - (14 * 60 + 33))).toBeLessThan(10);
        expect(Math.abs(rises('2026-12-21T00:00Z', 5 * 60, 10 * 60) - (7 * 60 + 30))).toBeLessThan(10);
        expect(Math.abs(rises('2026-06-21T00:00Z', 15 * 60, 23 * 60) - (19 * 60 + 53))).toBeLessThan(10);
    });
    it('stands 57 degrees up in the south at midsummer noon and 10 at midwinter', () => {
        const j = sunAt(at('2026-06-21T11:05Z')), d = sunAt(at('2026-12-21T11:02Z'));
        expect(j.elevation).toBeCloseTo(56.9, 0);
        expect(d.elevation).toBeCloseTo(10.1, 0);
        expect(Math.abs(j.azimuth - 180)).toBeLessThan(3);
        expect(sunAt(at('2026-06-21T05:00Z')).azimuth).toBeLessThan(100);      // in the east in the morning
        expect(sunAt(at('2026-06-21T17:00Z')).azimuth).toBeGreaterThan(260);   // in the west in the evening
    });
    it('fades daylight through dusk', () => {
        expect(daylightOf(-8)).toBe(0);
        expect(daylightOf(10)).toBe(1);
        expect(daylightOf(0)).toBeCloseTo(0.5);
    });
});

describe('the moon', () => {
    it('is full and new when it should be', () => {
        expect(moonAt(at('2026-01-03T10:03Z')).lit).toBeGreaterThan(0.98);   // full moon
        expect(moonAt(at('2026-01-18T19:52Z')).lit).toBeLessThan(0.02);      // new moon
        expect(moonAt(at('2026-12-24T01:28Z')).lit).toBeGreaterThan(0.98);   // full moon
    });
});

describe('the URL overrides', () => {
    const p = (q: string) => parseOverrides(new URLSearchParams(q));
    it('read a time, a date and a weather, and ignore anything else', () => {
        expect(p('time=16.5&date=2026-06-21')).toMatchObject({ hour: 16.5, date: '2026-06-21' });
        expect(p('time=16:30').hour).toBe(16.5);
        expect(p('weather=snow').weather?.snowCover).toBe(1);
        for (const q of ['', 'time=&date=&weather=', 'time=24', 'time=x', 'date=2026-02-30', 'date=today', 'weather=frogs', 'time=-1'])
            expect(p(q)).toEqual({ hour: null, date: null, weather: null, noClouds: false });
        expect(p('clouds=off').noClouds).toBe(true);
    });
    it('show that Swedish hour on that day, summer time or not', () => {
        const now = at('2026-12-10T08:15Z');
        expect(shownTime(now, p(''))).toBe(now);
        expect(shownTime(now, p('time=16.5'))).toBe(at('2026-12-10T15:30Z'));
        expect(shownTime(now, p('time=12&date=2026-06-21'))).toBe(at('2026-06-21T10:00Z'));
        expect(shownTime(now, p('date=2026-12-24'))).toBe(at('2026-12-24T08:15Z'));
    });
});

const row = (h: number, d: Partial<ForecastData> = {}) => ({ time: new Date(at('2026-12-10T00:00Z') + h * 3_600_000).toISOString(), data: { air_temperature: 2, symbol_code: 6, wind_speed: 3, cloud_area_fraction: 8, precipitation_amount_mean: 0, precipitation_frozen_part: -9, visibility_in_air: 30, ...d } });
const hours = (n: number, d: (h: number) => Partial<ForecastData>): WeatherReply => ({ timeSeries: Array.from({ length: n }, (_, h) => row(h, d(h))) });
const T = (h: number) => at('2026-12-10T00:00Z') + h * 3_600_000;

describe('the weather', () => {
    it('moves from hour to hour', () => {
        const w = weatherFrom(hours(6, (h) => ({ air_temperature: h, wind_from_direction: h < 3 ? 350 : 10 })), T(2.5))!;
        expect(w.airTemperature).toBeCloseTo(2.5);
        expect(w.windDirection).toBeCloseTo(0);      // the short way, through north
        expect(w).toMatchObject({ cloudCover: 1, rain: 0, snowfall: 0, wetness: 0, snowCover: 0, fog: 0 });
        expect(weatherFrom({ timeSeries: [] }, T(1))).toBeNull();
        expect(weatherFrom(hours(3, () => ({})), T(30))).toBeNull();
    });
    it('rains, and the ground stays wet for a while after', () => {
        // the rain falls in the hour up to 03:00
        const r = hours(12, (h) => (h === 3 ? { precipitation_amount_mean: 1.2, precipitation_frozen_part: 0, symbol_code: 19 } : {}));
        const rain = weatherFrom(r, T(2.5))!, after = weatherFrom(r, T(3.3))!, later = weatherFrom(r, T(11))!;
        expect(rain.rain).toBeGreaterThan(0.4);
        expect(rain.snowfall).toBe(0);
        expect(after.rain).toBe(0);
        expect(after.wetness).toBeGreaterThan(0.5);
        expect(later.wetness).toBeLessThan(0.1);
    });
    it('snows when it is cold, and the snow stays until it melts', () => {
        const r = hours(12, (h) => ({ air_temperature: -4, ...(h >= 2 && h < 8 ? { precipitation_amount_mean: 0.8, precipitation_frozen_part: 100, symbol_code: 26 } : {}) }));
        expect(weatherFrom(r, T(1.5))!).toMatchObject({ rain: 0, wetness: 0 });
        expect(weatherFrom(r, T(5))!.snowfall).toBeGreaterThan(0.4);
        expect(weatherFrom(r, T(11))!.snowCover).toBe(1);
        const warm = hours(24, () => ({ air_temperature: 6 }));
        warm.snow = { depth: 0.04, at: T(-1) };
        expect(weatherFrom(warm, T(0.1))!.snowCover).toBe(1);
        expect(weatherFrom(warm, T(20))!.snowCover).toBe(0);
    });
    it('is foggy when you cannot see', () => {
        expect(fogOf(0.1)).toBe(1);
        expect(fogOf(20)).toBe(0);
        expect(weatherFrom(hours(3, () => ({ visibility_in_air: 0.2 })), T(1))!.fog).toBeGreaterThan(0.8);
    });
    it('is what is measured just now, rather than what was forecast', () => {
        const r = hours(6, () => ({ air_temperature: 1 })), dry = { at: T(2), airTemperature: -5, falling: 0, frozen: 0, visibility: 20, grip: 0.45 };
        const w = weatherFrom({ ...r, measured: dry }, T(2.1))!;
        expect(w).toMatchObject({ airTemperature: -5, rain: 0, snowfall: 0 });
        expect(w.ice).toBeCloseTo(0.67, 1);
        expect(weatherFrom({ ...r, measured: { ...dry, falling: 1.5 } }, T(2.1))!.rain).toBeGreaterThan(0.5);
        expect(weatherFrom({ ...r, measured: { ...dry, falling: 1.5, frozen: 1 } }, T(2.1))!).toMatchObject({ rain: 0, wetness: 0 });
        // a wet road in the summer isn't icy, and nor is one nobody measured
        expect(weatherFrom({ ...r, measured: { ...dry, airTemperature: 15 } }, T(2.1))!.ice).toBe(0);
        expect(weatherFrom({ ...r, measured: { ...dry, grip: -1 } }, T(2.1))!.ice).toBe(0);
        // forecast rain that doesn't fall
        const rain = hours(6, () => ({ precipitation_amount_mean: 1.2, precipitation_frozen_part: 0, symbol_code: 19 }));
        expect(weatherFrom({ ...rain, measured: dry }, T(2.1))!.rain).toBe(0);
        // half an hour later it counts for less, after 45 minutes for nothing
        const half = weatherFrom({ ...r, measured: dry }, T(2.5))!.airTemperature;
        expect(half).toBeGreaterThan(-5);
        expect(half).toBeLessThan(1);
        expect(weatherFrom({ ...r, measured: dry }, T(2.8))!).toMatchObject({ airTemperature: 1, ice: 0 });
    });
    it('rains when the radar sees the rain over the town', () => {
        const M = 1 / 60;                             // a minute, in T's hours
        // a clear day; a shower comes at 02:20 and has gone at 02:40
        const r: WeatherReply = { ...hours(6, () => ({ symbol_code: 1, cloud_area_fraction: 0 })),
            radar: { at: T(2), steps: Array.from({ length: 24 }, (_, i) => ({ t: T(2 + i * 5 * M), mm: i >= 5 && i < 8 ? 2 : 0 })) } };
        const w = (min: number) => weatherFrom(r, T(2 + min * M))!;
        expect(w(0)).toMatchObject({ rain: 0, cloudCover: 0 });
        expect(w(10).rain).toBe(0);
        expect(w(10).cloudCover).toBeGreaterThan(w(5).cloudCover);      // the clouds come first
        expect(w(25).rain).toBeCloseTo(0.71, 1);
        expect(w(25).cloudCover).toBeGreaterThan(0.8);
        expect(w(45)).toMatchObject({ rain: 0, snowfall: 0 });
        expect(w(45).wetness).toBeGreaterThan(0.4);                      // and leave the ground wet
        // below freezing it is snow
        const cold = weatherFrom({ ...r, timeSeries: hours(6, () => ({ symbol_code: 1, air_temperature: -3 })).timeSeries }, T(2.5))!;
        expect(cold).toMatchObject({ rain: 0, wetness: 0 });
        expect(cold.snowfall).toBeGreaterThan(0.5);
        // what is forecast but not seen doesn't fall; drizzle the radar misses does when the station measures it
        const wet = hours(6, () => ({ precipitation_amount_mean: 1.2, precipitation_frozen_part: 0, symbol_code: 19 }));
        expect(weatherFrom({ ...wet, radar: r.radar }, T(2.1))!.rain).toBe(0);
        const drizzle = { at: T(2), airTemperature: 4, falling: 0.3, frozen: 0, visibility: 8, grip: 0.8 };
        expect(weatherFrom({ ...wet, radar: r.radar, measured: drizzle }, T(2.1))!.rain).toBeGreaterThan(0.2);
        // an hour old it says nothing any more
        expect(weatherFrom({ ...wet, radar: r.radar }, T(3.1))!.rain).toBe(weatherFrom(wet, T(3.1))!.rain);
    });
    it('knows rain from snow by the row, the symbol or the temperature', () => {
        expect(falls(row(0, { precipitation_amount_mean: 1, precipitation_frozen_part: 50 }).data)).toEqual({ mm: 1, frozen: 0.5 });
        expect(falls(row(0, { symbol_code: 16 }).data)).toEqual({ mm: 0.1, frozen: 1 });
        expect(falls(row(0, { precipitation_amount_mean: 0.5, air_temperature: -3 }).data)).toEqual({ mm: 0.5, frozen: 1 });
        expect(falls(row(0).data)).toEqual({ mm: 0, frozen: 0 });
    });
});

describe('the environment', () => {
    it('shown in another month is as warm as that month, else as it is', () => {
        const now = { ...fairWeather(12), airTemperature: -4, cloudCover: 0.9 };
        expect(asIn(now, 7, 12)).toEqual({ ...now, airTemperature: fairWeather(7).airTemperature });
        expect(asIn(now, 7, 12).airTemperature).toBeGreaterThan(14);
        expect(asIn(now, 12, 12)).toEqual(now);
    });
    it('has the hour, the date and the daylight of the moment', () => {
        updateEnvironment(0.016, at('2026-12-10T15:30Z'));
        expect(environment).toMatchObject({ now: at('2026-12-10T15:30Z'), hour: 16.5, date: '2026-12-10', weekday: 4, daylight: 0 });
        expect(environment.sunElevation).toBeLessThan(-6);
        updateEnvironment(0.016, at('2026-06-20T22:30Z'));
        expect(environment).toMatchObject({ hour: 0.5, date: '2026-06-21', weekday: 7 });
        for (const v of Object.values(environment)) expect(v).not.toBeNaN();
        for (const k of Object.keys(weatherOverride('snow')!)) expect(environment).toHaveProperty(k);
    });
});

describe('the light', () => {
    const q = (o: Partial<LightIn>): LightIn => ({ sun: 45, moon: -20, moonLit: 0, cloud: 0.1, fog: 0, rain: 0, snowfall: 0, snowCover: 0, dark: 0, before: 0, ...o });
    const light = (o: Partial<LightIn>) => lightAt(q(o), new Light());

    it('is the same in a cellar at noon and at midnight, and the day\'s own half way down is between', () => {
        const seen = (l: Light) => [l.keyIntensity, l.shadow, l.envIntensity, l.fillIntensity, l.night, l.fade, ...l.figures.toArray(), ...l.plants.toArray(), ...l.fillUp.toArray()];
        const noon = seen(inCellar(light({}), 1)), night = seen(inCellar(light({ sun: -40, moon: 40, moonLit: 1 }), 1));
        noon.forEach((v, i) => expect(v).toBeCloseTo(night[i]!, 5));
        expect(inCellar(light({}), 1)).toMatchObject({ keyIntensity: 0, envIntensity: 0, night: 1 });
        expect(inCellar(light({ sun: -20 }), 1).fade).toBe(0);
        const day = light({}), was = day.keyIntensity;
        expect(inCellar(day, 0.5).keyIntensity).toBeCloseTo(was / 2);
        expect(seen(inCellar(light({}), 0))).toEqual(seen(light({})));
    });
    it('is bright at noon, dark at night, and never jumps in between', () => {
        expect(light({})).toMatchObject({ night: 0, stars: 0, moonlight: false });
        expect(light({}).keyIntensity).toBeCloseTo(3.4, 1);
        expect(light({ sun: -20 })).toMatchObject({ night: 1, stars: 1, moonlight: true, keyIntensity: 0, shadow: 0 });
        let was = light({ sun: 60, moon: 30, moonLit: 1 });
        for (let h = 59.75; h > -30; h -= 0.25) {
            const l = light({ sun: h, moon: 30, moonLit: 1 });
            for (const k of ['keyIntensity', 'night', 'stars', 'envIntensity', 'fillIntensity', 'glowK'] as const) {
                expect(l[k]).toBeGreaterThanOrEqual(0);
                // (the sun itself may rise faster: a quarter of a degree takes it some two minutes)
                expect(Math.abs(l[k] - was[k]), `${k} at ${h}`).toBeLessThan(k === 'keyIntensity' ? 0.26 : 0.16);
            }
            // the sun hands over to the moon in the dark
            if (l.moonlight !== was.moonlight) expect(l.keyIntensity + was.keyIntensity).toBeLessThan(0.05);
            was = l;
        }
    });
    it('a low sun gives gold where it reaches: a wall in it has several times the shade\'s light, and shadows are clear', () => {
        for (const sun of [4, 6]) {
            const l = light({ sun });
            expect(l.keyIntensity / Math.PI, `at ${sun}`).toBeGreaterThan(2 * 0.52);   // (SHADE there: 0.51..0.52)
            expect(l.shadow, `at ${sun}`).toBeGreaterThan(0.8);
            expect(l.key.r).toBeGreaterThan(1.8 * l.key.b);
        }
        expect(light({ sun: 1 }).shadow).toBeLessThan(0.1);
        expect(light({ sun: 45 }).keyIntensity).toBeCloseTo(3.4);
    });
    it('neither the sun nor the moon comes through a closed sky, in rain, snow or fog', () => {
        for (const closed of [{ cloud: 1 }, { cloud: 1, rain: 0.7 }, { cloud: 0.5, rain: 0.5 }, { cloud: 0.9, snowfall: 0.6 }, { cloud: 1, fog: 0.85 }])
            for (let sun = -30; sun <= 57; sun += 1) expect(light({ ...closed, sun, moon: 40, moonLit: 1 }).keyIntensity, `${JSON.stringify(closed)} at ${sun}`).toBe(0);
        // it goes evenly as the clouds close
        let was = light({ sun: 10, cloud: 0.5 }).keyIntensity;
        for (let cloud = 0.51; cloud <= 1; cloud += 0.01) { const k = light({ sun: 10, cloud }).keyIntensity; expect(k).toBeLessThanOrEqual(was); expect(was - k).toBeLessThan(0.25); was = k; }
    });
    it('the dark takes some of the colours, the day none', () => {
        expect(light({ sun: 10 }).fade).toBe(0);
        expect(light({ sun: -20 }).fade).toBeCloseTo(0.4);
        for (let h = 10; h > -10; h -= 0.25) expect(light({ sun: h - 0.25 }).fade - light({ sun: h }).fade).toBeLessThan(0.05);
        // (after the tone mapping, and only what is dark: what a lamp lights keeps its colour)
        expect(ShaderChunk.tonemapping_fragment).toMatch(/toneMapping\( gl_FragColor\.rgb \)[\s\S]*uRain\.z \* \( 1\.0 - smoothstep\( 0\.02, 0\.2, grey \) \)/);
    });
    it('a full moon lights the night, clouds take it away', () => {
        expect(light({ sun: -30, moon: 40, moonLit: 1 }).keyIntensity).toBeGreaterThan(0.4);
        expect(light({ sun: -30, moon: 40, moonLit: 1, cloud: 1 }).keyIntensity).toBeLessThan(0.05 * light({ sun: -30, moon: 40, moonLit: 1 }).keyIntensity);
    });
    it('a June midnight, the sun nine degrees down, is pale in the north and has few stars; a January one is black', () => {
        const luma = (c: { r: number; g: number; b: number }) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
        const june = light({ sun: -9 }), january = light({ sun: -55 });
        expect(june.stars).toBeLessThan(0.3); expect(january.stars).toBe(1);
        expect(june.glowK).toBeGreaterThan(0.7); expect(january.glowK).toBe(0);
        expect(luma(june.glow)).toBeGreaterThan(3 * luma(june.horizon));
        expect(luma(june.horizon)).toBeGreaterThan(3 * luma(january.horizon));
        // (the lamps are lit all the same, and it is lighter than at midnight in January, darker than at dusk)
        expect(june.night).toBe(1);
        expect(luma(june.zenith)).toBeLessThan(luma(light({ sun: -5 }).zenith));
        // under a closed sky there is no pale north
        expect(light({ sun: -9, cloud: 1 })).toMatchObject({ stars: 0, glowK: 0 });
    });
    it('a full moon throws shadows that show on snow, a thin one none, and it lights the snow by some half as much again', () => {
        const snow = { sun: -30, moon: 45, snowCover: 1 }, full = light({ ...snow, moonLit: 1 }), none = light({ ...snow, moonLit: 0 });
        const round = (l: Light) => l.fillUp.g * l.fillIntensity / Math.PI, moon = full.key.g * full.keyIntensity * Math.SQRT1_2 / Math.PI;
        expect(moon * full.shadow / round(full)).toBeGreaterThan(0.6);
        expect((round(full) + moon) / round(none)).toBeLessThan(1.6);
        expect(light({ ...snow, moonLit: 0.2 }).shadow).toBeLessThan(0.02);
        expect(none.fillIntensity).toBeCloseTo(light({ ...snow, moon: -20 }).fillIntensity);
    });
    it('is worth more to eyes used to the dark, at night only, and less on snow', () => {
        const night = { sun: -30, moon: 40, moonLit: 1 }, a = light(night), b = light({ ...night, dark: 1 });
        for (const k of ['fillIntensity', 'envIntensity'] as const) expect(b[k] / a[k]).toBeGreaterThan(1.7);
        expect(b.keyIntensity / a.keyIntensity).toBeGreaterThan(1.3);   // (the moon needs it less: it throws light enough)
        expect(b.plants.g / a.plants.g).toBeGreaterThan(1.4);
        expect(b.zenith.equals(a.zenith)).toBe(true);
        expect(b.fog.equals(b.horizon)).toBe(true);
        expect(light({ ...night, dark: 1, snowCover: 1 }).fillIntensity / a.fillIntensity).toBeLessThan(1.6);
        expect(light({ dark: 1 }).envIntensity).toBeCloseTo(light({}).envIntensity);
        // far below a day's
        expect(b.fillIntensity * b.fillUp.g + b.envIntensity * b.horizon.g).toBeLessThan(2.2);
    });
    it('a grey day has no shadows; fog closes in', () => {
        const g = light({ cloud: 1 });
        expect(g.shadow).toBe(0);
        expect(g.keyIntensity).toBeLessThan(0.3);
        expect(light({ fog: 1 }).fogFar).toBeLessThan(100);
        expect(light({}).fogFar).toBe(900);
    });
    it('leaves no ground black or blue in the shade by day, nor under a bright evening sky', () => {
        // what faces up gets of the sky, as dome.ts has it (nine tenths from high up), and of the fill
        const shade = (sun: number) => {
            const l = light({ sun }), of = (k: 'r' | 'g' | 'b') => (l.horizon[k] * 0.09 + l.above[k] * 0.91) * l.envIntensity + l.fillUp[k] * l.fillIntensity / Math.PI;
            return { lum: of('r') * 0.2126 + of('g') * 0.7152 + of('b') * 0.0722, blue: of('b') / of('r'), sun: l.keyIntensity / Math.PI * Math.sin(sun * Math.PI / 180) };
        };
        for (const sun of [3, 6, 10, 20, 40, 57]) {
            expect(shade(sun).lum, `at ${sun}`).toBeGreaterThan(0.4);
            expect(shade(sun).blue, `at ${sun}`).toBeLessThan(2.3);
        }
        // and it is still shade: at noon the sun gives twice as much again, in the evening half as much
        expect(shade(50).sun).toBeGreaterThan(1.8 * shade(50).lum);
        expect(shade(10).sun).toBeGreaterThan(0.45 * shade(10).lum);
    });
    it('homes light up in the evening and go dark at night', () => {
        expect(litShare(19)).toBeGreaterThan(0.6);
        expect(litShare(2)).toBeLessThan(0.1);
        expect(litShare(0)).toBeCloseTo(litShare(24));
    });
    it('is baked again only when it has changed', () => {
        const b = new BakedLook();
        expect(b.changed(20, light({ sun: 20 }))).toBe(true);
        expect(b.changed(20.1, light({ sun: 20.1 }))).toBe(false);
        expect(b.changed(25, light({ sun: 25 }))).toBe(true);
        expect(b.changed(25, light({ sun: 25, cloud: 1 }))).toBe(true);
    });
});

describe('the lamps', () => {
    it('are kept as three would keep them', () => {
        for (const v of [1, -1, 0.5, 0.00391, 57.3, -812.25, 1999, 3.14159, 0.0001]) expect(Math.abs(DataUtils.fromHalfFloat(half(v)) - v)).toBeLessThanOrEqual(Math.abs(v) / 1000);
        expect(half(0)).toBe(0); expect(half(1e-7)).toBe(0); expect(DataUtils.fromHalfFloat(half(1e6))).toBe(65504);
    });
    it('keep the eyes from getting used to the dark, a street of them wholly', () => {
        const lamp = (x: number, small = false): Lamp => ({ x, y: 150, z: 0, r: 18, k: 1, small });
        expect(lampsRound(0, 0, [[lamp(300)]])).toBe(0);
        expect(lampsRound(0, 0, [[lamp(-20), lamp(12), lamp(45)]])).toBe(1);
        expect(lampsRound(0, 0, [[lamp(10, true)]])).toBeLessThan(0.4);
        const eyes = new EyesInDark();
        expect(eyes.step(0.02, 0, 0, () => 1)).toBe(0);
        // out of the light: slowly
        for (let t = 0; t < 2; t += 0.02) eyes.step(0.02, 10, 0, () => 0);
        expect(eyes.k).toBeGreaterThan(0.1); expect(eyes.k).toBeLessThan(0.3);
        for (let t = 0; t < 40; t += 0.02) eyes.step(0.02, 10, 0, () => 0);
        expect(eyes.k).toBeGreaterThan(0.95);
        // a jump: at once
        expect(eyes.step(0.02, 500, 0, () => 1)).toBe(0);
    });
    it('light the ground most right below, and not at all past their reach', () => {
        expect(lampFalloff(0, 20)).toBe(1);
        expect(lampFalloff(8, 20)).toBeLessThan(lampFalloff(4, 20));
        expect(lampFalloff(20, 20)).toBe(0);
        // an 8 × 8 map of 4 m texels: the light is round the lamp, with its height and where it is
        const n = 8, map = new Float32Array(n * n * 4);
        splat([{ x: 110, y: 157, z: 50, r: 9, k: 1 }, { x: 900, y: 157, z: 50, r: 9, k: 1 }], 100, 40, map, n, 4);
        const at = (i: number, j: number) => map.slice((j * n + i) * 4, (j * n + i) * 4 + 4);
        const c = at(2, 2);
        expect(c[0]).toBeGreaterThan(0.9);
        expect(c[1] / c[0]).toBeCloseTo(57);          // 157 m up, kept as metres above 100
        expect(at(7, 7)[0]).toBe(0);
        expect(at(4, 2)[0]).toBeGreaterThan(0);
        expect(at(4, 2)[2] / at(4, 2)[0]).toBeCloseTo(110 - 118);   // the lamp is 8 m to the west
    });
    it('stand along the middle of a platform', () => {
        const ls = platformLamps([[0, 0], [100, 0], [100, 6], [0, 6]], 150);
        expect(ls.length).toBe(7);
        for (const l of ls) { expect(l.z).toBeCloseTo(3, 0); expect(l.x).toBeGreaterThan(0); expect(l.x).toBeLessThan(100); expect(l.y).toBe(154); }
        expect(platformLamps([[0, 0], [5, 0], [5, 5]], 150)).toEqual([]);
    });
});

describe('the season', () => {
    it('has leaves in summer, colours in October, bare trees in winter', () => {
        expect(seasonOf('2026-07-10')).toEqual({ leaves: 1, autumn: 0, fresh: 0, dull: 0 });
        expect(seasonOf('2026-12-21')).toMatchObject({ leaves: 0, autumn: 1, fresh: 0 });
        expect(seasonOf('2026-02-10')).toMatchObject({ leaves: 0, autumn: 0, dull: 1 });
        const oct = seasonOf('2026-10-15'), may = seasonOf('2026-05-12');
        expect(oct.autumn).toBeGreaterThan(0.8);
        expect(oct.leaves).toBeGreaterThan(0.8);
        expect(may.leaves).toBeGreaterThan(0.5);
        expect(may.fresh).toBe(1);
    });
    it('changes a little a day', () => {
        let was = seasonOf('2026-01-01');
        for (let t = Date.parse('2026-01-02'); t <= Date.parse('2026-12-31'); t += 86_400_000) {
            const n = seasonOf(new Date(t).toISOString().slice(0, 10));
            for (const k of ['leaves', 'dull'] as const) expect(Math.abs(n[k] - was[k])).toBeLessThan(0.06);
            was = n;
        }
        // and nothing jumps at New Year
        const end = seasonOf('2026-12-31'), start = seasonOf('2027-01-01');
        expect(Math.abs(end.dull - start.dull)).toBeLessThan(0.2);
        expect(end.leaves).toBe(start.leaves);
    });
});

describe('the wind', () => {
    it('blows away from where it comes from', () => {
        const w = windVector(5, 270, { x: 0, z: 0 });      // from the west: to the east
        expect(w.x).toBeCloseTo(5);
        expect(w.z).toBeCloseTo(0);
        expect(windVector(5, 0, { x: 0, z: 0 }).z).toBeCloseTo(5);   // from the north: to the south
    });
});

describe('laid snow', () => {
    it('makes the ground white and rain fall as snow where it is laid', async () => {
        const { wintry, fairWeather } = await import('./weather.ts');
        const wet = { ...fairWeather(1), airTemperature: 4, rain: 0.6, wetness: 0.8 };
        expect(wintry(wet)).toMatchObject({ snowCover: 1, rain: 0, snowfall: 0.6, wetness: 0, airTemperature: -1 });
    });
});
