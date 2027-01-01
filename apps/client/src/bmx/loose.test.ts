import { describe, expect, it } from 'vitest';
import { LOOSE, Level } from './level.ts';
import { Furniture, SHAPE } from './loose.ts';

const l = new Level(), DT = 1 / 120;
describe('the furniture that flies', () => {
    it('stands on a floor from the start, with nothing in its way', () => {
        for (const p of LOOSE) { const s = `${p.kind} at ${p.x.toFixed(1)}, ${p.y}, ${p.z.toFixed(1)}`, r = SHAPE[p.kind].reach; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] as const) { expect(l.ground(p.x + a, p.z + b, p.y, 0.2).h, s).toBeCloseTo(p.y); expect(l.solid(p.x + a, p.z + b, p.y, 0.05, 1), s).toBeNull(); } }
        for (const [i, p] of LOOSE.entries()) for (const o of LOOSE.slice(i + 1)) if (Math.abs(p.y - o.y) < 1) expect(Math.hypot(p.x - o.x, p.z - o.z), `${p.x} ${p.z}`).toBeGreaterThan(0.6);
    });
    it('is still until one rides into it, flies, and comes to rest on the floor', () => {
        for (const kind of ['chair', 'stool', 'table'] as const) for (const v of [3, 8, 18]) for (const off of [0, 0.3]) {
            const f = new Furniture(l, [{ kind, x: 0, y: 22.5, z: -9, yaw: 0.4, tint: '' }]), p = f.pieces[0]!, far = { x: 0, y: 22.5, z: -9 }; for (let t = 0; t < 1; t += DT) f.step(DT, far); expect(f.awake).toBe(0); expect(p.x).toBe(0);
            expect(f.ram(-0.6, 22.5, -9 + off, v, 0)).toBeGreaterThan(1); let top = 0, t = 0; for (; t < 9 && f.awake; t += DT) { f.step(DT, far); top = Math.max(top, p.y); }
            expect(t, `${kind} ${v} rests`).toBeLessThan(8); expect(p.x).toBeGreaterThan(0.3); expect(p.y).toBeGreaterThan(22.5); expect(p.y).toBeLessThan(24.2); expect(top).toBeLessThan(26.5); expect(Math.hypot(...p.q)).toBeCloseTo(1);
        }
    });
    it('goes over like skittles', () => { const row = [0, 1, 2].map((i) => ({ kind: 'chair' as const, x: i * 0.75, y: 22.5, z: -9, yaw: 1.57, tint: '' })), f = new Furniture(l, row); f.ram(-0.6, 22.5, -9, 9, 0); for (let t = 0; t < 4; t += DT) f.step(DT, { x: 0, y: 22.5, z: -9 }); expect(f.pieces.every((p) => Math.abs(p.x - p.home.x) > 0.05)).toBe(true); });
    it('is put back when nobody is there to see it', () => { const f = new Furniture(l, [{ kind: 'chair', x: 0, y: 22.5, z: -9, yaw: 0, tint: '' }]), p = f.pieces[0]!; f.ram(-0.6, 22.5, -9, 9, 0); for (let t = 0; t < 60; t += DT) f.step(DT, { x: 0, y: 22.5, z: -9 }); expect(p.x).not.toBe(0); for (let t = 0; t < 1; t += DT) f.step(DT, { x: 20, y: -4, z: 80 }); expect(p.x).toBe(0); });
});
