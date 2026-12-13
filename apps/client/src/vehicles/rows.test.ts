import { describe, expect, it } from 'vitest';
import { Rows } from './rows.ts';

describe('Rows', () => {
    it('numbers rows as a map of their texts would, also when it outgrows its room', () => {
        const rows = new Rows(3, 4), texts = new Map<string, number>();
        let s = 7;
        const draw = () => (s = (s * 1103515245 + 12345) % 2147483648) % 23 - 11;
        for (let i = 0; i < 5000; i++) {
            const row = [draw(), draw() / 8, draw() * 1e6], key = row.join();
            if (!texts.has(key)) texts.set(key, texts.size);
            expect(rows.of(row)).toBe(texts.get(key));
        }
        expect(rows.count).toBe(texts.size);
        expect(rows.count).toBeGreaterThan(1000);
    });
    it('takes -0 for 0', () => {
        const rows = new Rows(2);
        expect(rows.of([0, 1])).toBe(0);
        expect(rows.of([-0, 1])).toBe(0);
        expect(rows.of([1, 0])).toBe(1);
    });
});
