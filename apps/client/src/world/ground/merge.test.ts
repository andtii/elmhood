import { describe, expect, it } from 'vitest';
import type { XZ } from '@elmhood/town-kit';
import { Field, polygonise } from './field.ts';
import { mergedTriangles, type MergeOptions } from './merge.ts';

/** A crossing of two streets (one at an angle), a car park with a hole, and a path. */
function town() {
    const f = new Field(0, 0, 50, (a, b) => a === b, 3);
    f.stampBand([[-5, 12], [55, 12]], -3, 3, 0, 'flat', 'flat');
    f.stampBand([[8, -5], [22, 30], [30, 55]], -2.5, 2.5, 1, 'round', 'round');
    f.stampPolygon([[30, 22], [47, 24], [45, 44], [28, 40]], [[[35, 30], [40, 30], [38, 35]]], 2);
    f.stampBand([[2, 44], [20, 46.5]], -0.6, 0.6, 3, 'flat', 'flat');
    return f;
}
const area = (p: XZ[]) => Math.abs(p.reduce((s, [x, z], k) => { const [u, w] = p[(k + 1) % p.length]!; return s + x * w - u * z; }, 0)) / 2;
const merged = (f: Field, o: Partial<MergeOptions> = {}) => {
    const out: { p: XZ[]; kind: number }[] = [];
    mergedTriangles(f, { cells: 5, whole: -0.5, kind: (k) => k, ...o }, (a, b, c, kind) => out.push({ p: [a, b, c], kind }));
    return out;
};
const covers = (ts: { p: XZ[] }[], x: number, z: number) => ts.filter(({ p }) => {
    const s = p.map(([ax, az], k) => { const [bx, bz] = p[(k + 1) % 3]!; return Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax)); });
    return s.every((v) => v > 0) || s.every((v) => v < 0);
}).length;

describe('mergedTriangles', () => {
    it('covers just what marching squares does, with fewer triangles', () => {
        const f = town();
        let small = 0, tris = 0;
        polygonise(f, 5, ({ pts }) => { small += area(pts); tris += pts.length - 2; }, -0.5);
        for (const rim of [0, 1]) {
            const ts = merged(f, { rim });
            expect(ts.reduce((s, t) => s + area(t.p), 0)).toBeCloseTo(small, 0);
            expect(ts.length).toBeLessThan(tris * (rim ? 0.75 : 0.55));
            for (let k = 0; k < 800; k++) {
                const x = 0.03 + (k * 7.13) % 49.9, z = 0.07 + (k * 3.37) % 49.9, v = f.at(x, z);
                if (Math.abs(x % 5 - z % 5) < 0.01) continue; // on the line between two
                if (Math.abs(v) > 0.15) expect(covers(ts, x, z), `${x}, ${z}: ${v}`).toBe(v < 0 ? 1 : 0);
            }
        }
    });
    it('keeps to one triangle of the terrain at a time', () => {
        for (const { p } of merged(town(), { rim: 1 })) {
            const x = (p[0]![0] + p[1]![0] + p[2]![0]) / 3, z = (p[0]![1] + p[1]![1] + p[2]![1]) / 3, i = Math.floor(x / 5) * 5, j = Math.floor(z / 5) * 5;
            const up = x - i > z - j;
            for (const [a, b] of p) {
                expect(a).toBeGreaterThan(i - 0.01); expect(a).toBeLessThan(i + 5.01);
                expect(b).toBeGreaterThan(j - 0.01); expect(b).toBeLessThan(j + 5.01);
                if (up) expect(a - i).toBeGreaterThan(b - j - 0.01); else expect(a - i).toBeLessThan(b - j + 0.01);
            }
        }
    });
    it('keeps the rim apart: no triangle goes from the edge to farther in than it', () => {
        const f = town();
        for (const { p } of merged(f, { rim: 1, whole: -1 })) {
            const at = p.map(([x, z]) => -f.at(x, z));
            if (Math.min(...at) < 0.9) expect(Math.max(...at)).toBeLessThan(1.25);
        }
    });
    it('leaves the pieces small where the ground bends', () => {
        expect(merged(town(), { bends: () => true }).length).toBeGreaterThan(merged(town()).length * 1.5);
    });
    it('covers any ground once: no holes, nothing twice, down to its corners', () => {
        // circles and bands all over, meeting every way; and a corner with two vertices a hair apart
        for (let q = 0; q < 8; q++) {
            const f = new Field(0, 0, 50, () => q % 2 === 0, 3);
            for (let k = 0; k < 9; k++) {
                const x = (k * 17.3 + q * 5.1) % 50, z = (k * 11.7 + q * 8.3) % 50;
                if (k % 2) f.stampPolygon([[x, z], [x + 9.4, z + 0.0005], [x + 9.4004, z + 0.0009], [x + 8, z + 7.3], [x - 1, z + 6]], undefined, k);
                else f.stampBand([[x, z], [x + 8, z + 5], [x + 3, z + 14]], -1.6, 1.6, k, 'round', 'round');
            }
            let small = 0;
            polygonise(f, 5, ({ pts }) => { small += area(pts); }, -1);
            const ts = merged(f, { rim: 1, whole: -1 });
            expect(Math.abs(ts.reduce((s, t) => s + area(t.p), 0) - small), `${q}`).toBeLessThan(0.1);
            for (let k = 0; k < 120; k++) {
                const x = 0.03 + (k * 7.13) % 49.9, z = 0.07 + (k * 3.37) % 49.9, v = f.at(x, z);
                if (Math.abs(x % 5 - z % 5) > 0.01 && Math.abs(v) > 0.25) expect(covers(ts, x, z), `${q}: ${x}, ${z}: ${v}`).toBe(v < 0 ? 1 : 0);
            }
        }
    });
});
