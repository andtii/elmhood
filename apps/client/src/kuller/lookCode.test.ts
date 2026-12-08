import { describe, expect, it } from 'vitest';
import { decodeLook, encodeLook } from './lookCode.ts';
import { DEFAULT_LOOK, randomLook } from './look.ts';

describe('look code', () => {
    it('round-trips random looks', () => {
        let s = 7;
        const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 200; i++) {
            const l = randomLook(r);
            expect(decodeLook(encodeLook(l))).toEqual(l);
        }
    });
    it('is short and plain enough for the server', () => {
        const c = encodeLook(DEFAULT_LOOK);
        expect(c).toMatch(/^[a-z0-9]{1,16}$/);
    });
    it('rejects empty and unknown codes', () => {
        expect(decodeLook('')).toBeNull();
        expect(decodeLook(undefined)).toBeNull();
        expect(decodeLook('x1234567')).toBeNull();
        expect(decodeLook('k1zz')).toBeNull();
    });
});
