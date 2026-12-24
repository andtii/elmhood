import { describe, expect, test } from 'vitest';
import { ground, makeWorld } from './features.ts';
import { DT, newRider, NO_INPUT, step, type Event } from './sim.ts';
import { makeField } from './terrain.ts';

const w = makeWorld(makeField());

describe('caught against the rocks', () => {
    test('nobody is left standing: one starts again up the track, and what was won is kept', () => {
        const left: string[] = []; let backs = 0;
        // straight at a rock in every sixty, pushing on and only sliding
        for (let i = 0; i < w.rocks.length; i += 60) for (const lean of [0, 1]) for (const dx of [-2, 0, 2]) {
            const q = w.rocks[i]!, r = newRider(w, i % 120 ? 'ski' : 'board', q.x + dx, q.z - 30); r.score = 700; r.jumps = 5;
            for (let t = 0; t < 12; t += DT) {
                const ev: Event[] = [], x = r.x, z = r.z; step(w, r, { ...NO_INPUT, lean }, ev);
                if (!ev.some((e) => e.type === 'back')) continue;
                backs++; expect(r.score).toBeGreaterThanOrEqual(700); expect(r.jumps & 5).toBe(5); expect(Math.hypot(r.x - x, r.z - z)).toBeGreaterThan(1.9);
            }
            const g = ground(w, r.x, r.z, [0, 0, 0]), by = w.near(r.x, r.z).some((s) => Math.hypot(s.x - r.x, s.z - r.z) < s.r + 0.5);
            // (down in the valley one just stops: there it is uphill on every side)
            if (by && r.still > 2 && (lean || Math.hypot(g[1]!, g[2]!) > 0.12)) left.push(`${r.x.toFixed(0)}, ${r.z.toFixed(0)}`);
        }
        expect(left).toEqual([]); expect(backs).toBeGreaterThan(10);
    }, 60000);
    test('who rides the same line at the same rock over and over gets past it in the end', () => {
        const q = w.rocks.find((k) => k.z > 1900 && Math.hypot(k.x + 38, k.z - 1921) < 2)!, r = newRider(w, 'ski', q.x, q.z - 25); let backs = 0;
        for (let t = 0; t < 60 && r.z < q.z + 15; t += DT) {
            const ev: Event[] = []; let d = r.yaw - (r.z < q.z ? Math.atan2(q.x - r.x, q.z - r.z) : 0); d -= Math.round(d / 6.2832) * 6.2832;
            step(w, r, { ...NO_INPUT, steer: Math.max(-1, Math.min(1, d * 2.6)), lean: 1 }, ev); backs += ev.filter((e) => e.type === 'back').length;
        }
        expect(r.z).toBeGreaterThan(q.z + 14); expect(backs).toBeLessThanOrEqual(3);
    });
    test('who brakes beside a rock stands there as long as they like', () => {
        const q = w.rocks.find((k) => k.kind === 0)!, r = newRider(w, 'ski', q.x, q.z - q.size - 0.6), ev: Event[] = [];
        for (let t = 0; t < 6; t += DT) step(w, r, { ...NO_INPUT, lean: -1 }, ev);
        expect(ev.some((e) => e.type === 'back')).toBe(false);
    });
});
