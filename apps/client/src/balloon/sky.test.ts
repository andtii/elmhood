import { afterEach, expect, it } from 'vitest';
import { newBalloonFrame, balloonAt, FIELD, flights, way, WAY_COUNT, wayOf } from './flight.ts';
import { small } from './model.ts';
import { CROWN } from './plan.ts';
import { balloons, BETWEEN, BOB, burnOf, COLOURS, COME, COUNT, DRIFT, GO, LAYERS, LOWEST, MID, newSky, PATTERNS, SIZES, skyAt, skyOpen, skyShare, SPAN } from './sky.ts';

const NO = () => false, MIN = 60_000, HOUR = 60 * MIN;
/** 10:00 in Älmhult on Saturday 2 January 2027 */
const T0 = Date.UTC(2027, 0, 2, 9, 0, 0);
const count = (ms: number, share = 1) => { const { at } = skyAt(ms, share, newSky()); let n = 0; for (let i = 0; i < COUNT; i++) if (at[i * 6 + 3]! > 0) n++; return n; };
afterEach(() => { flights.pretend = null; });

it('has hundreds of them on a flying day, and none on the others', () => {
    expect(COUNT).toBeGreaterThan(400);
    for (let k = 0; k <= 20; k++) expect(count(T0 + k * 30 * MIN), `${k}`).toBe(COUNT);
    for (const d of [-1, 1, 7]) { expect(count(T0 + d * 24 * HOUR)).toBe(0); expect(skyOpen(T0 + d * 24 * HOUR)).toBe(false); }
    flights.pretend = 0;
    expect(count(T0 - 3 * 24 * HOUR)).toBe(COUNT);
});

it('comes in over the edges in the morning and drifts out in the evening: none turns up or goes where one sees it', () => {
    const a = newSky(), b = newSky(), step = 5000;
    expect(count(T0 - (COME + 1) * MIN)).toBe(0);
    expect(count(T0 + 10 * HOUR + (GO + 60) * MIN)).toBe(0);
    let worst = 0;
    for (const [from, to] of [[T0 - (COME + 2) * MIN, T0 + 5 * MIN], [T0 + 10 * HOUR + (GO - 2) * MIN, T0 + 10 * HOUR + (GO + 61) * MIN]] as const) {
        skyAt(from, 1, a);
        for (let t = from + step; t < to; t += step) {
            skyAt(t, 1, b);
            for (let i = 0; i < COUNT; i++) worst = Math.max(worst, Math.abs(b.at[i * 6 + 3]! - a.at[i * 6 + 3]!));
            a.at.set(b.at);
        }
    }
    // in five seconds no size changes by more than some hundredths
    expect(worst).toBeLessThan(0.15);
});

it('drifts calmly, and never do two of them meet', () => {
    for (const d of DRIFT) { expect(Math.hypot(d.x, d.z)).toBeGreaterThan(1.5); expect(Math.hypot(d.x, d.z)).toBeLessThan(3.6); }
    // a layer keeps to its own height, the largest of it from the runners to the crown
    expect(CROWN * SIZES[1] + 2 * BOB).toBeLessThan(BETWEEN);
    const list = balloons();
    let least = Infinity;
    for (let k = 0; k < LAYERS; k++) {
        const l = list.filter((b) => b.layer === k);
        for (const [i, p] of l.entries()) for (const q of l.slice(i + 1)) { const du = Math.abs(p.u - q.u), dv = Math.abs(p.v - q.v); least = Math.min(least, Math.hypot(Math.min(du, SPAN - du), Math.min(dv, SPAN - dv))); }
    }
    expect(least).toBeGreaterThan(60);
});

it('keeps well over the balloon people ride', () => {
    const f = newBalloonFrame();
    let top = 0;
    for (let k = 0; k < WAY_COUNT; k++) {
        const go = T0 + [0, 1, 2].find((j) => wayOf(T0 + j * 30 * MIN) === k)! * 30 * MIN;
        for (let t = 0; t < way(k).time; t += 3) top = Math.max(top, balloonAt(go + t * 1000, NO, f).y + CROWN);
    }
    expect(FIELD.y + LOWEST - BOB - top).toBeGreaterThan(10);
});

it('is the same for everybody, over the town, in many looks', () => {
    const a = skyAt(T0 + 12345, 1, newSky()).at, b = skyAt(T0 + 12345, 1, newSky()).at;
    expect(a).toEqual(b);
    for (let i = 0; i < COUNT; i++) { expect(Math.abs(a[i * 6]! - MID.x)).toBeLessThanOrEqual(SPAN / 2); expect(Math.abs(a[i * 6 + 2]! - MID.z)).toBeLessThanOrEqual(SPAN / 2); }
    expect(new Set(balloons().map((o) => o.pattern)).size).toBe(PATTERNS);
    expect(new Set(balloons().map((o) => `${o.pattern} ${o.colours}`)).size).toBeGreaterThan(80);
    expect(balloons().every((o) => o.colours < COLOURS.length)).toBe(true);
});

it('burns now and then: some of them at any moment, never most', () => {
    for (let t = 0; t < 600; t += 7) { const n = balloons().filter((b) => burnOf(b, t) > 0.5).length; expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(COUNT / 4); }
});

it('leaves the sky when the weather calls the flights off, and comes back', () => {
    const at = T0 + 60 * MIN, off = (t: number) => t === at;
    expect(skyShare(at - 15 * MIN, off)).toBe(1);
    expect(skyShare(at, off)).toBe(0);
    expect(count(at, skyShare(at, off))).toBe(0);
    expect(skyShare(at + 30 * MIN, off)).toBe(1);
    expect(skyShare(T0 - 30 * MIN, NO)).toBe(1);
    expect(skyShare(T0 + 10 * HOUR + 40 * MIN, NO)).toBe(1);
});

it('is cheap: fewer triangles the farther off', () => {
    const n = ([0, 1, 2] as const).map((k) => small(k).index!.count / 3);
    expect(n[0]).toBeLessThan(900); expect(n[1]).toBeLessThan(420); expect(n[2]).toBeLessThan(125);
});
