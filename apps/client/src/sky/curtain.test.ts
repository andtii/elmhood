import { describe, expect, it } from 'vitest';
import { Color, Texture, Vector2 } from 'three';
import { curtainOf, makeCurtain } from './curtain.ts';
import type { WeatherReply } from '@elmhood/protocol';
import { showerWay, weatherFrom } from './weather.ts';

/** a shower over the town from `from` to `to` (min from now), its edges a few minutes wide */
const shower = (from: number, to: number, hard = 0.6) => (m: number) => hard * Math.max(0, Math.min(1, (m - from) / 5, (to - m) / 5));
const clear = { fog: 0, night: 0 };

describe('a shower seen from afar', () => {
    it('comes evenly nearer, is gone while it rains here, and then goes away', () => {
        let was = Infinity;
        for (let now = -20; now < 0; now += 0.5) {
            const s = showerWay((m) => shower(0, 30)(now + m))!;
            expect(s.min).toBeGreaterThan(0);
            expect(s.min).toBeLessThanOrEqual(was);
            if (was < Infinity) expect(was - s.min).toBeLessThan(1);
            was = s.min;
        }
        expect(showerWay((m) => shower(0, 30)(15 + m))).toBeNull();
        expect(showerWay((m) => shower(0, 30)(36 + m))!.min).toBeLessThan(0);
        expect(showerWay(() => 0)).toBeNull();
        expect(showerWay(shower(60, 90))).toBeNull();
    });
    it('stands where the wind comes from, and on the other side when it has gone', () => {
        expect(curtainOf({ min: 8, hard: 0.6 }, 225, clear).bearing).toBe(225);
        expect(curtainOf({ min: -8, hard: 0.6 }, 225, clear).bearing).toBe(45);
    });
    it('grows as it draws near, and there is none far off, in fog or without rain', () => {
        const near = curtainOf({ min: 3, hard: 0.6 }, 0, clear), far = curtainOf({ min: 15, hard: 0.6 }, 0, clear);
        expect(near.high).toBeGreaterThan(3 * far.high);
        expect(near.half).toBeGreaterThan(far.half);
        expect(curtainOf({ min: 24, hard: 0.6 }, 0, clear).k).toBe(0);
        expect(curtainOf({ min: 5, hard: 0.6 }, 0, { fog: 0.8, night: 0 }).k).toBe(0);
        expect(curtainOf(null, 0, clear).k).toBe(0);
    });
    it('comes when the weather everybody gets says so: the radar\'s shower, over the town at 02:20', () => {
        const T = (h: number) => Date.parse('2026-06-15T00:00:00Z') + h * 3_600_000, M = 1 / 60;
        const reply = { timeSeries: Array.from({ length: 8 }, (_, h) => ({ time: new Date(T(h)).toISOString(), data: { symbol_code: 1, cloud_area_fraction: 2, air_temperature: 14 } })),
            radar: { at: T(2), steps: Array.from({ length: 24 }, (_, i) => ({ t: T(2 + i * 5 * M), mm: i >= 5 && i < 8 ? 2 : 0 })) } } as unknown as WeatherReply;
        const seen = (min: number) => showerWay((m) => weatherFrom(reply, T(2 + (min + m) * M))!.rain);
        expect(seen(0)!.min).toBeGreaterThan(17); expect(seen(0)!.min).toBeLessThan(23);
        expect(seen(12)!.min).toBeCloseTo(seen(0)!.min - 12, 0);
        expect(seen(28)).toBeNull();
        expect(seen(48)!.min).toBeLessThan(0);
    });
    it('has a cloud that is gone where its mesh ends, however white the picture is there, and a mesh no larger than that', () => {
        const { mesh, dispose } = makeCurtain({ uCloudLit: { value: new Color() }, uDrift: { value: new Vector2() }, uNoise: { value: new Texture() as never } });
        const p = mesh.geometry.getAttribute('position'), tops = new Map<number, number>();
        for (let i = 0; i < p.count; i++) tops.set(p.getX(i), Math.max(tops.get(p.getX(i)) ?? 0, p.getY(i)));
        const [, lean, round, sides] = (mesh.material as { fragmentShader: string } & typeof mesh.material).fragmentShader.match(/ragged - 0\.12 - up \* \(([\d.]+) \+ ([\d.]+) \* up\) - ([\d.]+) \* side \* side/)!.map(Number);
        for (const [x, y] of tops) expect(1.35 - 0.12 - (y - 1) * (lean! + round! * (y - 1)) - sides! * x ** 4, `${x}`).toBeCloseTo(0, 5);
        expect(tops.get(0)).toBeLessThan(2.8);
        dispose();
    });
});
