import { describe, expect, it } from 'vitest';
import { Asked } from './asked.ts';
import { RETRY } from './region.ts';

describe('Asked', () => {
    it('asks again after a failure, once RETRY has passed, and never once it has come', async () => {
        let n = 0, fail = true;
        const a = new Asked(() => { n++; return fail ? Promise.reject(new Error('down')) : Promise.resolve(['x']); });
        expect(a.get(100)).toBeNull();
        await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
        expect(a.get(200)).toBeNull();                      // failed, too soon to ask again
        expect(n).toBe(1);
        fail = false;
        expect(a.get(100 + RETRY)).toBeNull();               // asked again
        await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
        expect(a.get(100 + RETRY + 1)).toEqual(['x']);
        a.get(1e9); a.get(2e9);
        expect(n).toBe(2);
    });
    it('an empty answer counts as come', async () => {
        let n = 0;
        const a = new Asked(() => { n++; return Promise.resolve([] as string[]); });
        a.get(1); await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
        expect(a.get(2)).toEqual([]);
        a.get(3);
        expect(n).toBe(1);
    });
});
