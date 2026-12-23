import { describe, expect, it } from 'vitest';
import { Matrix4 } from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sampleTrains, sampleOthers, lineArrAt, lineDepAt, type TrainCall } from '@elmhood/protocol';
import { at, type RailData } from '../world/rail/railData.ts';
import { makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { onLine, wayOut, type LineStop } from './line.ts';
import { carFrame, newAt } from './carPose.ts';

const lineData = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const now = Date.parse('2026-12-08T13:05:00Z');
const trains = sampleTrains(now), others = sampleOthers(trains);
const callsOf = (id: string) => new Map<string, TrainCall>(others.flatMap((b) => b.trains.filter((c) => c.id === id).map((c) => [b.station, c] as [string, TrainCall])));
const newPose = (): Pose => ({ line: null as never, head: 0, v: 0, flipped: false });
const o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
const where = (p: Plan, t: number) => { const q = poseAt(p, t, newPose()); return q ? at(q.line, q.head, { ...o }) : null; };

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Is the head on its line (not past its end, where a plan without the line has no rails)? */
const onTrack = (q: Pose) => q.head >= 0 && q.head <= q.line.len;

describe('trains on the line', () => {
    it('the way out from Älmhult\'s north end runs to Diö and Liatorp and on past Eneryda out of the kommun, on the main track', () => {
        const alm = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/rail.gen.json'), 'utf8')) as RailData;
        const n = alm.portals.filter((x) => x.side === 'N').map((x) => alm.nodes.find((m) => m.id === x.node)!)[0]!;
        const w = wayOut(lineData, n.x, n.z, 0.3, -1);
        expect(w).not.toBeNull();
        expect(w!.len).toBeGreaterThan(24000);
        const end = w!.pts[w!.pts.length - 1];
        expect(end[2]).toBeLessThan(-22000);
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
                if (a && b) { expect(apart(where(q, t)!, where(p, t)!)).toBeLessThan(onTrack(a) ? 1e-6 : Infinity); expect(b.v).toBe(a.v); }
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
    it('southbound it has no stop after Älmhult: it runs out of the kommun', () => {
        const ks = trains.find((c) => c.kind === 'krosatag' && c.dir === 'S')!;
        const p = makePlans([ks])[0]!;
        const q = onLine(p, lineData, callsOf(ks.id));
        const stands = q.phases.filter((ph) => ph.stand && ph.from >= p.t1);
        expect(stands.length).toBe(0);
        expect(q.t1).toBeGreaterThan(p.t1 + 60000);
        const before = q.phases.filter((ph) => ph.stand && ph.to <= p.t0);
        expect(before.length).toBe(1); // Diö, north of Älmhult, before it
    });
});

describe('where the tracks of Älmhult end and the line takes over', () => {
    it('every car of a train runs on: none stands still, none jumps', () => {
        const A = newAt(), B = newAt(), m = new Matrix4();
        let seen = 0;
        for (const p of makePlans(trains)) {
            const q = onLine(p, lineData, callsOf(p.call.id));
            for (const at0 of [p.t0, p.t1]) for (const [k, car] of [[0, p.cars[0]!], [p.cars.length - 1, p.cars[p.cars.length - 1]!]] as const) {
                let was: { x: number; z: number } | null = null;
                for (let t = Math.max(q.t0, at0 - 25000); t < Math.min(q.t1, at0 + 25000); t += 200) {
                    const s = poseAt(q, t, newPose());
                    const e = s && carFrame(s.line, s.head, car, m, A, B) && m.elements, here = e ? { x: e[12]!, z: e[14]! } : null;
                    if (here && was && s!.v > 5) {
                        const d = apart(here, was);
                        seen++;
                        expect(Math.abs(d - s!.v * 0.2), `${p.call.id} car ${k} at ${Math.round(here.x)}, ${Math.round(here.z)}: ${d.toFixed(2)} m in 0.2 s at ${s!.v.toFixed(0)} m/s`).toBeLessThan(1.5);
                    }
                    was = here;
                }
            }
        }
        expect(seen).toBeGreaterThan(1000);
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
        expect(boardAt(others, 4760, -9160)).toMatchObject({ station: 'Diö', here: true });
        expect(boardAt(others, 0, 0)).toMatchObject({ station: '', here: true });
    });
    it('in a town without a station the board is the nearest one\'s, and says so', async () => {
        const { boardAt } = await import('./lineGraph.ts');
        // Liatorp: Diö's, 4.6 km off; never as if it were here
        const lia = boardAt(others, 7920, -12490);
        expect(lia).toMatchObject({ station: 'Diö', here: false });
        expect(lia.m).toBeGreaterThan(4000);
        // and out in the country between Älmhult and Diö, the nearer of the two
        expect(boardAt(others, 1000, -4000)).toMatchObject({ station: '', here: false });
        // without the line's boards (a server from before them) it is Älmhult's everywhere
        expect(boardAt([], 4760, -9160)).toMatchObject({ station: '', here: false });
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

describe('the line goes by the settled time', () => {
    const grid = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/grid.json'), 'utf8'));
    const region = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/region.json'), 'utf8'));
    const boxes = (region.towns as { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[]).filter((t) => t.name === 'Diö' || t.name === 'Liatorp');
    const area = { minX: grid.area.txMin * 250, maxX: (grid.area.txMax + 1) * 250, minZ: -(grid.area.tyMax + 1) * 250, maxZ: -grid.area.tyMin * 250 };
    const inBox = (b: typeof area, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    const drawn = (x: number, z: number) => inBox(area, x, z) || boxes.some((b) => inBox(b, x, z));
    const inTowns = (x: number, z: number) => boxes.some((b) => inBox(b, x, z));
    const settled = (c: TrainCall): TrainCall => ({ ...c, lineArr: lineArrAt(c), lineDep: lineDepAt(c) });

    for (const [what, pick, change] of [
        ['a Krösatåg southbound, Älmhult\'s arrival estimated a minute later', (c: TrainCall) => c.kind === 'krosatag' && c.dir === 'S', (c: TrainCall) => ({ ...c, arrEst: (c.arr ?? 0) + 60000, depEst: (c.dep ?? 0) + 60000 })],
        ['an Öresundståg southbound, its GPS 30 s later', (c: TrainCall) => c.kind === 'oresund' && c.dir === 'S', (c: TrainCall) => ({ ...c, arrGps: (c.arr ?? 0) + 30000 })],
        ['an SJ train passing southbound, its GPS 3 s later', (c: TrainCall) => c.kind === 'sj' && c.dir === 'S' && !!c.pass, (c: TrainCall) => ({ ...c, arrGps: (c.arr ?? 0) + 3000 })],
    ] as const) {
        it(`${what}: where it can be seen in Diö and Liatorp it doesn't move, standing at the platform too`, () => {
            const c0 = trains.find(pick);
            if (!c0) return; // (not in this hour's sample)
            const a = settled(c0), b = { ...change(c0), lineArr: a.lineArr, lineDep: a.lineDep };
            const pa = onLine(makePlans([a])[0]!, lineData, callsOf(c0.id), drawn), pb = onLine(makePlans([b])[0]!, lineData, callsOf(c0.id), drawn);
            let seen = 0;
            for (let t = pa.t0; t < Math.min(pa.t1, makePlans([a])[0]!.t0); t += 2000) {
                const wa = where(pa, t);
                if (!wa || !inTowns(wa.x, wa.z)) continue;
                seen++;
                const wb = where(pb, t)!;
                expect(Math.hypot(wb.x - wa.x, wb.z - wa.z), `${Math.round((t - pa.t0) / 1000)} s`).toBeLessThan(0.01);
            }
            expect(seen).toBeGreaterThan(10);
            // and the change is taken up before it comes into Älmhult's tracks: there it is where Älmhult has it
            const pbAlone = makePlans([b])[0]!;
            const t = pbAlone.t0 + 5000;
            expect(apart(where(pb, t)!, where(pbAlone, t)!)).toBeLessThan(1e-6);
        });
    }
});

describe('whatever Älmhult\'s times do after the line settled (−6 to +10 minutes)', () => {
    const grid = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/grid.json'), 'utf8'));
    const region = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/region.json'), 'utf8'));
    const boxes = (region.towns as { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[]).filter((t) => t.name === 'Diö' || t.name === 'Liatorp');
    const area = { minX: grid.area.txMin * 250, maxX: (grid.area.txMax + 1) * 250, minZ: -(grid.area.tyMax + 1) * 250, maxZ: -grid.area.tyMin * 250 };
    const inBox = (b: typeof area, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    const drawn = (x: number, z: number) => inBox(area, x, z) || boxes.some((b) => inBox(b, x, z));
    const MIN = 60000;

    /** Älmhult's part is the plan without the line, and where it is drawn it never steps further than it runs. */
    function holds(withLine: Plan, alone: Plan, label: string) {
        for (let t = alone.t0; t <= alone.t1; t += 3000) {
            const a = poseAt(alone, t, newPose()), b = poseAt(withLine, t, newPose());
            expect(!!b, `${label}: Älmhult at ${t - alone.t0}`).toBe(!!a);
            if (a && b && onTrack(a)) expect(apart(where(withLine, t)!, where(alone, t)!), label).toBeLessThan(1e-6);
        }
        let prev: { x: number; z: number } | null = null;
        for (let t = withLine.t0; t <= withLine.t1; t += 1000) {
            const w = where(withLine, t);
            const shown = w && drawn(w.x, w.z) ? w : null;
            if (shown && prev) expect(Math.hypot(shown.x - prev.x, shown.z - prev.z), `${label} at ${Math.round((t - withLine.t0) / 1000)} s`).toBeLessThan(75);
            prev = shown;
        }
    }

    it('southbound, its time at Älmhult earlier or later than settled', () => {
        for (const pick of [(c: TrainCall) => c.kind === 'krosatag' && c.dir === 'S', (c: TrainCall) => c.kind === 'oresund' && c.dir === 'S', (c: TrainCall) => c.kind === 'sj' && c.dir === 'S' && !!c.pass]) {
            const c0 = trains.find(pick);
            if (!c0) continue;
            const settled = { lineArr: lineArrAt(c0), lineDep: lineDepAt(c0), lineSpeed: c0.pass ? 50 : undefined };
            for (let d = -6; d <= 10; d++) {
                const b: TrainCall = c0.pass
                    ? { ...c0, ...settled, arrGps: (c0.arr ?? 0) + d * MIN, speed: 45 }
                    : { ...c0, ...settled, arrEst: (c0.arr ?? 0) + d * MIN, depEst: (c0.dep ?? 0) + d * MIN };
                const alone = makePlans([b])[0]!;
                holds(onLine(alone, lineData, callsOf(c0.id), drawn), alone, `${c0.product} ${d} min`);
            }
        }
    });
    it('northbound, leaving Älmhult earlier or later than settled', () => {
        const c0 = trains.find((c) => c.kind === 'krosatag' && c.dir === 'N')!;
        for (let d = -6; d <= 10; d++) {
            const b: TrainCall = { ...c0, lineArr: lineArrAt(c0), lineDep: c0.dep, depAct: (c0.dep ?? 0) + d * MIN };
            if ((b.depAct ?? 0) < (c0.arr ?? 0) + MIN) continue; // it can't leave before it came
            const alone = makePlans([b])[0]!;
            holds(onLine(alone, lineData, callsOf(c0.id), drawn), alone, `Krösatåg N leaving ${d} min`);
        }
    });
});

it('the ways out are worked out once: an update of the timetable gives trains the same ones, where they were', () => {
    const drawn = () => true, once = makePlans(trains).map((p) => onLine(p, lineData, callsOf(p.call.id), drawn)), again = makePlans(trains).map((p) => onLine(p, lineData, callsOf(p.call.id), drawn));
    const lines = (all: Plan[]) => new Set(all.flatMap((p) => p.phases.map((ph) => ph.line)).filter((l) => l.len > 20_000));
    const a = lines(once), b = [...lines(again)];
    expect(b.filter((l) => a.has(l)).length).toBeGreaterThan(2);
    // (another graph has its own)
    const copy = structuredClone(lineData), other = lines(makePlans(trains).map((p) => onLine(p, copy, callsOf(p.call.id), drawn)));
    expect([...other].filter((l) => a.has(l))).toEqual([]);
    for (const [i, p] of once.entries()) for (let t = p.t0 + 1; t < p.t1; t += 60_000) expect(where(again[i]!, t)).toEqual(where(p, t));
});
