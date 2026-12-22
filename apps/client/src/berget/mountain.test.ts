import { expect, test } from 'vitest';
import { gunzipSync, gzipSync } from 'node:zlib';
import { bake, type Baked } from './bake.ts';
import { packMountain, unpackMountain } from './mountain.ts';

test('the mountain out of its file is the one that was worked out', () => {
    const a = bake(), file = gzipSync(packMountain(a), { level: 9 }), b = unpackMountain(new Uint8Array(gunzipSync(file)));
    expect(file.length).toBeLessThan(3e6);
    // what is ridden on is the same to the last bit
    const same = (p: ArrayLike<number>, q: ArrayLike<number>) => { if (p.length !== q.length) return -2; for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return i; return -1; };
    expect(same(a.field.h, b.field.h)).toBe(-1); expect(same(a.field.piste, b.field.piste)).toBe(-1);
    expect(same(a.far.idx, b.far.idx)).toBe(-1); expect(same(a.bumps, b.bumps)).toBe(-1); expect(same(a.grain, b.grain)).toBe(-1);
    // what is only seen is as good as the same
    const H = (v: number) => { const e = (v >> 10) & 31, m = v & 1023; return (v & 32768 ? -1 : 1) * (e ? (1 + m / 1024) * 2 ** (e - 15) : (m / 1024) * 2 ** -14); };
    const off = (p: ArrayLike<number>, q: ArrayLike<number>, f = (v: number) => v) => { let w = p.length === q.length ? 0 : 1e9; for (let i = 0; i < p.length; i++) w = Math.max(w, Math.abs(f(p[i]!) - f(q[i]!))); return w; };
    expect(off(a.lie, b.lie, H)).toBeLessThan(0.006); expect(off(a.kind, b.kind)).toBeLessThan(5);
    expect(off(a.far.pos, b.far.pos)).toBeLessThan(0.03); expect(off(a.far.nor, b.far.nor)).toBeLessThan(0.12);
}, 60000);
test('a file cut short, or of another kind, is told apart', () => { expect(() => unpackMountain(new Uint8Array(64))).toThrow(); expect(() => unpackMountain(null as unknown as Baked as never)).toThrow(); });
