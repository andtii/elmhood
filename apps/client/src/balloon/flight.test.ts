import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { toSwedish } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { TOWER } from '../../../../town/tiles/+2_-1/landmark.ts';
import { placeTrees } from '../world/nature/placement.ts';
import { badWeather, balloonAt, EVERY, FIELD, flyingDay, flysToday, newBalloonFrame, nextDay, nextFlight, pretend, way, WAY_COUNT, wayOf } from './flight.ts';
import { MOUTH, WIDE } from './plan.ts';

const NO: (at: number) => boolean = () => false, DAY = 86_400_000;
/** 10:00 in Älmhult on Saturday 2 January 2027 */
const T0 = Date.UTC(2027, 0, 2, 9, 0, 0);
afterEach(() => { pretend.min = null; });

it('flies on the first Saturday of the month, every half hour from ten to eight', () => {
    const days = Array.from({ length: 365 }, (_, i) => Math.floor(Date.UTC(2027, 0, 1) / DAY) + i).filter(flyingDay);
    expect(days).toHaveLength(12);
    for (const d of days) { expect(new Date(d * DAY).getUTCDay()).toBe(6); expect(new Date(d * DAY).getUTCDate()).toBeLessThan(8); }
    const now = Date.UTC(2026, 11, 22, 5, 0, 0);
    expect(nextFlight(now)).toBe(T0);
    expect(nextFlight(T0)).toBe(T0 + EVERY * 60_000);
    expect(nextFlight(T0 + 10.1 * 3_600_000)).toBe(Date.UTC(2027, 1, 6, 9, 0, 0));
    expect([flysToday(now), flysToday(T0 + 3_600_000), flysToday(T0 + 11 * 3_600_000)]).toEqual([false, true, false]);
    expect(new Date(toSwedish(nextDay(now))).toISOString().slice(0, 10)).toBe('2027-01-02');
    // summer time: ten o'clock is ten o'clock
    expect(new Date(toSwedish(nextFlight(Date.UTC(2027, 6, 1)))).toISOString()).toBe('2027-07-03T10:00:00.000Z');
});

it('lies packed on other days, and stands full with time to get on before each flight', () => {
    const f = newBalloonFrame(), at = (ms: number, off = NO) => ({ ...balloonAt(ms, off, f) });
    expect(at(T0 - 2 * DAY)).toMatchObject({ x: FIELD.x, z: FIELD.z, fill: 0, standing: true });
    expect(at(T0 - 60 * 60_000).fill).toBe(0);
    expect(at(T0 - 60_000)).toMatchObject({ fill: 1, standing: true, at: T0 });
    for (let k = 0; k <= 20; k++) {
        const go = T0 + k * EVERY * 60_000;
        expect(at(go + 1000).standing, `${k}`).toBe(false);
        // down again, and long enough on the ground before the next
        expect(at(go + 23 * 60_000), `${k}`).toMatchObject({ standing: true, x: FIELD.x, y: FIELD.y });
    }
    expect(at(T0 + 10 * 3_600_000 + 25 * 60_000).fill).toBe(0);
    // called off: packed, and the next one goes
    const off = (t: number) => t === T0 + EVERY * 60_000;
    expect(at(T0 + EVERY * 60_000 + 5000, off)).toMatchObject({ fill: 0, standing: true, off: true });
    expect(at(T0 + 2 * EVERY * 60_000 + 5000, off).standing).toBe(false);
    expect(nextFlight(T0 + 1000, off)).toBe(T0 + 2 * EVERY * 60_000);
});

it('flies any day with ?balloon, so many minutes on', () => {
    pretend.min = 12;
    const f = newBalloonFrame(), now = Date.UTC(2026, 11, 22, 5, 0, 0);
    balloonAt(now, NO, f);
    expect(f.standing).toBe(false);
    expect(nextFlight(now)).toBe(now + 18 * 60_000);
});

