// The post on its round: every box in a good order, the way with a step aside to each, the same for everybody.
import { describe, expect, it } from 'vitest';
import { pathAt, type Net, type Path, type Spot } from '@elmhood/walk';
import { BEFORE, letterAt, postDay, PACE, roundAt, roundNear, roundsOf, roundWalk, STAND, visits, type Box } from './post.ts';
import { lookOf, LOOKS } from './looks.ts';
import { dayOf } from './clock.ts';
import { stoodFor, wayAt } from './town.ts';
import { sniffing } from './sniffs.ts';

const day = (s: string) => dayOf(Date.parse(`${s}T12:00:00Z`));

/** Two streets along x, 60 m apart, with houses on both sides of each: the gardens between them lie back to back. */
const street = (z: number): Box[] => Array.from({ length: 10 }, (_, i) => [[i * 20, z - 5, 0], [i * 20 + 4, z + 5, Math.PI]] as Box[]).flat();
/** A way along the first street's northern pavement, over it once and back along the other. */
const way = (pts: [number, number][], cross: [number, number][] = []): Path => {
    const cum = pts.map(() => 0);
    for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    return { len: cum[cum.length - 1]!, x: Float64Array.from(pts.map((p) => p[0])), z: Float64Array.from(pts.map((p) => p[1])), cum: Float64Array.from(cum), lift: new Float32Array(pts.length), y: new Float32Array(pts.length).fill(NaN), cross: cross.map(([from, to]) => ({ from, to, x: 0, z: 0 })), i: 0 };
};

describe('the post', () => {
    it('comes on weekdays, and not on days off', () => {
        expect(['2026-12-21', '2026-12-23', '2026-12-28', '2026-12-19', '2026-12-20', '2026-12-25', '2027-01-06', '2026-06-10'].map((d) => postDay(day(d)))).toEqual([true, true, true, false, false, false, false, true]);
    });

    it('takes every box once, one street and then the other', () => {
        const all = [...street(0), ...street(60)], rounds = roundsOf(all), way = rounds.flat();
        expect(way.length).toBe(all.length);
        expect(new Set(way).size).toBe(all.length);
        const side = way.map((b) => (b[1] > 30 ? 1 : 0));
        expect(side.filter((s, i) => i && s !== side[i - 1]).length).toBe(1);
        expect(roundsOf([...all].reverse())).toEqual(rounds);   // (whatever order the tiles come in)
        expect(roundsOf(all.slice(0, 3))).toEqual([]);
    });

    it('steps aside to each box, stands before it and goes on', () => {
        const p = way([[0, 0], [100, 0], [100, 8], [0, 8]], [[100, 108]]), post: Box[] = [[80, 11, Math.PI], [20, -3, 0], [60, -3, 0], [50, 40, 0]];
        const { path, stops } = visits(p, post), o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        expect(stops.length).toBe(3);   // (one is too far off)
        for (const [i, b] of [post[1]!, post[2]!, post[0]!].entries()) {
            pathAt(path, stops[i]!.s, o);
            expect(Math.hypot(o.x - b[0], o.z - b[1])).toBeCloseTo(BEFORE, 3);
            // facing it: ahead of a figure is (-sin yaw, -cos yaw)
            expect((b[0] - o.x) * -Math.sin(stops[i]!.yaw!) + (b[1] - o.z) * -Math.cos(stops[i]!.yaw!)).toBeCloseTo(BEFORE, 3);
        }
        expect(path.len).toBeCloseTo(p.len + 2 * (2 * (3 - BEFORE) + 3 - BEFORE), 3);
        for (let i = 1; i < path.cum.length; i++) expect(path.cum[i]! - path.cum[i - 1]!).toBeCloseTo(Math.hypot(path.x[i]! - path.x[i - 1]!, path.z[i]! - path.z[i - 1]!), 3);
        pathAt(path, path.cross[0]!.from, o);
        expect(Math.hypot(o.x - 100, o.z)).toBeLessThan(1e-6);
        // never faster than they walk, and still at a box for as long as it takes
        const k = { w: { start: 0, speed: PACE, hurry: 1 }, pause: null, sniffs: stops } as unknown as Parameters<typeof wayAt>[0];
        let still = 0, was = 0;
        for (let t = 100; wayAt(k, t) < path.len; t += 100) { const s = wayAt(k, t); expect(s - was).toBeLessThan(PACE * 0.1 + 1e-6); const at = sniffing(stops, s); if (at) { still += 100; expect(stoodFor({ ...k, sniffs: stops, lag: 0 }, at, t)).toBeCloseTo(t - 1000 * at.s / PACE - stops.indexOf(at) * STAND, 3); } was = s; }
        expect(Math.abs(still - 3 * STAND)).toBeLessThanOrEqual(300);
    });

    it('turns off in no street that is being crossed, but along one without a pavement', () => {
        const over = visits(way([[0, 0], [46, 0], [54, 0], [100, 0]], [[46, 54]]), [[50, 3, Math.PI]]), along = visits(way([[0, 0], [100, 0]], [[10, 90]]), [[50, 3, Math.PI]]);
        expect(along.stops.length).toBe(1);
        expect(over.stops.length).toBe(1);
        // (it leaves the way beside the crossing, never on it)
        const from = over.path.x[over.path.z.findIndex((z) => z > 0) - 1]!;
        expect(from <= 46 || from >= 54).toBe(true);
    });

    it('is on a round from its start, near the box they have come to', () => {
        const round = Array.from({ length: 20 }, (_, i): Box => [i * 60, 0, 0]), t = roundAt(day('2026-06-10'), 0);
        expect(roundNear(round, t, t - 1000, 0, 0)).toBe(Infinity);
        expect(roundNear(round, t, t + 1000, 0, 0)).toBe(0);
        expect(roundNear(round, t, t + 1000, 1140, 0)).toBeGreaterThan(700);
        expect(roundNear(round, t, t + 3 * 3_600_000, 0, 0)).toBe(Infinity);
    });

    it('has a door to come out of, its own figures and a yellow jacket', () => {
        const n = 12, net = { n, x: Float64Array.from({ length: n }, (_, i) => i * 10), z: new Float64Array(n), lift: new Float32Array(n), y: new Float32Array(n).fill(NaN), places: [{ id: '', k: 'home', v: 0, w: 1 }, { id: '', k: 'home', v: 11, w: 1 }] } as unknown as Net;
        const d = day('2026-06-10'), w = roundWalk(net, [[12, -3, 0], [31, -3, 0], [500, 0, 0], [98, -3, 0]], '', 4, d)!;
        expect([w.from, w.via, w.to, w.post!.length, w.along]).toEqual([0, [1, 3, 10], 11, 3, 'post']);
        expect(w.p.look).toBeGreaterThanOrEqual(LOOKS);
        expect(lookOf(w.p.look)).toMatchObject({ top: 'jacket', bottom: 'trousers', jacket: lookOf(LOOKS).jacket });
        expect(roundWalk(net, [[12, -3, 0], [31, -3, 0], [500, 0, 0], [98, -3, 0]], '', 4, d)).toEqual(w);
    });

    it('takes a letter out, puts it in and lets go', () => {
        expect([0, STAND].map(letterAt)).toEqual([0, 0]);
        let was = 0;
        for (let t = 0; t < STAND; t += 50) { const u = letterAt(t); expect(u).toBeGreaterThanOrEqual(was); expect(u - was).toBeLessThan(0.15); was = u; }
        expect(was).toBeGreaterThan(2.9);
    });
});
