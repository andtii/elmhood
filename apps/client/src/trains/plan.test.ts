// Every sample train gets a route over the real track graph; stopping trains stand at the
// platform of their track; the simulation is a pure function of time.
import { describe, expect, it } from 'vitest';
import { sampleTrains, type TrainCall } from '@elmhood/protocol';
import { rail, at, project } from '../world/rail/railData.ts';
import { makePlans, poseAt, type Pose } from './plan.ts';

const NOW = Date.parse('2026-12-08T13:05:00Z');

function standingAt(c: TrainCall) {
    const plans = makePlans([c]);
    expect(plans.length).toBe(1);
    const pose = poseAt(plans[0], (c.arr ?? c.dep!) + 20000, { line: null!, head: 0, v: 0, flipped: false } as Pose)!;
    expect(pose).not.toBeNull();
    expect(pose.v).toBe(0);
    const p = at(pose.line, pose.head - plans[0].length / 2, { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 });
    return { p, plan: plans[0] };
}

describe('train plans', () => {
    it('routes every sample train', () => {
        const calls = sampleTrains(NOW);
        const plans = makePlans(calls);
        const paired = calls.filter((c) => c.dep != null && c.arr == null).length;
        expect(plans.length).toBe(calls.length - paired);
    });

    it('stops at the platform of the announced track', () => {
        for (const track of ['1', '2', '3']) for (const dir of ['N', 'S']) {
            const c: TrainCall = { id: `t${track}${dir}`, ident: '1', kind: 'oresund', product: '', operator: '', from: '', to: '', dir, track, arr: NOW, dep: NOW + 120000 };
            const { p } = standingAt(c);
            const stop = rail.stops.find((s) => s.tracks.includes(track))!;
            // the train's middle lies between the platform ends
            const [a, b] = [stop.a, stop.b];
            const u = ((p.x - a[0]) * (b[0] - a[0]) + (p.z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
            expect(u).toBeGreaterThan(0);
            expect(u).toBeLessThan(1);
            // and on the right track
            const tr = rail.edges.filter((e) => e.track === track);
            expect(Math.min(...tr.map((e) => project({ pts: e.pts, cum: cum(e.pts), len: 0 }, p.x, p.z).d))).toBeLessThan(0.5);
        }
    });

    it('passing trains run through at speed and are deterministic', () => {
        const c: TrainCall = { id: 'f', ident: '4711', kind: 'freight', product: '', operator: '', from: '', to: '', dir: 'N', track: '', arr: NOW, dep: NOW, pass: true };
        const [p1] = makePlans([c]), [p2] = makePlans([c]);
        const q = (pl: typeof p1) => poseAt(pl, NOW + 5000, { line: null!, head: 0, v: 0, flipped: false })!;
        expect(q(p1).v).toBeGreaterThan(20);
        expect(q(p1).head).toBeCloseTo(q(p2).head, 6);
    });
});

function cum(pts: [number, number, number][]) {
    const c = [0];
    for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    return c;
}
