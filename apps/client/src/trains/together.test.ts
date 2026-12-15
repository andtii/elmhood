// Two pages that ask the server at different times, one of which misses an answer, and one that joins
// late, over the morning of 14 December 2026, when three trains of seven jumped back: at every moment
// each has the train in the same place, with its doors as open.
import { expect, test } from 'vitest';
import { settleGo, settleLine, type GoKept, type LineKept, type TrainCall } from '@elmhood/protocol';
import { makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { doorsOpen, rideStops, canBoard } from './ride.ts';

const day = (hms: string) => Date.parse(`2026-12-14T${hms}+01:00`);
const MIN = 60_000;
type News = [at: string, what: Partial<TrainCall>];
const base = (id: string, o: Partial<TrainCall>): TrainCall => ({ id, ident: id, kind: 'oresund', product: 'Öresundståg', operator: '', from: 'Växjö', to: 'Malmö C', dir: 'S', track: '1', ...o });

/** The server's answers second by second: it reads Trafikverket every 10 s. */
function server(c: TrainCall, news: News[], from: number, to: number) {
    const go = new Map<string, GoKept>(), line = new Map<string, LineKept>(), out: TrainCall[] = [];
    let now = c;
    for (let t = from; t <= to; t += 1000) {
        for (const [at, what] of news) if (day(at) === t) now = { ...now, ...what };
        if ((t - from) % 10_000 === 0 || !out.length) { const a = [{ ...now }]; settleGo(a, go, t); settleLine(a, line, t); out.push(a[0]!); } else out.push(out[out.length - 1]!);
    }
    return (t: number) => out[Math.round((t - from) / 1000)]!;
}

/** A page that asks every 30 s from `from` on, but not at its `missed`th time: its plan at every moment. */
function page(ask: (t: number) => TrainCall, from: number, missed = -1) {
    let next = from, n = 0, plan: Plan | undefined;
    return (t: number): Plan | undefined => {
        while (next <= t) { if (n++ !== missed) plan = makePlans([ask(next)])[0]; next += 30_000; }
        return plan;
    };
}

const runs: [string, TrainCall, News[]][] = [
    ['1033, reported 60 s after ours had left', base('1033', { arr: day('06:42:00'), dep: day('06:44:00') }), [['06:43:10', { arrAct: day('06:42:00') }], ['06:45:50', { depAct: day('06:45:00') }]]],
    ['1008, the last estimate two minutes short', base('1008', { dir: 'N', track: '2', arr: day('07:14:00'), dep: day('07:15:00') }), [['07:05:00', { arrEst: day('07:17:00'), depEst: day('07:18:00') }], ['07:17:40', { arrAct: day('07:17:00') }], ['07:20:40', { depAct: day('07:20:00') }]]],
    ['cancelled once it was told when it leaves', base('1041', { arr: day('07:43:00'), dep: day('07:44:00') }), [['07:43:40', { canceled: true }]]],
    ['a new estimate while it is leaving', base('1042', { arr: day('07:43:00'), dep: day('07:44:00') }), [['07:43:50', { depEst: day('07:49:00') }]]],
];

test.each(runs)('every page sees the same train: %s', (_, c, news) => {
    const t0 = c.arr! - 10 * MIN, t1 = c.dep! + 12 * MIN;
    const ask = server(c, news, t0, t1);
    const go = ask(t1).go!;
    const pages = [page(ask, t0), page(ask, t0 + 17_000), ...[0, 1, 2].map((k) => page(ask, t0 + 23_000, Math.floor((go - 75_000 - t0 - 23_000) / 30_000) + k)), page(ask, go - 5_000), page(ask, go + 40_000)];
    const pose = (): Pose => ({ line: null!, head: 0, v: 0, flipped: false });
    let last = -Infinity, seen = 0, open = 0;
    for (let t = go - 70_000; t <= go + 3 * MIN; t += 1000) {
        const at = pages.map((p) => p(t)).filter((p) => !!p).map((p) => { const q = poseAt(p!, t, pose()); return q && [q.head, q.v, q.stand ? doorsOpen(q.since!, q.until!) > 0.6 ? 1 : 0 : 0] as const; });
        for (const q of at) {
            expect(q?.[0] ?? -1).toBeCloseTo(at[0]?.[0] ?? -1, 6);
            expect(q?.[2]).toBe(at[0]?.[2]);
        }
        const q = at[0];
        if (!q) continue;
        seen++; open += q[2];
        expect(q[0]).toBeGreaterThanOrEqual(last - 1e-6);        // never backwards
        if (t <= go) last = q[0]; else { expect(q[0] - last).toBeLessThan(60); last = q[0]; }
    }
    expect(seen).toBeGreaterThan(80);
    expect(open).toBeGreaterThan(20);
});

test('a train cancelled as it leaves lets people off and nobody on', () => {
    const c = base('1041', { arr: 1, dep: 2, go: 3, canceled: true }), at = new Map([['Killeberg', base('1041', { arr: 5, dep: 6, canceled: true })]]);
    const list = rideStops(c, at, () => true);
    expect(list.map((s) => s.station)).toEqual(['Älmhult']);
    expect(canBoard(list, 'Älmhult')).toBe(false);
    expect(makePlans([{ ...c, go: undefined }])).toEqual([]);
});
