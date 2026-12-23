// The clouds' picture (sky/dome.ts reads it): it goes on over its edges, holds clouds and clear sky, and is the same everywhere.
import { describe, expect, it } from 'vitest';
import { CLOUD_SIZE as S, cloudPixels } from './pixels.ts';

describe('the clouds\' picture', () => {
    const p = cloudPixels(), at = (x: number, y: number, k: number) => p[(y * S + x) * 4 + k]!;
    it('has no seam where it is laid beside itself', () => {
        for (const k of [0, 1, 2]) {
            let inside = 0, over = 0;
            for (let i = 0; i < S; i++) { inside += Math.abs(at(100, i, k) - at(101, i, k)) + Math.abs(at(i, 100, k) - at(i, 101, k)); over += Math.abs(at(S - 1, i, k) - at(0, i, k)) + Math.abs(at(i, S - 1, k) - at(i, 0, k)); }
            expect(over).toBeLessThan(inside * 1.6);
        }
    });
    it('has some heaps for a fair day, and is even enough for a grey one', () => {
        // (dome.ts: a fair day's edge is at about 0.6 for a third of the sky, a grey one's at 0.12)
        const heap = Array.from({ length: S * S }, (_, i) => p[i * 4]! / 255), share = (edge: number) => heap.filter((v) => v > edge).length / heap.length;
        expect(share(0.6)).toBeGreaterThan(0.08);
        expect(share(0.6)).toBeLessThan(0.5);
        expect(share(0.12)).toBeGreaterThan(0.97);
    });
    it('is the same each time: everybody sees the same clouds', () => { expect(Buffer.compare(cloudPixels(), p)).toBe(0); });
});
