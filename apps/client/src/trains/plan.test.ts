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

    it('comes when its GPS says, unless it was reported at quite another time', () => {
        const pose = { line: null!, head: 0, v: 0, flipped: false } as Pose;
        const c: TrainCall = { id: 'k', ident: '1', kind: 'krosatag', product: '', operator: '', from: '', to: '', dir: 'S', track: '1', arr: NOW, dep: NOW + 60000, arrGps: NOW + 200000 };
        const stands = (x: TrainCall, t: number) => { const [pl] = makePlans([x]); const p = poseAt(pl, t, pose); return !!p?.stand; };
        expect(stands(c, NOW + 30000)).toBe(false);
        expect(stands(c, NOW + 210000)).toBe(true);                       // late, and it still stops for a minute
        expect(stands(c, NOW + 259000)).toBe(true);
        expect(stands({ ...c, arrAct: NOW + 240000 }, NOW + 210000)).toBe(true);  // the report is to the minute
        expect(stands({ ...c, arrAct: NOW }, NOW + 30000)).toBe(true);    // the GPS was wrong
    });

    it('a passing train runs at its own speed', () => {
        const c: TrainCall = { id: 'p', ident: '528', kind: 'sj', product: '', operator: '', from: '', to: '', dir: 'N', track: '', arr: NOW, dep: NOW, arrGps: NOW + 4000, pass: true, speed: 37 };
        const [pl] = makePlans([c]);
        const pose = { line: null!, head: 0, v: 0, flipped: false } as Pose;
        expect(poseAt(pl, NOW, pose)!.v).toBe(37);
    });

    // the server stops changing an arrival 190 s before it (SETTLE in server/src/trainpos.velt),
    // and a client hears of it up to 45 s later: no train may be on the tracks by then
    it('no train is on the modelled tracks long before it comes', () => {
        for (const kind of ['oresund', 'pagatag', 'krosatag', 'regional', 'sj'] as const) for (const dir of ['N', 'S']) {
            const c: TrainCall = { id: 'x', ident: '1', kind, product: '', operator: '', from: '', to: '', dir, track: dir === 'N' ? '2' : '1', arr: NOW, dep: NOW + 60000 };
            expect(NOW - makePlans([c])[0].t0).toBeLessThan(145_000);
        }
    });

    it('stops about a minute, doors know when, and freight never stops', () => {
        const pose = { line: null!, head: 0, v: 0, flipped: false } as Pose;
        const c: TrainCall = { id: 'k', ident: '1', kind: 'krosatag', product: '', operator: '', from: '', to: '', dir: 'S', track: '1', arr: NOW, dep: NOW + 20000 };
        const [pl] = makePlans([c]);
        expect(poseAt(pl, NOW + 50000, pose)!.v).toBe(0);            // still standing after 50 s
        expect(pose.stand).toBe(true);
        expect(pose.since).toBe(50000);
        expect(pose.until).toBe(10000);
        expect(pl.cars.length).toBe(2);                              // Krösatåget: two cars
        const f: TrainCall = { ...c, id: 'f', kind: 'freight', ident: '4712' };
        const [fp] = makePlans([f]);
        for (let t = fp.t0; t <= fp.t1; t += 1000) { const p = poseAt(fp, t, pose); if (p) expect(p.v).toBeGreaterThan(0); }
    });
});

function cum(pts: [number, number, number][]) {
    const c = [0];
    for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    return c;
}
