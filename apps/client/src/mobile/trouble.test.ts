import { describe, expect, it, vi } from 'vitest';
import { add, errorText, keep, listen, slowNow, trouble, WAIT, Waited, worldUp } from './trouble.ts';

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

describe('the note that the world won\'t load', () => {
    it('comes when nothing loads at all, after a while', () => {
        expect(worldUp(0, false)).toBe(false);
        expect(slowNow(10, 0, false, false)).toBe(false);
        expect(slowNow(WAIT + 1, 0, false, false)).toBe(true);
    });
    it('counts only while the world is really loading and the page is seen', () => {
        const w = new Waited();
        let now = 1000;
        const go = (s: number, on: boolean, seen = true) => { for (let i = 0; i < s; i++) w.tick(now += 1000, on, seen); return w.s; };
        // five minutes choosing a figure: nothing to wait for yet
        expect(slowNow(go(300, false), 0, false, false)).toBe(false);
        expect(go(20, true)).toBe(20);
        // the phone in a pocket: a page asleep looks once a minute, or not at all
        expect(go(100, true, false)).toBe(20);
        expect(w.tick(now += 600_000, true, true)).toBe(25);
        expect(slowNow(go(WAIT, true), 0, false, false)).toBe(true);
        // begun anew: a figure again, another jump
        expect(go(1, false)).toBe(0);
        expect(slowNow(go(10, true), 0, false, false)).toBe(false);
    });
    it('a reload on a train between the towns: the light ground under the player is a world that has come up', () => {
        expect(worldUp(0, true)).toBe(true);
        expect(slowNow(WAIT + 60, 0, worldUp(0, true), false)).toBe(false);
    });
    it('tiles count as before; once up, it stays up (no tiles underfoot on a ride)', () => {
        expect(slowNow(WAIT + 60, 0, worldUp(3, false), false)).toBe(false);
        expect(slowNow(WAIT + 60, 0, false, true)).toBe(false);
    });
    it('a jump that waits too long for its ground is told of, whenever it is', () => {
        expect(slowNow(500, WAIT + 1, false, true)).toBe(true);
        expect(slowNow(500, 5, false, true)).toBe(false);
        // a ?pos link between the towns: the light ground is drawn where it goes
        expect(slowNow(500, WAIT + 1, worldUp(0, true), false, true)).toBe(false);
        // tiles loaded elsewhere, the jump's own ground missing: told of
        expect(slowNow(500, WAIT + 1, worldUp(9, false), true, false)).toBe(true);
    });
});
