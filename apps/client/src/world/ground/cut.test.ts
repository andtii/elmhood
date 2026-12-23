import { describe, expect, it } from 'vitest';
import { side, type Poly, type Pt } from './cut.ts';
import { rng } from '../nature/rand.ts';

/** The same cut written plainly: every corner asked, every corner copied. */
function plainly(p: Poly, a: readonly [number, number], b: readonly [number, number], keep: 1 | -1): Poly {
    const d = (q: Pt) => ((b[0] - a[0]) * (q[2]! - a[1]) - (b[1] - a[1]) * (q[0]! - a[0])) * keep;
    return p.flatMap((q, i) => {
        const r = p[(i + 1) % p.length]!, dq = d(q), dr = d(r), t = dq / (dq - dr);
        return [...(dq >= 0 ? [q] : []), ...(dq * dr < 0 ? [q.map((v, k) => v + (r[k]! - v) * t)] : [])];
    });
}

describe('side', () => {
    it('cuts as the plain way does, to the last bit, and never changes what it is given', () => {
        const r = rng(7), at = () => Math.floor(r() * 9) - 4;   // (whole numbers: lines through corners and along edges come up often)
        const seen = { whole: 0, none: 0, cut: 0 };
        for (let n = 0; n < 4000; n++) {
            const x = at(), z = at(), w = 1 + Math.floor(r() * 4), h = 1 + Math.floor(r() * 4);
            const p: Poly = Object.freeze([[x, r(), z, 1], [x + w, r(), z, 2], [x + w, r(), z + h, 3], [x, r(), z + h, 4]].map((q) => Object.freeze(q) as Pt)) as Poly;
            const a = [at(), at()] as const, b = [at() + 0.5, at()] as const, keep = r() < 0.5 ? 1 : -1, q = side(p, a, b, keep);
            expect(q).toEqual(plainly(p, a, b, keep));
            seen[q === p ? 'whole' : q.length ? 'cut' : 'none']++;
        }
        for (const n of Object.values(seen)) expect(n).toBeGreaterThan(300);
    });
});
