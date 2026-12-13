import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sampleTrains, sampleOthers, type TrainCall } from '@elmhood/protocol';
import { at, type RailData } from '../world/rail/railData.ts';
import { makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { onLine, wayOut, type LineStop } from './line.ts';

const lineData = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const now = Date.parse('2026-12-08T13:05:00Z');
const trains = sampleTrains(now), others = sampleOthers(trains);
const callsOf = (id: string) => new Map<string, TrainCall>(others.flatMap((b) => b.trains.filter((c) => c.id === id).map((c) => [b.station, c] as [string, TrainCall])));
const newPose = (): Pose => ({ line: null as never, head: 0, v: 0, flipped: false });
const o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
const where = (p: Plan, t: number) => { const q = poseAt(p, t, newPose()); return q ? at(q.line, q.head, { ...o }) : null; };

describe('trains on the line', () => {
    it('the way out from Älmhult\'s north end runs to Diö and Liatorp, on the main track', () => {
        const alm = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/rail.gen.json'), 'utf8')) as RailData;
        const n = alm.portals.filter((x) => x.side === 'N').map((x) => alm.nodes.find((m) => m.id === x.node)!)[0]!;
        const w = wayOut(lineData, n.x, n.z, 0.3, -1);
        expect(w).not.toBeNull();
        expect(w!.len).toBeGreaterThan(12000);
        const end = w!.pts[w!.pts.length - 1];
        expect(end[2]).toBeLessThan(-12000);
    });
    it('inside Älmhult\'s window a train is exactly where it is without the line', () => {
        const plans = makePlans(trains);
        expect(plans.length).toBeGreaterThan(10);
        for (const p of plans) {
            const q = onLine(p, lineData, callsOf(p.call.id));
            expect(q.t0).toBeLessThanOrEqual(p.t0);
            expect(q.t1).toBeGreaterThanOrEqual(p.t1);
            for (let t = p.t0; t <= p.t1; t += 7000) {
                const a = poseAt(p, t, newPose()), b = poseAt(q, t, newPose());
                expect(!!a, p.call.id).toBe(!!b);
                if (a && b) { expect(b.line).toBe(a.line); expect(b.head).toBe(a.head); expect(b.v).toBe(a.v); }
            }
        }
    });
    it('a Krösatåg northbound stands at Diö\'s platform at its time there, and runs on without jumps', () => {
        const kn = trains.find((c) => c.kind === 'krosatag' && c.dir === 'N')!;
        const p = makePlans([kn])[0]!;
        const calls = callsOf(kn.id);
        const dio = calls.get('Diö')!;
        expect(dio).toBeDefined();
        const q = onLine(p, lineData, calls);
        expect(q.t1).toBeGreaterThan(p.t1 + 5 * 60000);
        // standing at Diö in the minute it is there (Diö's platforms by 4850, -9100)
        const mid = ((dio.arr ?? 0) + (dio.dep ?? 0)) / 2;
        const atDio = where(q, Math.max(mid, ...q.phases.filter((ph) => ph.stand && ph.from > p.t1).map((ph) => ph.from + 1000)))!;
        expect(Math.hypot(atDio.x - 4880, atDio.z - 9110 * -1)).toBeLessThan(150);
        // no jumps: the head moves at most what the speed allows from one second to the next
        let prev = where(q, q.t0)!;
        for (let t = q.t0 + 1000; t <= q.t1; t += 1000) {
            const w = where(q, t);
            if (!w) continue;
            expect(Math.hypot(w.x - prev.x, w.z - prev.z), `at ${t - q.t0} ms`).toBeLessThan(70);
            prev = w;
        }
    });
    it('southbound it stops at Killeberg and Osby after Älmhult, before it never was', () => {
        const ks = trains.find((c) => c.kind === 'krosatag' && c.dir === 'S')!;
        const p = makePlans([ks])[0]!;
        const q = onLine(p, lineData, callsOf(ks.id));
        const stands = q.phases.filter((ph) => ph.stand && ph.from >= p.t1);
        expect(stands.length).toBe(2);
        const before = q.phases.filter((ph) => ph.stand && ph.to <= p.t0);
        expect(before.length).toBe(1); // Diö, north of Älmhult, before it
    });
});

describe('who fetches the line, whose board', () => {
    it('anywhere in Älmhult (and its tracks\' 300 m past its box) the line is not fetched', async () => {
        const { beyondAlmhult } = await import('./lineGraph.ts');
        for (const [x, z] of [[0, 0], [74, -60], [-1625, 1375], [2000, -3250], [-2000, 2500], [2200, -3400]] as const) expect(beyondAlmhult(x, z)).toBe(false);
        expect(beyondAlmhult(4760, -9160)).toBe(true);
        expect(beyondAlmhult(0, 3000)).toBe(true);
    });
    it('in Diö the board is Diö\'s, in Älmhult Älmhult\'s', async () => {
        const { boardAt } = await import('./lineGraph.ts');
        expect(boardAt(others, 4760, -9160)).toBe('Diö');
        expect(boardAt(others, 0, 0)).toBe('');
    });
});

describe('never a jump', () => {
    it('a new time on Diö\'s board does not move a train on the line', () => {
        const kn = trains.find((c) => c.kind === 'krosatag' && c.dir === 'N')!;
        const p = makePlans([kn])[0]!;
        const calls = callsOf(kn.id), moved = new Map(calls);
        const d = { ...moved.get('Diö')! };
        d.arrEst = (d.arr ?? 0) + 4 * 60000; d.depEst = (d.dep ?? 0) + 4 * 60000;
        moved.set('Diö', d);
        const a = onLine(p, lineData, calls), b = onLine(p, lineData, moved);
        for (let t = a.t0; t <= a.t1; t += 5000) expect(where(b, t)).toEqual(where(a, t));
    });
});
