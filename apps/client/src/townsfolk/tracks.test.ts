import { describe, expect, it } from 'vitest';
import type { Closing, Crossing, CrossingFile } from '@elmhood/protocol';
import file from '../../../../town/crossings.json';
import { CATCH_UP, heldBy, Town, wayAt, type Walker } from './town.ts';
import { prepNet } from '@elmhood/walk';
import { mayGo, slowness, tracksOn } from './tracks.ts';
import { layPath } from '@elmhood/walk';

const crossings = (file as unknown as CrossingFile).crossings, sk = crossings.find((c) => c.id === 'skanevagen')!;
/** A way along the crossing's road, `side` m to its right, from `a` to `b` m along. */
function way(c: Crossing, side: number, a: number, b: number) {
    const n = 5, at = Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)), dx = c.dir[0]!, dz = c.dir[1]!;
    const x = Float64Array.from(at, (u) => c.x + dx * u - dz * side), z = Float64Array.from(at, (u) => c.z + dz * u + dx * side);
    return layPath({ x, z, lift: new Float32Array(n), y: new Float32Array(n).fill(NaN) }, { crossing: () => false }, at.map((_, i) => i), 0);
}
const closing = (warn: number, up: number): Closing => ({ id: 'skanevagen', warn, down: warn + 10e3, from: up - 20e3, to: up - 7e3, up });

describe('people at a level crossing', () => {
    it('stop short of the barrier of the path they are on, from either side', () => {
        const p = sk.path!;
        for (const [a, b] of [[-60, 60], [60, -60]] as const) for (const id of ['a', 'b', 'c', 'd']) {
            const [t, ...more] = tracksOn(way(sk, p.side, a, b), crossings, id);
            expect(more).toEqual([]);
            const short = Math.abs(p.at - a) - p.line - t!.from;       // of the barrier
            expect(short).toBeGreaterThan(0.5);
            expect(short).toBeLessThan(3.2);
            // on the path, whichever side of it they walk
            for (const off of [-0.6, 0, 0.6]) {
                const [u] = tracksOn(way(sk, p.side + off, a, b), crossings, id);
                expect(Math.abs(off + u!.side * (b > a ? 1 : -1))).toBeLessThan(p.half - 0.1);
            }
        }
    });
    it('on the road stop at the line, with the front wheel short of it', () => {
        for (const c of crossings) {
            const [t] = tracksOn(way(c, 0, -60, 60), crossings, 'a', 0.9);
            expect(60 - t!.from).toBeGreaterThan(c.line + 1.4);
            expect(60 - t!.from).toBeLessThan(c.line + 4.1);
        }
    });
    it('are not stopped by one they do not go over', () => {
        expect(tracksOn(way(sk, 0, -60, -6), crossings, 'a')).toEqual([]);   // turns off before it
        expect(tracksOn(way(sk, 30, -60, 60), crossings, 'a')).toEqual([]);  // goes elsewhere
    });
    it('go on a moment after it opens, not all at once', () => {
        const c = [closing(1000, 61e3)], at = ['a', 'b', 'c'].map(slowness);
        expect(new Set(at).size).toBe(3);
        for (const s of at) {
            expect(mayGo(c, 'skanevagen', 999, s)).toBe(999);
            expect(mayGo(c, 'skanevagen', 1000, s)).toBe(61e3 + s);
            expect(mayGo(c, 'vag23', 1000, s)).toBe(1000);
            expect(mayGo(c, 'skanevagen', 61e3 + s, s)).toBe(61e3 + s);
        }
    });

    const path = way(sk, sk.path!.side, -60, 60), w = { id: 'w', start: 0, speed: 1.4, hurry: 1 } as Walker['w'];
    const walker = (): Walker => ({ w, path, pause: null, sniffs: null, lag: 0, side: 0, yaw: 0, shut: 0, s: NaN, aboard: 0, left: 0, tracks: tracksOn(path, crossings, 'w'), slow: slowness('w') });
    it('never go over a closed one, and one who comes into view is where one seen all along is', () => {
        const town = new Town(prepNet({ v: [], lift: [], y: [], e: [], kinds: [], places: [] }), prepNet({ v: [], lift: [], y: [], e: [], kinds: [], places: [] }));
        let met = 0;
        // at all kinds of frame rates, on foot and as a bicycle
        for (const [step, brake] of [[3, 0], [20, 0], [17, 0], [1000, 0], [20, 4], [1000, 4]] as const) for (const start of [5e3, 20e3, 30e3, 38e3, 60e3]) {
            const told = [closing(start, start + 70e3)], k = walker(), stop = k.tracks[0]!.from;
            town.closings = () => told;
            let before = 0, most = 0;
            const bad: string[] = [];   // (a hundred thousand moments: told of once)
            for (let t = 0; t < 400e3; t += step) {
                k.lag = Math.max(0, k.lag - step * CATCH_UP);
                town.wait(k, t, brake);
                const s = k.s = wayAt(k, t, k.lag);
                if (before < stop && s >= stop && mayGo(told, 'skanevagen', t, k.slow) !== t) bad.push(`goes over at ${t}`);
                before = s; most = Math.max(most, k.lag);
                if (!brake && s >= 0 && t !== start && !(Math.abs(heldBy(k, t, told) - k.lag) < step * 1.5 + 20)) bad.push(`${heldBy(k, t, told)} behind at ${t} for one who comes, ${k.lag} for one who was there`);
            }
            expect(bad.slice(0, 10), `${step} ms, brake ${brake}, from ${start}`).toEqual([]);
            // one who comes into view while it is closed stays there too
            const late = walker(), mid = start + 60e3;
            late.lag = heldBy(late, mid, told);
            const there = wayAt(late, mid, late.lag);
            if (there > stop - 0.1 && there < stop) {
                met++;
                town.wait(late, mid, brake);
                late.s = wayAt(late, mid, late.lag);
                expect(town.wait(late, mid + 5e3, brake)).not.toBeNull();
                expect(wayAt(late, mid + 5e3, late.lag)).toBeLessThan(stop);
            }
            expect(most > 0).toBe(start < (stop / 1.4) * 1000);
            expect(k.lag).toBe(0);
        }
        expect(met).toBeGreaterThan(8);
    });
});
