import { describe, expect, it } from 'vitest';
import { ShaderChunk, ShaderLib } from 'three';
import { fairWeather } from './weather.ts';
import { lowGround, mistOf, updateMist } from './mist.ts';
import { mist } from './worldShading.ts';
import type { Environment } from './environment.ts';

const at = (o: Partial<Environment>): Environment => ({ now: 0, hour: 6.5, date: '2026-09-20', weekday: 7, sunElevation: 0, daylight: 0.5, shower: 0, seen: null, ...fairWeather(9), wind: 1, cloudCover: 0.05, ...o });

describe('the morning mist', () => {
    it('is thick round sunrise on a clear, calm morning, and gone in the day', () => {
        expect(mistOf(at({}))).toBeGreaterThan(0.9);
        expect(mistOf(at({ hour: 11, sunElevation: 30 }))).toBe(0);
        expect(mistOf(at({ hour: 0.5, sunElevation: -30 }))).toBe(0);
    });
    it('is thinner in the evening and in winter', () => {
        expect(mistOf(at({ hour: 19.3, sunElevation: -3 }))).toBeLessThan(0.5);
        expect(mistOf(at({ date: '2027-01-15' }))).toBeLessThan(0.6);
    });
    it('is kept away by wind, cloud, rain, snow and real fog', () => {
        for (const o of [{ wind: 6 }, { cloudCover: 1 }, { rain: 0.3 }, { snowfall: 0.3 }, { fog: 0.6 }]) expect(mistOf(at(o))).toBe(0);
    });
    it('never jumps as the sun climbs', () => {
        for (let s = -25; s < 20; s += 0.25) expect(Math.abs(mistOf(at({ sunElevation: s + 0.25 })) - mistOf(at({ sunElevation: s })))).toBeLessThan(0.05);
    });
    it('lies in the hollow, not on the hill', () => {
        expect(lowGround(0, 0, (x) => (x < 0 ? 140 : 150))).toBe(140);
        expect(lowGround(0, 0, () => null)).toBeNull();
        updateMist(0.1, at({}), 0, 0, 900, (x) => (x < 0 ? 140 : 150));
        expect(mist.x).toBeGreaterThan(0);
        expect(mist.y).toBe(140);
        updateMist(0.1, at({ hour: 12, sunElevation: 40 }), 0, 0, 900, () => 140);
        expect(mist.x).toBe(0);
    });
    it('is worked out at the corners, in every material with the haze', () => {
        expect(ShaderChunk.fog_vertex).toContain('vFogDepth += uMist.w');
        expect(ShaderChunk.fog_fragment).not.toContain('uMist');
        for (const lib of ['standard', 'lambert', 'toon', 'basic', 'points'] as const) expect(ShaderLib[lib].uniforms.uMist!.value).toBe(mist);
    });
});
