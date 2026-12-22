// Where a path meets another path, a drive, a square, a street or a zebra only one surface is there (layers.ts).
// Every tile of the town is looked at in everyTile.test.ts.
import { describe, expect, it } from 'vitest';
import { SurfaceBuilder, tint } from './builder.ts';
import { Layers } from './layers.ts';
import { SURF } from './surf.ts';

describe('Layers', () => {
    /** a flat square from (x, 0) to (x + 2, 2) at height y */
    const square = (x: number, y: number, solid = false) => {
        const b = new SurfaceBuilder(), v = [[0, 0], [2, 0], [2, 2], [0, 2]].map(([a, c]) => b.v(x + a!, y, c!, 0, 1, 0, tint('#888888'), x + a!, c!, SURF.gravel, 0.95));
        b.triUp(v[0]!, v[1]!, v[2]!, solid); b.triUp(v[0]!, v[2]!, v[3]!, solid);
        return b;
    };
    const area = (b: SurfaceBuilder, idx = b.idx) => {
        let s = 0;
        for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => [b.pos[idx[i + k]! * 3]!, b.pos[idx[i + k]! * 3 + 2]!]); s += ((r![0]! - p![0]!) * (q![1]! - p![1]!) - (r![1]! - p![1]!) * (q![0]! - p![0]!)) / 2; }
        return s;   // > 0: facing up
    };
    const under = (low: SurfaceBuilder, clear?: number) => { const l = new Layers(), out = new SurfaceBuilder(); l.over(square(1, 0.03)); l.lay(low, out, clear); return out; };

    it('cuts away just what lies under, facing up, and leaves what is solid whole', () => {
        const out = under(square(0, 0.03, true));
        expect(area(out)).toBeCloseTo(2, 3);
        expect(area(out, out.solid)).toBeCloseTo(4, 6);
    });
    it('closes the seam where the two differ in height, seen from the lower side', () => {
        const faces = (b: SurfaceBuilder) => { const out: { x: number; y: number[]; nx: number }[] = [];
            for (let i = 0; i < b.idx.length; i += 3) {
                const [p, q, r] = [0, 1, 2].map((k) => b.pos.slice(b.idx[i + k]! * 3, b.idx[i + k]! * 3 + 3)) as [number[], number[], number[]];
                if (p[0] === q[0] && q[0] === r[0]) out.push({ x: p[0]!, y: [p[1]!, q[1]!, r[1]!], nx: Math.sign((q[1]! - p[1]!) * (r[2]! - p[2]!) - (q[2]! - p[2]!) * (r[1]! - p[1]!)) });
            }
            return out; };
        const high = faces(under(square(0, 0.05))), low = faces(under(square(0, 0.01)));
        expect(high.length).toBeGreaterThan(1);
        for (const f of high) { expect([f.x, f.nx]).toEqual([1, 1]); expect(Math.min(...f.y)).toBeCloseTo(0.03); expect(Math.max(...f.y)).toBeCloseTo(0.05); }
        for (const f of low) expect([f.x, f.nx]).toEqual([1, -1]);
        expect(low.length).toBe(high.length);
        expect(faces(under(square(0, 0.03))).length).toBe(0);
        expect(faces(under(square(0, 0.025), 0.01)).length).toBe(0);   // up to a street: its own side is there
    });
    it('leaves what is clear of the upper one, or beside it', () => {
        expect(area(under(square(0, 0), 0.01))).toBeCloseTo(4, 6);
        expect(area(under(square(0, 0.025), 0.01))).toBeCloseTo(2, 3);
        expect(area(under(square(0, 0.05), 0.01))).toBeCloseTo(2, 3);
        expect(under(square(5, 0.03)).triangles).toBe(2);
    });
});
