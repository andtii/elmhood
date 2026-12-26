import { afterEach, expect, it } from 'vitest';
import { TOWER } from '../../../../town/tiles/+2_-1/landmark.ts';
import { balloons, BOB, burnOf, COLOURS, companyAt, companyOut, COUNT, newCompany, PATTERNS, SIZES, STRAY } from './company.ts';
import { balloonAt, flights, newBalloonFrame, way, WAY_COUNT, wayOf } from './flight.ts';
import { small } from './model.ts';
import { WIDE } from './plan.ts';
import { tallThings } from './testTall.ts';

const NO = () => false, MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
/** 10:00 in Älmhult on Saturday 2 January 2027 */
const T0 = Date.UTC(2027, 0, 2, 9, 0, 0);
const count = (ms: number, off: (at: number) => boolean = NO) => { const { at } = companyAt(ms, off, newCompany()); let n = 0; for (let i = 0; i < COUNT; i++) if (at[i * 6 + 3]! > 0) n++; return n; };
/** When a flight by way `k` goes. */
const goes = (k: number) => T0 + [0, 1, 2].find((j) => wayOf(T0 + j * 30 * MIN) === k)! * 30 * MIN;
afterEach(() => { flights.pretend = null; });

it('keeps it company on a flying day, and on no other', () => {
    expect(COUNT).toBeGreaterThanOrEqual(10); expect(COUNT).toBeLessThanOrEqual(30);
    for (let k = 0; k <= 20; k++) for (const m of [0, 9, 19]) expect(count(T0 + (k * 30 + m) * MIN), `${k} ${m}`).toBe(COUNT);
    for (const d of [-7, -1, 1, 7]) for (let h = 0; h < 11; h++) { expect(count(T0 + d * DAY + h * HOUR)).toBe(0); expect(companyOut(T0 + d * DAY + h * HOUR)).toBe(false); }
    // not there before they come in, nor when they have left
    expect(count(T0 - 11 * MIN)).toBe(0); expect(count(T0 + 10 * HOUR + 31 * MIN)).toBe(0);
    flights.pretend = 0;
    expect(count(T0 - 3 * DAY)).toBe(COUNT);
});

it('goes where the ridden one goes, round about it, some lower and some higher', () => {
    const f = newBalloonFrame(), c = newCompany();
    for (let k = 0; k < WAY_COUNT; k++) for (let t = 0; t < way(k).time; t += 20) {
        const ms = goes(k) + t * 1000;
        balloonAt(ms, NO, f); companyAt(ms, NO, c);
        let near = Infinity, far = 0, under = 0;
        for (let i = 0; i < COUNT; i++) { const d = Math.hypot(c.at[i * 6]! - f.x, c.at[i * 6 + 2]! - f.z); near = Math.min(near, d); far = Math.max(far, d); if (c.at[i * 6 + 1]! < f.y) under++; }
        expect(near).toBeGreaterThan(2 * WIDE * SIZES[1] + 15); expect(near).toBeLessThan(70); expect(far).toBeLessThan(230);
        if (t > 200 && t < way(k).time - 260) { expect(under).toBeGreaterThan(3); expect(under).toBeLessThan(COUNT - 3); }
    }
});

it('never lets two of them meet', () => {
    let least = Infinity;
    for (const [i, p] of balloons().entries()) for (const q of balloons().slice(i + 1)) least = Math.min(least, Math.hypot(p.x - q.x, p.z - q.z));
    // wherever each strays to, there is a balloon's width of air between
    expect(least - 2 * Math.SQRT2 * STRAY - 2 * WIDE * SIZES[1]).toBeGreaterThan(15);
});

