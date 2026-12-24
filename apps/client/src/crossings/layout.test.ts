import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { barrierAt, BARRIER_DOWN, BARRIER_UP, NEVER, type Closing } from '@elmhood/protocol';
import { ARM_Y, lampsAt, layoutOf, ringsAt, seenFrom } from './layout.ts';
import { armMatrix } from './model.ts';
import { CROSSINGS } from './store.ts';
import { line, project, type RailData } from '../world/rail/railData.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const tracks = (JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData).edges.map((e) => line(e.pts));

describe('what stands at a level crossing', () => {
    it.each(CROSSINGS.map((c) => [c.id, c] as const))('%s: posts off the road, clear of the tracks; barriers over the road, meeting in the middle', (_, c) => {
        const l = layoutOf(c), dx = c.dir[0]!, dz = c.dir[1]!;
        const of = (x: number, z: number) => ({ along: (x - c.x) * dx + (z - c.z) * dz, side: -(x - c.x) * dz + (z - c.z) * dx });
        const clear = (x: number, z: number) => Math.min(...tracks.map((t) => project(t, x, z).d));
        for (const p of l.posts) { expect(Math.abs(of(p.x, p.z).side)).toBeGreaterThan(c.half + 0.5); expect(clear(p.x, p.z)).toBeGreaterThan(2.5); }
        for (const a of l.arms) { expect(clear(a.x, a.z)).toBeGreaterThan(2.5); expect(clear(a.x + a.dx * a.len, a.z + a.dz * a.len)).toBeGreaterThan(2.5); }
        for (const g of l.gantries) for (const p of [g.a, g.b]) expect(clear(...p)).toBeGreaterThan(2.5);
        // the cabinet well off the road and the tracks; a stop line across the lane one comes in, before the barrier
        expect(Math.abs(of(l.cabinet.x, l.cabinet.z).side)).toBeGreaterThan(c.half + 3); expect(clear(l.cabinet.x, l.cabinet.z)).toBeGreaterThan(3);
        for (const { a, b, nx, nz } of l.stops) {
            const s = Math.sign(nx * dx + nz * dz), [p, q] = [of(...a), of(...b)];
            for (const e of [p, q]) { expect(e.along * s).toBeGreaterThan(c.line + 0.5); expect(e.side * -s).toBeGreaterThan(0.1); expect(Math.abs(e.side)).toBeLessThan(c.half); }
            expect(Math.abs(p!.side - q!.side)).toBeGreaterThan(2);
        }
        for (const s of [1, -1]) {
            // the way in is shut: right of the middle for whoever comes from this side; the whole road with full barriers
            const at = (a: (typeof l.arms)[number]) => of(a.x, a.z).along - (c.path && of(a.x, a.z).side > c.half + 1 ? c.path.at : 0);
            const spans = l.arms.filter((a) => Math.sign(at(a)) === s).map((a) => [of(a.x, a.z).side, of(a.x + a.dx * a.len, a.z + a.dz * a.len).side].sort((p, q) => p - q));
            const shut = (side: number) => spans.some(([p, q]) => side > p! - 0.15 && side < q! + 0.15);
            for (let u = 0.2; u <= c.half; u += 0.2) { expect(shut(-s * u)).toBe(c.barriers !== 'none'); expect(shut(s * u)).toBe(c.barriers === 'full'); }
            if (c.path) for (const k of [-1, 0, 1]) expect(shut(c.path.side + k * c.path.half)).toBe(true);
        }
    });
    it('a barrier lies over the road when down, and points at the sky when up', () => {
        const a = layoutOf(CROSSINGS[0]!).arms[0]!, tip = (down: number) => new Vector3(a.len, 0, 0).applyMatrix4(armMatrix(a, 100, down, new Matrix4()));
        const low = tip(1), high = tip(0);
        expect(low.x).toBeCloseTo(a.x + a.dx * a.len, 2); expect(low.z).toBeCloseTo(a.z + a.dz * a.len, 2); expect(low.y).toBeCloseTo(100 + ARM_Y, 5);
        expect(high.y).toBeGreaterThan(100 + ARM_Y + a.len * 0.98);
    });
    it('white while open; red in turns from the light until the barriers are up; the bell until they are down', () => {
        const c: Closing = { id: 'a', warn: 10_000, down: 20_000, from: 50_000, to: 60_000, up: 67_000 }, all = [c];
        expect(lampsAt(all, 'a', 9_000).red).toBe(0);
        expect([9_100, 9_800].map((t) => lampsAt(all, 'a', t).white).sort()).toEqual([false, true]);
        for (const t of [10_000, 30_000, 67_000 + BARRIER_UP - 100]) {
            expect(lampsAt(all, 'a', t).white).toBe(false);
            expect([lampsAt(all, 'a', t).red, lampsAt(all, 'a', t + 500 > 67_000 + BARRIER_UP ? t - 500 : t + 500).red].sort()).toEqual([1, 2]);
        }
        expect(lampsAt(all, 'a', 67_000 + BARRIER_UP).red).toBe(0);
        expect([9_999, 10_000, 20_000 + BARRIER_DOWN - 1, 20_000 + BARRIER_DOWN, 70_000].map((t) => ringsAt(all, 'a', t))).toEqual([false, true, true, false, false]);
        expect(lampsAt(all, 'b', 30_000).red).toBe(0);
    });
    it('shows a lamp\'s glow only to who comes towards it', () => {
        const l = layoutOf(CROSSINGS.find((c) => c.id === 'vag23')!), lit = l.posts.filter((p) => p.lights);
        expect(lit.length).toBe(2);
        lit.forEach((p, i) => {
            expect(seenFrom(l, p.x + p.nx * 40, p.z + p.nz * 40)).toBe(1 << i);
            expect(seenFrom(l, p.x - p.nx * 40, p.z - p.nz * 40) & (1 << i)).toBe(0);
        });
    });
    it('without barriers: a post on the right of each way in, red and ringing until the train has gone', () => {
        const l = layoutOf({ ...CROSSINGS[0]!, path: undefined, barriers: 'none' });
        expect([l.arms.length, l.posts.length, l.posts.every((p) => p.lights)]).toEqual([0, 2, true]);
        const all: Closing[] = [{ id: 'a', warn: 10_000, down: NEVER, from: 35_000, to: 60_000, up: 67_000 }];
        for (const t of [10_000, 40_000, 66_999]) { expect(lampsAt(all, 'a', t).red).toBeGreaterThan(0); expect(ringsAt(all, 'a', t)).toBe(true); expect(barrierAt(all, 'a', t)).toBe(0); }
        expect([lampsAt(all, 'a', 67_000).red, ringsAt(all, 'a', 67_000)]).toEqual([0, false]);
    });
});
