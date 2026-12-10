import { describe, expect, it } from 'vitest';
import { packSigns } from '../../../../packages/town-kit/src/parts/sign-sheet.ts';

describe('packSigns', () => {
    it('gives each sign a place of its own on a sheet no larger than they need', () => {
        const widths = [300, 508, 24, 400, 120, 500, 508, 508, 60, 90];
        const { at, width, height } = packSigns(widths);
        const boxes = at.map((p, i) => ({ x: p![0], y: p![1], w: widths[i]! }));
        for (const [i, a] of boxes.entries()) {
            expect(a.x + a.w).toBeLessThanOrEqual(width);
            expect(a.y + 64).toBeLessThanOrEqual(height);
            for (const b of boxes.slice(0, i)) expect(a.x >= b.x + b.w + 4 || b.x >= a.x + a.w + 4 || Math.abs(a.y - b.y) >= 68, `${i}`).toBe(true);
        }
        expect(Math.max(width, height)).toBeLessThanOrEqual(1024);
        expect(width * height).toBeLessThan(widths.reduce((s, w) => s + w * 64, 0) * 1.5);
        expect(packSigns([200])).toEqual({ at: [[0, 0]], width: 200, height: 64 });
    });
    it('leaves out what there is no room for', () => {
        const { at, height } = packSigns(Array(40).fill(508));
        expect(at.filter(Boolean).length).toBe(30);
        expect(at.slice(30).every((p) => p === null)).toBe(true);
        expect(height).toBeLessThanOrEqual(1024);
    });
});