it('moves calmly, and none turns up or goes near by', () => {
    const a = newCompany(), b = newCompany(), off = (at: number) => at === T0 + 2 * HOUR;
    let fast = 0, up = 0, grew = 0;
    for (const [from, to] of [[T0 - 11 * MIN, T0 + 45 * MIN], [T0 + 100 * MIN, T0 + 155 * MIN], [T0 + 10 * HOUR - 5 * MIN, T0 + 10 * HOUR + 32 * MIN]] as const) {
        companyAt(from, off, a);
        for (let t = from + 1000; t < to; t += 1000) {
            companyAt(t, off, b);
            for (let i = 0; i < COUNT * 6; i += 6) {
                grew = Math.max(grew, Math.abs(b.at[i + 3]! - a.at[i + 3]!));
                if (b.at[i + 3]! > 0 && a.at[i + 3]! > 0) { fast = Math.max(fast, Math.hypot(b.at[i]! - a.at[i]!, b.at[i + 2]! - a.at[i + 2]!)); up = Math.max(up, Math.abs(b.at[i + 1]! - a.at[i + 1]!)); }
            }
            a.at.set(b.at);
        }
    }
    expect(fast).toBeLessThan(6); expect(up).toBeLessThan(2); expect(grew).toBeLessThan(0.02);
    // called off: gone when the flight would have gone, and back for the next
    expect(count(T0 + 2 * HOUR + MIN, off)).toBe(0); expect(count(T0 + 2.5 * HOUR, off)).toBe(COUNT);
});

it('keeps clear of the houses, the trees and the water tower, coming, going, waiting and all the way', () => {
    const tall = tallThings(12), CELL = 50, grid = new Map<string, typeof tall>(), c = newCompany(), key = (x: number, z: number) => `${x} ${z}`;
    tall.push({ x: TOWER.x, z: TOWER.z, top: TOWER.y + 65, r: 10, what: 'the water tower' });   // (to the tip of its rod)
    for (const q of tall) { const k = key(Math.floor(q.x / CELL), Math.floor(q.z / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(q); }
    let least = Infinity;
    const look = (ms: number) => {
        companyAt(ms, NO, c);
        for (let i = 0; i < COUNT; i++) {
            const [x, y, z, size] = [c.at[i * 6]!, c.at[i * 6 + 1]!, c.at[i * 6 + 2]!, c.at[i * 6 + 3]!];
            if (size <= 0) continue;
            for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const q of grid.get(key(Math.floor(x / CELL) + u, Math.floor(z / CELL) + v)) ?? []) {
                if (Math.hypot(q.x - x, q.z - z) - q.r > WIDE * size + 12) continue;
                least = Math.min(least, y - q.top);
                if (y < q.top + 10) throw new Error(`${i}, ${((ms - T0) / MIN).toFixed(1)} min at ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}: over ${q.what}, its top at ${q.top.toFixed(0)}`);
            }
        }
    };
    for (let k = 0; k < WAY_COUNT; k++) for (let t = 0; t < way(k).time; t += 5) look(goes(k) + t * 1000);
    for (let t = -600; t < 0; t += 5) look(T0 + t * 1000);
    for (let t = 1200; t < 1800; t += 5) look(T0 + 10 * HOUR + t * 1000);
    expect(least).toBeLessThan(80);
}, 60_000);

it('is the same for everybody, each its own look', () => {
    expect(companyAt(T0 + 12345, NO, newCompany()).at).toEqual(companyAt(T0 + 12345, NO, newCompany()).at);
    expect(new Set(balloons().map((o) => o.pattern)).size).toBe(PATTERNS);
    expect(new Set(balloons().map((o) => `${o.pattern} ${o.colours}`)).size).toBe(COUNT);
    expect(balloons().every((o) => o.colours < COLOURS.length && o.y + BOB < 180)).toBe(true);
});

it('burns now and then: a few of them at a time, never most', () => {
    let sum = 0;
    for (let t = 0; t < 600; t++) { const n = balloons().filter((b) => burnOf(b, t) > 0.5).length; sum += n; expect(n).toBeLessThan(COUNT / 2); }
    expect(sum / 600).toBeGreaterThan(1);
});

it('is cheap', () => {
    const near = small(true), far = small(false);
    expect(near.index!.count / 3).toBeLessThan(2200); expect(far.index!.count / 3).toBeLessThan(420);
});
