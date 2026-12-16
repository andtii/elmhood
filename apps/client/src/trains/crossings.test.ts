// The level crossings against the trains as they are drawn: how far along each way every crossing is
// (town/crossings.json, written by this test with CROSSINGS=write after the railway's data has changed),
// and that its barriers are down whenever a train is on the road.
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { barrierAt, BRANCH, BRANCH_SPEED, branchRun, busyAt, closedAt, closingsOf, longestOf, NEVER, sampleOthers, sampleTrains, settleBranch, settleFreight, settleLine, type CrossingFile, type LineWay, type TrainCall } from '@elmhood/protocol';
import { at, line, project, rail, type Line, type RailData } from '../world/rail/railData.ts';
import { drawnAt } from './lineGraph.ts';
import { onLine, wayOut, type LineStop } from './line.ts';
import { freightCall, goneFrom, makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { route, stationOn, WAY_IN } from './route.ts';
import { roundLine } from './roundLine.ts';

const town = (f: string) => resolve(process.cwd(), '../../town', f);
const file = JSON.parse(readFileSync(town('crossings.json'), 'utf8')) as CrossingFile;
type LineData = Omit<RailData, 'stops'> & { stops: LineStop[] };
const told = JSON.parse(readFileSync(town('line.gen.json'), 'utf8')) as LineData;
const data: LineData = { ...roundLine(told, drawnAt), stops: told.stops };
const r1 = (v: number) => Math.round(v * 10) / 10;

/** The line beyond the end of `l`, Älmhult's own tracks, that a train comes `into` them along, else leaves along: from their end (`on`), and in the direction of travel (`way`). */
function beyond(l: Line, into: boolean) {
    const o = at(l, into ? 0 : l.len, { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 }), sign = into ? -1 : 1;
    const on = wayOut(data, o.x, o.z, sign * o.tx, sign * o.tz);
    if (!on) return null;
    const way: Line = into ? line(on.pts.slice().reverse()) : on;
    return { on, way, crossings: file.crossings.flatMap((c) => { const p = project(way, c.x, c.z); return p.d < 15 ? [{ id: c.id, s: r1(p.s) }] : []; }) };
}
/** How much of it, from Älmhult on, has nothing drawn (m). */
function bareOf(on: Line): number {
    const i = on.pts.findIndex((p) => drawnAt(p[0], p[2]));
    return r1(i < 0 ? on.len : on.cum[i]!);
}

/** The ways between Älmhult and the line's crossings as the trains run them. */
function ways(): LineWay[] {
    const out: LineWay[] = [];
    // the branch's: its crossings on Älmhult's own tracks, and those on the line past their end
    for (const dir of ['N', 'S']) {
        const l = route(dir, BRANCH, 'through')!;
        const own = file.crossings.flatMap((c) => { const p = project(l, c.x, c.z); return p.d < 15 ? [{ id: c.id, s: r1(p.s) }] : []; });
        const into = dir === 'N', { way, on, crossings } = beyond(l, into)!;
        out.push({ dir, track: BRANCH, into, len: r1(l.len), ref: r1(stationOn(l)), p0: 0, p1: 0, by: 0, line: r1(on.len), bare: bareOf(on), stops: [], crossings, own });
        expect(way.len).toBeCloseTo(on.len);
    }
    for (const dir of ['N', 'S']) for (const track of ['', '1', '2', '3']) for (const into of [true, false]) {
        const l = route(dir, track, 'through') ?? (track ? route(dir, track, into ? 'in' : 'out') : null);
        if (!l) continue;
        const past = beyond(l, into);
        if (!past?.crossings.length) continue;
        const { on, way, crossings } = past;
        const own = rail.stops.filter((s) => s.tracks.includes(track)).map((s) => [project(l, ...s.a), project(l, ...s.b)] as const).find(([a, b]) => a.d <= 15 && b.d <= 15);
        const stops = [...new Set(data.stops.map((s) => s.station))].flatMap((station) => {
            const near = data.stops.filter((s) => s.station === station).map((s) => [project(way, ...s.a), project(way, ...s.b)] as const).map(([a, b]) => ({ a, b, d: Math.max(a.d, b.d) })).sort((p, q) => p.d - q.d)[0]!;
            if (near.d > 30 || station === 'Älmhult') return [];
            const p0 = Math.min(near.a.s, near.b.s), p1 = Math.max(near.a.s, near.b.s);
            return [{ station, p0: r1(p0), p1: r1(p1), by: r1((p0 + p1) / 2) }];
        });
        out.push({
            dir, track, into, len: r1(l.len), ref: r1(stationOn(l)),
            p0: own ? r1(Math.min(own[0].s, own[1].s)) : 0, p1: own ? r1(Math.max(own[0].s, own[1].s)) : 0, by: own ? r1(project(l, ...WAY_IN).s) : 0,
            line: r1(on.len), bare: bareOf(on), stops, crossings,
        });
    }
    return out;
}

if (process.env.CROSSINGS === 'write') {
    const rows = (a: object[]) => a.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
    writeFileSync(town('crossings.json'), `{\n  "crossings": [\n${rows(file.crossings)}\n  ],\n  "ways": [\n${rows((file.ways = ways()))}\n  ]\n}\n`);
}

const now = Date.parse('2026-12-08T11:05:00Z');
type Case = { name: string; change: (c: TrainCall) => void; settled?: boolean };
const CASES: Case[] = [
    { name: 'on time', change: () => {} },
    { name: 'settled, then later', settled: true, change: (c) => { if (c.arr) c.arrEst = c.arr + 150000; if (c.dep) c.depEst = c.dep + 150000; } },
    { name: 'settled, then earlier', settled: true, change: (c) => { if (c.arr) c.arrEst = c.arr - 60000; } },
    { name: 'a passing train at its own speed', change: (c) => { if (c.kind === 'sj') { c.pass = true; c.speed = 36; } } },
    { name: 'longest trains', change: (c) => { if (c.kind === 'oresund') c.cars = 6; if (c.kind === 'sj') { c.product = 'SJ Nattåg'; c.order = 'Lok-17-16-15-14-13-12-11-10-9-8-7'; } } },
];

function made(k: Case) {
    const trains = sampleTrains(now), others = sampleOthers(trains);
    if (k.settled) settleLine(trains, new Map(), now + 4 * 3600000);
    trains.forEach(k.change);
    const main = settleFreight([], busyAt(trains), 0, now);
    // (one down the branch and one up it besides those that happen to run now)
    const mine = (dir: string, at: number) => branchRun(`olof-${dir}-test`, dir, at, 'coil', 20);
    const freight = [...main, ...settleBranch([], busyAt(trains), main, 0, now), mine('S', now + 600000), mine('N', now + 5400000)];
    const plans: Plan[] = makePlans([...trains, ...freight.map(freightCall)]).map((p) => onLine(p, data,
        new Map(others.flatMap((b) => b.trains.filter((c) => c.id === p.call.id).map((c) => [b.station, c] as [string, TrainCall]))), drawnAt)).map((p) => { const r = freight.find((f) => f.id === p.call.id); return r ? goneFrom(p, r.off, r.on) : p; });
    return { plans, closings: closingsOf(file, trains, others, freight, 0) };
}

describe('level crossings', () => {
    it('lie where the file says along every way a train runs', () => {
        const real = ways();
        expect(file.ways.map((w) => `${w.dir}${w.track}${w.into}`)).toEqual(real.map((w) => `${w.dir}${w.track}${w.into}`));
        real.forEach((w, i) => {
            const f = file.ways[i]!;
            for (const k of ['len', 'ref', 'p0', 'p1', 'by', 'line', 'bare'] as const) expect(Math.abs(f[k] - w[k]), `${w.dir}${w.track} ${k}`).toBeLessThan(3);
            expect((f.own ?? []).map((c) => c.id)).toEqual((w.own ?? []).map((c) => c.id));
            w.own?.forEach((c, j) => expect(Math.abs(f.own![j]!.s - c.s)).toBeLessThan(3));
            w.crossings.forEach((c, j) => { expect(f.crossings[j]!.id).toBe(c.id); expect(Math.abs(f.crossings[j]!.s - c.s)).toBeLessThan(3); });
            w.stops.forEach((s, j) => { expect(f.stops[j]!.station).toBe(s.station); expect(Math.abs(f.stops[j]!.by - s.by)).toBeLessThan(3); });
        });
    });
    it.each(CASES)('are down whenever a train is on the road: $name', (k) => {
        const { plans, closings } = made(k);
        const pose = { line: null, head: 0, v: 0, flipped: false } as unknown as Pose;
        let seen = 0;
        const closed = new Set<string>();
        for (const p of plans) {
            const where = new Map<Line, { s: number; d: number }[]>();
            for (let t = Math.ceil(p.t0 / 500) * 500; t < p.t1; t += 500) {
                const q = poseAt(p, t, pose);
                if (!q) continue;
                let at = where.get(q.line);
                if (!at) where.set(q.line, (at = file.crossings.map((c) => project(q.line, c.x, c.z))));
                file.crossings.forEach((c, i) => {
                    const x = at![i]!;
                    if (x.d > 15 || q.head < x.s - c.reach || q.head - p.length > x.s + c.reach) return;
                    seen++;
                    closed.add(c.id);
                    expect(barrierAt(closings, c.id, t), `${c.id}: ${p.call.id} at ${new Date(t).toISOString()}`).toBe(c.barriers === 'none' ? 0 : 1);
                    expect(closedAt(closings, c.id, t)).toBe(true);
                });
            }
        }
        expect(seen).toBeGreaterThan(100);
        expect([...closed].sort()).toEqual(file.crossings.map((c) => c.id).sort());
    });
    it('don\'t stay closed for nothing: each closing has a train, and is a minute and a half at most for one', () => {
        const { closings } = made(CASES[0]!);
        expect(closings.length).toBeGreaterThan(20);
        for (const c of closings) {
            expect(c.warn).toBeLessThan(c.down);
            if (file.crossings.find((x) => x.id === c.id)!.barriers === 'none') expect(c.down).toBe(NEVER);
            else expect(c.down).toBeLessThan(c.from);
            expect(c.from).toBeLessThan(c.to);
            expect(c.up - c.warn).toBeLessThan(200000);
        }
        const alone = closings.map((c) => c.up - c.warn).sort((a, b) => a - b)[Math.floor(closings.length / 2)]!;
        expect(alone).toBeLessThan(90000);
    });
    it('close for a train on the branch as it comes and open as its last wagon has gone: the drawn one, within two seconds', () => {
        const { plans, closings } = made(CASES[0]!), pose = { line: null, head: 0, v: 0, flipped: false } as unknown as Pose;
        const seen = new Set<string>();
        for (const p of plans.filter((q) => q.call.track === BRANCH)) {
            const over = new Map<string, [number, number]>(), start = Math.ceil(p.t0 / 500) * 500;
            for (let t = start; t < p.t1; t += 500) {
                const q = poseAt(p, t, pose);
                if (!q) continue;
                for (const c of file.crossings) {
                    const x = project(q.line, c.x, c.z);
                    if (x.d > 15 || q.head < x.s - c.reach || q.head - p.length > x.s + c.reach) continue;
                    over.set(c.id, [over.get(c.id)?.[0] ?? t, t]);
                }
            }
            for (const [id, [from, to]] of over) {
                const k = closings.find((x) => x.id === id && x.warn <= from && x.up >= from)!;
                // (one closing for two trains is longer; a plan's first or last moment is no train's)
                if (from - k.from > 60000 || k.to - k.from > (to - from) + 60000 || from === start || to + 500 >= p.t1) continue;
                seen.add(id);
                // (the rule doesn't know its length, only the longest there is)
                const longer = ((longestOf(p.call) - p.length) / BRANCH_SPEED) * 1000;
                expect(Math.abs(k.from - from), `${id}: ${p.call.id} comes`).toBeLessThan(2000);
                expect(Math.abs(k.to - longer - to), `${id}: ${p.call.id} has gone`).toBeLessThan(2000);
            }
        }
        expect([...seen]).toEqual(expect.arrayContaining(['falhult', 'skanevagen', 'vag23']));
    });
    it('are told a length no train is longer than', () => {
        for (const k of CASES) for (const p of made(k).plans) expect(longestOf(p.call), p.call.id).toBeGreaterThanOrEqual(p.length);
    });
});

it('the Velt server works out the same (server/tests/crossings.test.velt compares the same numbers)', () => {
    const trains = sampleTrains(now), all = closingsOf(file, trains, sampleOthers(trains), [], 0);
    expect([all.length, all.reduce((n, c) => n + Math.round((c.warn - now) / 100) + Math.round((c.up - now) / 100), 0)]).toEqual([44, 4422980]);
});