it('goes softly: no jump, slow up, softer down, and home again within the half hour', () => {
    const a = newBalloonFrame(), b = newBalloonFrame();
    for (let k = 0; k < WAY_COUNT; k++) {
        const go = T0 + [0, 1, 2].find((j) => wayOf(T0 + j * EVERY * 60_000) === k)! * EVERY * 60_000, { time, high } = way(k);
        expect(time / 60).toBeGreaterThan(12); expect(time / 60).toBeLessThan(20 - 1);
        let top = 0;
        balloonAt(go - 500, NO, a);
        for (let t = 0; t < time + 5; t += 0.5) {
            balloonAt(go + t * 1000, NO, b);
            const v = Math.hypot(b.x - a.x, b.z - a.z) / 0.5, up = (b.y - a.y) / 0.5, near = b.y - FIELD.y < 4 && t > 60;
            if (v > 3.5 || up > 1.7 || up < -1.2 || (near && up < -0.5) || Math.abs(b.yaw - a.yaw) > 0.012 * 1.5 && b.yaw !== 0) throw new Error(`way ${k}, ${t} s: ${v.toFixed(2)} m/s, ${up.toFixed(2)} up, turning ${(b.yaw - a.yaw).toFixed(3)}`);
            top = Math.max(top, b.y - FIELD.y); Object.assign(a, b);
        }
        expect(top).toBeGreaterThan(high - 10); expect(top).toBeLessThan(145);
        expect(Math.hypot(a.x - FIELD.x, a.z - FIELD.z)).toBe(0);
    }
});

it('keeps clear of the houses, the trees and the water tower all the way', () => {
    const dir = resolve(process.cwd(), '../../town/tiles'), tall: { x: number; z: number; top: number; r: number; what: string }[] = [];
    for (const id of readdirSync(dir)) {
        const [tx, ty] = id.split('_').map(Number);
        if (Math.abs(tx!) > 5 || Math.abs(ty!) > 5) continue;
        const t = JSON.parse(readFileSync(resolve(dir, id, 'tile.gen.json'), 'utf8')) as GenTile;
        // (6 m for a house's roof and chimney; a shed has only its own low roof)
        for (const b of t.buildings) for (const [x, z] of b.footprint) tall.push({ x, z, top: b.base + b.height + (b.kind === 'shed' ? b.roof.height + 1 : 6), r: 2, what: b.id });
        for (const q of placeTrees(t)) tall.push({ x: q.x, z: q.z, top: q.y + 22, r: 3, what: 'a tree' });
    }
    expect(tall.length).toBeGreaterThan(3000);
    const f = newBalloonFrame();
    for (let k = 0; k < WAY_COUNT; k++) {
        const go = T0 + [0, 1, 2].find((j) => wayOf(T0 + j * EVERY * 60_000) === k)! * EVERY * 60_000;
        for (let t = 0; t < way(k).time; t += 4) {
            balloonAt(go + t * 1000, NO, f);
            const over = f.y - FIELD.y > MOUTH ? 12 : 4;
            for (const q of tall) {
                const d = Math.hypot(q.x - f.x, q.z - f.z) - q.r;
                if (d < WIDE + 12 && f.y < q.top + over) throw new Error(`way ${k}, ${t} s at ${f.x.toFixed(0)}, ${f.y.toFixed(0)}, ${f.z.toFixed(0)}: ${d.toFixed(0)} m from ${q.what}, its top at ${q.top.toFixed(0)}`);
            }
            expect(Math.hypot(f.x - TOWER.x, f.z - TOWER.z)).toBeGreaterThan(100);
        }
    }
}, 60_000);

it('stays down in a gale, heavy rain, thunder and fog, by the forecast', () => {
    const row = (d: object, h = 0) => ({ time: new Date(T0 + h * 3_600_000).toISOString(), data: { air_temperature: 3, symbol_code: 3, wind_speed: 4, visibility_in_air: 30, ...d } });
    expect(badWeather([row({})], T0)).toBe('');
    expect(badWeather([row({ wind_speed: 10 })], T0)).toBe('för blåsigt');
    expect(badWeather([row({ precipitation_amount_mean: 2 }, 1)], T0)).toBe('för mycket regn');
    expect(badWeather([row({ symbol_code: 11 })], T0)).toBe('åska');
    expect(badWeather([row({ visibility_in_air: 0.4 })], T0)).toBe('dimma');
    expect(badWeather([row({ wind_speed: 20 }, 3)], T0)).toBe('');
    expect(badWeather([], T0)).toBe('');
});
