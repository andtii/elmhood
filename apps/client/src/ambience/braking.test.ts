// The brakes sing on the last stretch before a stop: Älmhult's and the towns' on the line alike,
// once trains/line.ts has added the line's run before and after Älmhult's part of the plan.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sampleTrains, sampleOthers, type TrainCall } from '@elmhood/protocol';
import type { RailData } from '../world/rail/railData.ts';
import { makePlans, poseAt, type Pose } from '../trains/plan.ts';
import { onLine, type LineStop } from '../trains/line.ts';
import { braking } from './town.ts';

const lineData = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const now = Date.parse('2026-12-08T13:05:00Z');
const trains = sampleTrains(now), others = sampleOthers(trains);
const callsOf = (id: string) => new Map<string, TrainCall>(others.flatMap((b) => b.trains.filter((c) => c.id === id).map((c) => [b.station, c] as [string, TrainCall])));
const pose = (): Pose => ({ line: null as never, head: 0, v: 0, flipped: false });
/** When the squeal is heard (townSounds.ts): slow, moving, braking for a stop. */
const squeals = (phases: Parameters<typeof braking>[0], v: number, stand: boolean | undefined, t: number) => !stand && v > 0.5 && v < 7 && braking(phases, t);

describe('the brake squeal', () => {
    const kn = trains.find((c) => c.kind === 'krosatag' && c.dir === 'N')!;
    const alone = makePlans([kn])[0]!;
    const plan = onLine(alone, lineData, callsOf(kn.id));
    const stands = plan.phases.filter((p) => p.stand);

    it('is heard coming into Älmhult with the line added, as without it', () => {
        const arr = alone.phases.find((p) => p.stand)!.from;
        let heard = 0;
        for (let t = arr - 20000; t < arr; t += 250) {
            const a = poseAt(alone, t, pose())!, b = poseAt(plan, t, pose())!;
            expect(squeals(plan.phases, b.v, b.stand, t)).toBe(squeals(alone.phases, a.v, a.stand, t));
            if (squeals(plan.phases, b.v, b.stand, t)) heard++;
        }
        expect(heard).toBeGreaterThan(4);
        // what it was before: the first phase is now the line's, long over when it comes into Älmhult
        expect(plan.phases[0]!.to).toBeLessThan(arr - 60000);
    });

    it('is heard coming into each of the towns\' stops on the line, and nowhere it runs on', () => {
        const atTowns = stands.filter((s) => s.to <= alone.t0 || s.from >= alone.t1);
        expect(atTowns.length).toBeGreaterThan(0);
        for (const s of atTowns) {
            let heard = 0;
            for (let t = s.from - 20000; t < s.from; t += 250) {
                const q = poseAt(plan, t, pose());
                if (q && squeals(plan.phases, q.v, q.stand, t)) heard++;
            }
            expect(heard, `the stop at ${s.from}`).toBeGreaterThan(4);
        }
        // leaving a stop, or running at speed, it is quiet
        for (let t = plan.t0; t < plan.t1; t += 1000) {
            const q = poseAt(plan, t, pose());
            if (!q || q.stand) continue;
            if (stands.some((s) => t >= s.to && t < s.to + 30000)) expect(braking(plan.phases, t)).toBe(false);
        }
    });

    it('is not heard from a train that only passes', () => {
        const pass = trains.find((c) => c.pass);
        if (!pass) return;
        const p = onLine(makePlans([pass])[0]!, lineData, callsOf(pass.id));
        for (let t = p.t0; t < p.t1; t += 1000) expect(braking(p.phases, t)).toBe(false);
    });
});
