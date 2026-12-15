import { describe, expect, it } from 'vitest';
import { once } from './once.ts';

describe('once', () => {
    it('loads once and shares the promise', async () => {
        let n = 0;
        const load = once(() => Promise.resolve(++n));
        const [a, b] = await Promise.all([load(), load()]);
        expect([a, b, await load(), n]).toEqual([1, 1, 1, 1]);
    });

    it('tries again after a failure, and keeps what then loads', async () => {
        let n = 0;
        const load = once(() => (++n === 1 ? Promise.reject(new Error('net')) : Promise.resolve(n)));
        await expect(load()).rejects.toThrow('net');
        expect(await load()).toBe(2);
        expect(await load()).toBe(2);
        expect(n).toBe(2);
    });

    it('shares a failure among those who asked while it was on its way', async () => {
        let n = 0;
        const load = once(() => { n++; return Promise.reject(new Error('gone')); });
        const r = await Promise.allSettled([load(), load()]);
        expect(r.map((x) => x.status)).toEqual(['rejected', 'rejected']);
        expect(n).toBe(1);
    });
});
