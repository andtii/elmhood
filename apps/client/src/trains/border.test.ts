// A train past the kommun's border: out of sight before its line ends, and at a train's speed until then.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { branchRun, profileOf, sampleTrains, type FreightRun, type TrainCall } from '@elmhood/protocol';
import { at, type RailData } from '../world/rail/railData.ts';
import { outside } from '../world/border.ts';
import { light } from '../world/light/state.ts';
import { freightCall, makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { FOLLOWED, onLine, type LineStop } from './line.ts';
import { carShown } from './lineGraph.ts';

const town = (f: string) => resolve(process.cwd(), '../../town', f);
const lineData = JSON.parse(readFileSync(town('line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const tiles = new Set(readdirSync(town('tiles')));
const sign = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const drawn = (x: number, z: number) => tiles.has(`${sign(Math.floor(x / 250))}_${sign(Math.ceil(-z / 250) - 1)}`);
const now = Date.parse('2026-12-08T13:05:00Z');
const run = (o: Partial<FreightRun>): FreightRun => ({ id: 'gods-S-1', dir: 'S', at: now, load: 'timber', wagons: 24, ...o });
const calls: TrainCall[] = [...sampleTrains(now), freightCall(run({})), freightCall(run({ id: 'gods-N-1', dir: 'N' })), freightCall(branchRun('olof-S-1', 'S', now, 'coil', 20)), freightCall(branchRun('olof-N-1', 'N', now, 'coil', 20))];
const planned = (c: TrainCall): Plan => onLine(makePlans([c])[0]!, lineData, new Map(), drawn);
const pose = (): Pose => ({ line: null!, head: 0, v: 0, flipped: false });
const o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
/** Its highest speed: its kind's, or the one it passes Älmhult at. */
const own = (c: TrainCall) => Math.max(profileOf(c.kind).V, ...makePlans([c])[0]!.phases.map((ph) => ph.v(ph.to)));
/** Where the middle of the train is, which Trains.tsx goes by. */
const middle = (p: Plan, t: number) => { const q = poseAt(p, t, pose())!; return { ...at(q.line, Math.max(0, Math.min(q.line.len, q.head - p.length / 2)), o) }; };

describe('a train past the border', () => {
    it('comes and goes where nobody in the kommun sees it, the longest too', () => {
        let longest = 0;
        const ends = { north: 0, south: 0 };
        for (const c of calls) {
            const p = planned(c);
            longest = Math.max(longest, p.length);
            // the first and the last moment of its run, at the line's two ends
            for (const t of [p.t0 + 1, p.t1 - 1]) {
                const m = middle(p, t);
                if (Math.abs(m.z) < 4700) continue;       // (it starts or turns in Älmhult)
                ends[m.z < 0 ? 'north' : 'south']++;
                // nobody is let past the border: the nearest one can stand is on it
                expect(outside(m.x, m.z), c.id).toBeGreaterThan(FOLLOWED + p.length);
            }
        }
        expect(ends.north).toBeGreaterThan(10);
        expect(ends.south).toBeGreaterThan(10);
        expect(longest).toBeGreaterThan(400);
    });
    it('has ground under it all the way, so it is drawn until it is that far off', () => {
        light.far = new Set(readdirSync(town('far')).filter((q) => q.endsWith('.bin')).map((q) => q.slice(0, -4)));
        const bare = lineData.edges.filter((e) => e.kind === 'main').flatMap((e) => e.pts).filter(([x, , z]) => !carShown(x, z));
        expect(bare).toEqual([]);
    });
    it('drives out at its own speed, whatever Älmhult\'s times did', () => {
        let runs = 0;
        const fast: string[] = [];
        for (const c of calls.filter((q) => q.dir === 'S' && !q.canceled)) for (const late of [-120, -30, 0, 30, 60, 90, 240]) {
            const dep = c.dep ?? c.arr;
            if (dep == null) continue;
            const p = planned({ ...c, lineDep: dep - late * 1000 }), V = own(c);
            let last: { x: number; z: number } | null = null, most = 0, jump = 0;
            for (let t = p.t0; t < p.t1; t += 1000) {
                const q = poseAt(p, t, pose());
                const w = q && at(q.line, Math.min(q.line.len, q.head), o), here = w && { x: w.x, z: w.z };
                if (last && here && here.z > 2000) { runs++; most = Math.max(most, q!.v); jump = Math.max(jump, Math.hypot(here.x - last.x, here.z - last.z)); }
                last = here;
            }
            if (most > V + 0.01 || jump > V + 1) fast.push(`${c.id}, settled ${late} s before: ${most.toFixed(1)} m/s, ${jump.toFixed(0)} m in a second (its own ${V})`);
        }
        expect(fast).toEqual([]);
        expect(runs).toBeGreaterThan(1000);
    });
});
