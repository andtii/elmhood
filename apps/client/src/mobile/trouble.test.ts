import { describe, expect, it, vi } from 'vitest';
import { add, errorText, keep, listen, trouble } from './trouble.ts';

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

describe('when the browser refuses storage', () => {
    it('keeping an error never throws', () => {
        const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
        const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
        expect(() => add('boom')).not.toThrow();
        expect(trouble.errors).toContain('boom');
        get.mockRestore(); set.mockRestore();
    });
    it('console.error still goes through, and is kept', () => {
        const shown: unknown[] = [];
        const base = vi.spyOn(console, 'error').mockImplementation((...a) => { shown.push(...a); });
        listen();
        const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
        expect(() => console.error('tile +0_+0:', new Error('no wasm'))).not.toThrow();
        expect(shown[0]).toBe('tile +0_+0:');
        expect(trouble.errors.some((e) => e.includes('no wasm'))).toBe(true);
        get.mockRestore(); base.mockRestore();
    });
});
