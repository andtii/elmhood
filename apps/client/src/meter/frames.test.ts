import { describe, expect, it } from 'vitest';
import { cause, Frames } from './frames.ts';

describe('Frames', () => {
    it('averages the last ten seconds, with the worst 1 % and the hitches', () => {
        const f = new Frames();
        for (let i = 0; i < 100; i++) f.push(100);       // long ago
        for (let i = 0; i < 1000; i++) f.push(i === 500 || i === 900 ? 80 : 10);
        const s = f.summary(10_000);
        expect(s.hitches).toBe(2);
        expect(s.frames).toBe(Math.ceil((10_000 - 140) / 10));
        expect(s.longest).toBe(80);
        expect(s.worst).toBeCloseTo((80 * 2 + 10 * 8) / 10, 4);
        expect(s.fps).toBeCloseTo(1000 / s.avg, 6);
    });
    it('holds on to no more than it has room for, and starts again', () => {
        const f = new Frames();
        for (let i = 0; i < 10_000; i++) f.push(1);
        expect(f.summary().frames).toBe(2400);
        f.clear();
        expect(f.summary()).toEqual({ frames: 0, avg: 0, fps: 0, worst: 0, longest: 0, hitches: 0 });
        expect(f.ago(0)).toBe(0);
    });
});

describe('cause', () => {
    const spent = new Map([['rutor', 90], ['rita', 20], ['fysik', 3]]);
    it('names the system that took the time', () => expect(cause(130, spent, 0)).toBe('rutor'));
    it('says which thing it was, when the system told', () => {
        expect(cause(130, spent, 0, 0, new Map([['rutor', '+0_+1 w1']]))).toBe('rutor (+0_+1 w1)');
        expect(cause(130, spent, 0, 0, new Map([['rita', 'x']]))).toBe('rutor');
    });
    it('says when no system did', () => expect(cause(900, spent, 0)).toBe('annat (gpu m.m.)'));
    it('tells JavaScript outside the frame from the graphics card', () => {
        expect(cause(400, spent, 0, 380)).toBe('annat (js utanför ramen)');
        expect(cause(400, spent, 0, 60)).toBe('annat (gpu m.m.)');
        expect(cause(130, spent, 0, 120)).toBe('rutor');   // a system that took the time comes first
    });
    it('knows drawing with new shaders from drawing', () => {
        expect(cause(60, new Map([['rita', 50]]), 4)).toBe('4 nya shaders');
        expect(cause(60, new Map([['rita', 50]]), 0)).toBe('rita');
    });
});
