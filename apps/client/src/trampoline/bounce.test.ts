// Bouncing (bounce.ts) and the tricks (tricks.ts): kind to whoever does nothing, higher for whoever presses in time, never on one's head.
import { describe, expect, it } from 'vitest';
import { Bounce, GOOD_TOP, HELD_TOP, LOW, TOP, hopAt, type Input } from './bounce.ts';
import { TRICKS, Turning, animOf, trickOf, type Trick } from './tricks.ts';

const DT = 1 / 60;
/** Bounces for `s` seconds: the hops' heights, the tricks begun; `lead`: presses so long before the mat (s; null: never). */
function play(s: number, o: { lead?: number | null; held?: boolean; mash?: boolean; trick?: (t: number) => Trick | null } = {}) {
    const b = new Bounce(0.3, 0), hops: number[] = [], tricks: Trick[] = [], ys: number[] = [];
    let done = false, lastV = 0, jerk = 0, headDown = 0;
    for (let t = 0; t < s; t += DT) {
        const left = b.inMat ? 0 : (b.v + Math.sqrt(Math.max(0, b.v ** 2 + 2 * 9.4 * b.y))) / 9.4;
        const press = o.mash ? Math.round(t / DT) % 8 === 0 : o.lead != null && !done && b.v < 0 && left <= o.lead;
        if (press) done = true;
        const i: Input = { press, held: !!o.held, trick: o.trick?.(t) ?? null }, y = b.y, said = b.tick(DT, i);
        if (said.up) { hops.push(b.height); done = false; }
        if (said.trick) tricks.push(said.trick);
        if (b.inMat && b.trick) headDown++;
        if (b.inMat) jerk = Math.max(jerk, Math.abs(b.y - y));
        ys.push(b.y); lastV = b.v;
    }
    return { b, hops, tricks, ys, jerk, headDown, lastV };
}

describe('bouncing', () => {
    it('goes on by itself in little hops', () => {
        const { hops } = play(20);
        expect(hops.length).toBeGreaterThan(18);
        expect(hops.at(-1)).toBeCloseTo(LOW, 2);
    });
    it('goes higher with a press as one lands, to a ceiling, and settles again without', () => {
        const { hops } = play(20, { lead: 0.06 });
        expect(hops[1]!).toBeGreaterThan(hops[0]! + 0.3);
        expect(Math.max(...hops)).toBeCloseTo(TOP, 1);
        expect(hops.length).toBeGreaterThan(8);
    });
    it('a press nearly in time helps too, one far too early does not', () => {
        expect(Math.max(...play(20, { lead: 0.2 }).hops)).toBeCloseTo(GOOD_TOP, 1);
        expect(Math.max(...play(20, { lead: 0.5 }).hops)).toBeLessThan(0.7);
    });
    it('holding the button bounces a little, hammering it no higher than nearly in time', () => {
        expect(Math.max(...play(20, { held: true }).hops)).toBeCloseTo(HELD_TOP, 1);
        const m = Math.max(...play(30, { mash: true }).hops);
        expect(m).toBeGreaterThan(HELD_TOP);
        expect(m).toBeLessThanOrEqual(GOOD_TOP + 0.05);
    });
    it('the mat takes one softly: never a jump in where the feet are, nor through the ground', () => {
        const { ys, jerk } = play(20, { lead: 0.06 });
        expect(jerk).toBeLessThan(0.14);
        expect(Math.min(...ys)).toBeGreaterThan(-0.62);
    });
});

describe('tricks', () => {
    it('are never under way in the mat, however they are asked for', () => {
        for (const lead of [null, 0.06, 0.2]) for (const k of ['front', 'back', 'left', 'right'] as const) {
            const p = play(20, { lead, trick: () => k });
            expect(p.headDown, `${k} ${lead}`).toBe(0);
            if (lead) expect(p.tricks.length).toBeGreaterThan(5);
        }
    });
    it('a tap waits for a hop with time for it, and is done once', () => {
        const p = play(12, { lead: 0.06, trick: (t) => (t > 0.1 && t < 0.2 ? 'front' : null) });
        expect(p.tricks).toEqual(['front']);
    });
    it('high up there is time for two', () => {
        const p = play(20, { lead: 0.06, trick: () => 'back' });
        expect(p.tricks.length).toBeGreaterThan(p.hops.length);
    });
    it('are told by the anim, and the figure turns whole turns even when it hears late', () => {
        for (const k of Object.keys(TRICKS) as Trick[]) expect(trickOf(animOf(k))).toBe(k);
        expect(trickOf('tramp')).toBeNull();
        expect(trickOf('sit')).toBeNull();
        const b = new Bounce(0, 6), f = new Turning();
        let turned = 0, last = 0, wait: string[] = [];
        for (let t = 0; t < 1.5; t += DT) {
            b.tick(DT, { press: false, held: false, trick: t < 0.1 ? 'front' : null });
            wait.push(animOf(b.told));
            const x = f.update(DT, wait.length > 7 ? wait.shift()! : 'tramp').x;
            if (Math.abs(x - last) > 3) turned++;    // over the top of a turn, back to 0
            last = x;
        }
        expect(turned).toBe(1);
        expect(last).toBe(0);
    });
});

it('a hop on or off starts and ends where it should, over the edge', () => {
    const a = { x: 0, y: 1, z: 0 }, b = { x: 2, y: 1.75, z: 1 };
    expect(hopAt(a, b, 0, 0.5, 0.3)).toEqual({ x: 0, y: 1, z: 0 });
    const e = hopAt(a, b, 0.5, 0.5, 0.3);
    expect(e.y).toBeCloseTo(1.75, 5); expect(e.x).toBe(2);
    expect(Math.max(...[0.1, 0.2, 0.3, 0.4].map((t) => hopAt(a, b, t, 0.5, 0.3).y))).toBeGreaterThan(1.9);
});
