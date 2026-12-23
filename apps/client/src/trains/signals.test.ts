// The main signals on the real tracks (signals.ts): beside their own track and clear of the others, and green for whoever passes.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleTrains, segDist, tileId, tileOfWorld } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { nearestTrack, rail, type RailData } from '../world/rail/railData.ts';
import { getCatenary } from '../world/rail/catenary.ts';
import { makePlans, poseAt, type Pose } from './plan.ts';
import { cabinetsOf, isGreen, signalsOf } from './signals.ts';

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
    it.each(graphs)('have a cabinet out along the line, clear of the tracks and of whatever is on the town\'s ground there: %s', (_, data) => {
        const masts = getCatenary(data).masts, all = cabinetsOf(signalsOf(data, masts), data, masts), wrong: string[] = [];
        expect(all.length).toBeGreaterThan(0);
        for (const c of all) {
            const say = (what: string) => wrong.push(`${c.x.toFixed(0)}, ${c.z.toFixed(0)}: ${what}`);
            if (nearestTrack(c.x, c.z, 3.3, undefined, data)) say('by a track');
            const { tx, ty } = tileOfWorld(c.x, c.z), f = resolve(process.cwd(), '../../town/tiles', tileId(tx, ty), 'tile.gen.json');
            if (!existsSync(f)) continue;
            const t = JSON.parse(readFileSync(f, 'utf8')) as GenTile;
            if (t.roads.some((r) => r.pts.some((p, i) => i && segDist(c.x, c.z, r.pts[i - 1]!, p) < r.width / 2 + 1.2))) say('on a road');
            if (t.buildings.some((b) => b.footprint.some((p, i, all) => segDist(c.x, c.z, p, all[(i + 1) % all.length]!) < 1.5))) say('by a house');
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
