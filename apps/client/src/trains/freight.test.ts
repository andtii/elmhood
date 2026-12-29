import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { BRANCH_LEAD, BRANCH_SPEED, branchRun, FREIGHT_GONE, FREIGHT_HIDDEN, FREIGHT_LEAD, FREIGHT_SPEED, sampleTrains, sampleOthers, type FreightRun } from '@elmhood/protocol';
import { at, rail, type RailData } from '../world/rail/railData.ts';
import { consist, TD_UNITS } from './consist.ts';
import { strokes } from './cars/words.ts';
import { CARS } from './models.ts';
import { freightCall, goneFrom, makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { onLine, type LineStop } from './line.ts';

const town = (f: string) => resolve(process.cwd(), '../../town', f);
const lineData = JSON.parse(readFileSync(town('line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const tiles = readdirSync(town('tiles')).map((t) => t.split('_').map(Number)).filter((t) => t.length === 2 && t.every(Number.isFinite)) as [number, number][];
/** How far a point is from the nearest tile there is. */
const fromTiles = (x: number, z: number) => Math.min(...tiles.map(([tx, ty]) => Math.hypot(Math.max(250 * tx - x, 0, x - 250 * (tx + 1)), Math.max(-250 * (ty + 1) - z, 0, z + 250 * ty))));
const T = Date.parse('2026-12-08T13:05:00Z');
const run = (o: Partial<FreightRun> = {}): FreightRun => ({ id: 'gods-N-1', dir: 'N', at: T, load: 'box', wagons: 22, ...o });
const planned = (r: FreightRun): Plan => onLine(makePlans([freightCall(r)])[0]!, lineData, new Map());
const pose = (): Pose => ({ line: null!, head: 0, v: 0, flipped: false });
const where = (p: Plan, t: number, back = 0) => { const q = poseAt(p, t, pose()); return q && at(q.line, q.head - back, { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 }); };

/** The branch's, with the rails as they are now (the whole way, as a player out of Älmhult has them). */
const down = (dir: string): Plan => { const r = branchRun('olof', dir, T, 'coil', 20); return goneFrom(planned(r), r.off, r.on); };

describe('the freight trains of the branch to Olofström', () => {
    it('run between the branch and the main line to the north, past the station at their time', () => {
        for (const dir of ['N', 'S']) {
            const p = down(dir), far = where(p, dir === 'S' ? p.t1 - 60000 : p.t0 + 60000)!, s = where(p, T)!;
            expect(Math.hypot(s.x, s.z)).toBeLessThan(60);
            expect(far.x).toBeGreaterThan(4000); expect(far.z).toBeGreaterThan(7000);
            for (let t = p.t0 + 500; t < p.t1; t += 5000) expect(poseAt(p, t, pose())?.v).toBeCloseTo(BRANCH_SPEED, 6);
            expect(p.t0).toBeGreaterThan(T - BRANCH_LEAD);
        }
    });
    it('come and go on the main line where no town sees them', () => {
        for (const dir of ['N', 'S']) {
            const p = down(dir), t = dir === 'S' ? p.t0 + 1 : p.t1 - 1;
            for (let back = 0; back <= p.length; back += 50) {
                const w = where(p, t, back)!;
                expect(w.z).toBeLessThan(-5000);
                expect(fromTiles(w.x, w.z), `${dir}, ${back} m back`).toBeGreaterThan(1250);
            }
            expect(poseAt(p, dir === 'S' ? t - 2 : t + 2, pose())).toBeNull();
        }
    });
    it('are drawn by a diesel: the branch has no wire', () => {
        expect(consist(freightCall(branchRun('olof', 'S', T, 'coil', 20)))[0]!.type).toBe('diesel');
        expect(rail.edges.filter((e) => e.kind === 'branch').every((e) => !e.electrified)).toBe(true);
    });
});

describe('the freight trains', () => {
    it('are what they carry: a loco and wagons of that kind, the same for everyone', () => {
        for (const [load, types] of [['coil', ['coilRed', 'coilBlue']], ['box', ['boxRed', 'boxMixed']], ['timber', ['timber']]] as const) {
            const cars = consist(freightCall(run({ load, wagons: 18 })));
            expect(cars[0]!.type).toBe('rd2');
            expect(cars.length).toBe(19);
            for (const c of cars.slice(1)) expect(types).toContain(c.type);
            expect(new Set(cars.slice(1).map((c) => c.type)).size).toBe(types.length);
            expect(cars).toEqual(consist(freightCall(run({ load, wagons: 18 }))));
        }
        expect(Object.keys(CARS).some((k) => /^(loco|wagon)/.test(k))).toBe(false);
    });
    it('pass at their time, at their speed, and are told of as long as they are on the line', () => {
        for (const dir of ['N', 'S']) {
            const p = planned(run({ dir }));
            expect(p.phases.some((ph) => ph.stand)).toBe(false);
            expect(p.t0).toBeGreaterThan(T - FREIGHT_LEAD);
            expect(p.t1).toBeLessThan(T + FREIGHT_GONE);
            for (let t = p.t0 + 500; t < p.t1; t += 5000) expect(poseAt(p, t, pose())?.v).toBeCloseTo(FREIGHT_SPEED, 6);
            const s = where(p, T)!;
            expect(Math.hypot(s.x, s.z)).toBeLessThan(60);
        }
    });
    it('give way only where nobody sees them: off the line that is drawn, or the whole train farther than one can see from every tile', () => {
        for (const dir of ['N', 'S']) for (const s of FREIGHT_HIDDEN) {
            const off = T + ((dir === 'N' ? s : -s) / FREIGHT_SPEED) * 1000, p = goneFrom(planned(run({ dir })), off);
            for (let back = 0; back <= p.length; back += 50) {
                const w = where(p, off - 1, back);
                if (!w) continue;         // past the line's end: not drawn
                expect(fromTiles(w.x, w.z), `${dir} ${s}, ${back} m back`).toBeGreaterThan(1250);
            }
            expect(poseAt(p, off + 1, pose())).toBeNull();
        }
        expect(goneFrom(planned(run()), undefined).t1).toBe(planned(run()).t1);
    });
    it('are in no list of trains: the boards, the announcements and the rides read those', () => {
        const trains = sampleTrains(T);
        for (const c of [...trains, ...sampleOthers(trains).flatMap((b) => b.trains)]) expect(c.kind).not.toBe('freight');
    });
    it('are drawn on the branch by a diesel with the number of a real one, the same for everybody', () => {
        const loco = (id: string) => consist(freightCall(branchRun(id, 'S', T, 'coil', 20)))[0]!, ids = Array.from({ length: 60 }, (_, i) => `olof-S-${i}`);
        for (const id of ids) { expect(loco(id).type).toBe('diesel'); expect(loco(id).number).toBe(loco(id).number); }
        expect([...new Set(ids.map((id) => Number(loco(id).number)))].sort()).toEqual(TD_UNITS);
    });
    it('have their owner\'s name written with whole strokes', () => {
        for (const word of ['green', 'cargo']) for (const round of [true, false]) for (const q of strokes(word, round)) for (const p of q) {
            expect(Number.isFinite(p[0] + p[1])).toBe(true);
            expect(p[0]).toBeGreaterThan(-0.5); expect(p[0]).toBeLessThan(5 * 4.85);
            expect(p[1]).toBeGreaterThan(-2.2); expect(p[1]).toBeLessThan(5.1);
        }
    });
});
