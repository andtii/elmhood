// The main signals on the real tracks (signals.ts): beside their own track and clear of the others, and green for whoever passes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleTrains } from '@elmhood/protocol';
import { nearestTrack, rail, type RailData } from '../world/rail/railData.ts';
import { getCatenary } from '../world/rail/trackMesh.ts';
import { makePlans, poseAt, type Pose } from './plan.ts';
import { isGreen, signalsOf } from './signals.ts';

const dio = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData;
const graphs = [['Älmhult', rail], ['the line', dio]] as const;

describe('the main signals', () => {
    it.each(graphs)('stand beside their own track, clear of every other and of the masts: %s', (_, data) => {
        const masts = getCatenary(data).masts, all = signalsOf(data, masts), wrong: string[] = [];
        expect(all.length).toBeGreaterThan(12);
        for (const s of all) {
            const n = nearestTrack(s.x, s.z, 4, undefined, data)!, off = Math.hypot(s.x - s.tx, s.z - s.tz);
            if (off < 2.55 || off > 3.25 || n.d < 2.25) wrong.push(`${s.x.toFixed(0)}, ${s.z.toFixed(0)}: ${off.toFixed(2)} from its own, ${n.d.toFixed(2)} from the nearest`);
            if (masts.some((m) => Math.hypot(m.x - s.x, m.z - s.z) < 1.15)) wrong.push(`${s.x.toFixed(0)}, ${s.z.toFixed(0)}: in a mast`);
        }
        expect(wrong).toEqual([]);
    });
    it('there is one for each way out of each of Älmhult\'s tracks with a platform', () => {
        const near = signalsOf(rail).filter((s) => Math.abs(s.z - 90) < 260);
        expect(near.filter((s) => s.dz < 0).length).toBeGreaterThanOrEqual(3);
        expect(near.filter((s) => s.dz > 0).length).toBeGreaterThanOrEqual(3);
    });
    it('no train passes one that is red, and it is red behind every train', () => {
        const t0 = Date.parse('2026-12-08T06:30:00Z'), plans = makePlans(sampleTrains(t0)), all = signalsOf(rail, getCatenary(rail).masts), pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
        let passed = 0; const wrong: string[] = [];
        for (const p of plans) for (const s of all) {
            // when its front gets to the signal, to a quarter of a second
            let last = false;
            for (let t = p.t0; t <= p.t1; t += 1000) {
                const q = poseAt(p, t, pose);
                if (!q) continue;
                const green = isGreen(s, [p], t);
                if (last && !green) {
                    passed++;
                    const front = q.line.pts; let near = Infinity;
                    const i = q.line.cum.findIndex((c) => c >= q.head), a = front[Math.max(0, i - 1)]!, b = front[Math.max(1, i)]!, f = (q.head - q.line.cum[Math.max(0, i - 1)]!) / (q.line.cum[Math.max(1, i)]! - q.line.cum[Math.max(0, i - 1)]! || 1);
                    near = Math.hypot(a[0] + (b[0] - a[0]) * f - s.tx, a[2] + (b[2] - a[2]) * f - s.tz);
                    if (near > q.v + 1) wrong.push(`${p.call.id}: went red ${near.toFixed(0)} m from its front at ${q.v.toFixed(0)} m/s`);
                }
                last = green;
            }
        }
        expect(wrong).toEqual([]);
        expect(passed).toBeGreaterThan(30);
    });
    it('is red with nobody about', () => { for (const s of signalsOf(rail)) expect(isGreen(s, [], 0)).toBe(false); });
});
