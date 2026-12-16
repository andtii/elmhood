import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAST, TRICK_S, castPose } from './cast.ts';
import { COSTUMES } from '../kuller/costume.ts';

const tile = (id: string) => JSON.parse(readFileSync(`${process.cwd()}/../../town/tiles/${id}/tile.gen.json`, 'utf8')) as { buildings: { footprint: [number, number][] }[] };
const rings = [...tile('+0_+0').buildings, ...tile('-1_+0').buildings].map((b) => b.footprint);

const inside = (x: number, z: number, r: [number, number][]) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, az] = r[i]!, [bx, bz] = r[j]!;
        if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c;
    }
    return c;
};
const toSeg = (x: number, z: number, a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
};
const clearance = (x: number, z: number) => {
    let m = Infinity;
    for (const r of rings) {
        if (inside(x, z, r)) return -1;
        for (let i = 0; i < r.length; i++) m = Math.min(m, toSeg(x, z, r[i]!, r[(i + 1) % r.length]!));
    }
    return m;
};

describe('hjältedagen: the cast', () => {
    it('every loop keeps 3 m from the buildings', () => {
        for (const m of CAST) {
            for (let i = 0; i < m.loop.length; i++) {
                const a = m.loop[i]!, b = m.loop[(i + 1) % m.loop.length]!;
                for (let u = 0; u <= 1; u += 0.02) expect(clearance(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u), m.id).toBeGreaterThanOrEqual(2.9);
            }
        }
    });
    it('everyone wears a costume there is', () => {
        for (const m of CAST) expect(COSTUMES[m.costume], m.id).toBeDefined();
    });
    it('walks steadily, stands still for the trick, and is the same for every client', () => {
        const m = CAST[1]!, cycle = (m.every + TRICK_S) * 1000, t0 = Math.ceil(1.8e12 / cycle) * cycle;
        const a = castPose(m, t0 + 1000), b = castPose(m, t0 + 1100);
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(m.speed * 0.1, 1);
        expect(a.trick).toBe('');
        const s1 = castPose(m, t0 + m.every * 1000 + 500), s2 = castPose(m, t0 + m.every * 1000 + 3500);
        expect(s1.trick).toBe(m.trick);
        expect(s1.trickT).toBeCloseTo(0.5, 5);
        expect(s2.x).toBeCloseTo(s1.x, 6);
        expect(s2.z).toBeCloseTo(s1.z, 6);
        expect(castPose(m, t0 + 1000)).toEqual(a);
    });
    it('faces the way it walks', () => {
        const m = CAST[2]!;
        for (let t = 1.8e12; t < 1.8e12 + 60000; t += 700) {
            const p = castPose(m, t), q = castPose(m, t + 50);
            if (p.trick || q.trick || Math.hypot(q.x - p.x, q.z - p.z) < 0.01) continue;
            expect(-Math.sin(p.yaw) * (q.x - p.x) - Math.cos(p.yaw) * (q.z - p.z)).toBeGreaterThan(0);
        }
    });
});
