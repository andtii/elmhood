import { describe, expect, it } from 'vitest';
import { errorText, keep } from './trouble.ts';

describe('trouble', () => {
    it('makes one line of any error', () => {
        expect(errorText(new TypeError('x is undefined'))).toMatch(/^TypeError: x is undefined/);
        expect(errorText('plain')).toBe('plain');
        expect(errorText({ a: 1 })).toBe('{"a":1}');
        expect(errorText('y'.repeat(900))).toHaveLength(400);
    });
    it('keeps each error once, and at most twelve', () => {
        let l: string[] = [];
        for (let i = 0; i < 20; i++) l = keep(keep(l, `e${i}`), `e${i}`);
        expect(l).toHaveLength(12);
        expect(new Set(l).size).toBe(12);
    });
});
