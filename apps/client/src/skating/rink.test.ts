import { describe, expect, it } from 'vitest';
import { BANK, BANK_MAX, builtTop, edgeDistance, iceWeather, inGate, local, onIce, outline, padHeight, rinkAt, rinkProblem, skateGlide, world, ICE_UP, type Rink } from './rink.ts';

// 40 x 20 m, its long side along +z, corners of 5 m
const r: Rink = { id: 'test', name: 'Isbanan', x: 100, z: 200, yaw: Math.PI / 2, len: 40, wid: 20, corner: 5 };

describe('isbanan', () => {
    it('turns between the world and its own frame', () => {
        expect(local(r, 100, 210).a).toBeCloseTo(10);
        expect(local(r, 100, 210).b).toBeCloseTo(0);
        const [x, z] = world(r, 3, -4);
        expect(local(r, x, z).a).toBeCloseTo(3);
        expect(local(r, x, z).b).toBeCloseTo(-4);
    });

    it('knows inside from outside, the rounded corners too', () => {
        expect(edgeDistance(r, 100, 200)).toBeCloseTo(-10);
        expect(edgeDistance(r, 112, 200)).toBeCloseTo(2);
        expect(rinkAt(100, 219, [r])).toBe(r);
        expect(rinkAt(100, 221, [r])).toBeNull();
        // the very corner of the box is outside the rounded corner
        expect(rinkAt(109.5, 219.5, [r])).toBeNull();
        expect(rinkAt(105, 215, [r])).toBe(r);
    });

    it('steps on well inside the edge and off only well outside it', () => {
        expect(onIce(100, 219.9, [r], false)).toBe(false);
        expect(onIce(100, 219.5, [r], false)).toBe(true);
        expect(onIce(100, 220.4, [r], true)).toBe(true);
        expect(onIce(100, 220.8, [r], true)).toBe(false);
    });

    it('goes round its edge with the outward direction, and has a gate on each long side', () => {
        const o = outline(r, 1);
        for (const p of o) expect(Math.abs(edgeDistance(r, p.x, p.z))).toBeLessThan(0.05);
        for (const p of o) expect(edgeDistance(r, p.x + p.nx, p.z + p.nz)).toBeGreaterThan(0.9);
        const gates = o.filter((p) => { const l = local(r, p.x, p.z); return inGate(r, l.a, l.b); });
        expect(new Set(gates.map((p) => Math.sign(local(r, p.x, p.z).b))).size).toBe(2);
        expect(gates.every((p) => Math.abs(local(r, p.x, p.z).a) < 1.2)).toBe(true);
    });

    it('stands level over the highest ground under it, once that ground is there', () => {
        expect(padHeight(r, (x) => 160 - (x - 100) * 0.1)).toBeCloseTo(161 + ICE_UP);
        expect(padHeight(r, (x) => (x > 105 ? null : 160))).toBeNull();
    });

    it('is ice in a cold winter only, and does not flick at the edge', () => {
        expect(iceWeather(-3, 1, false)).toBe(true);
        expect(iceWeather(-3, 6, false)).toBe(false);
        expect(iceWeather(0, 12, false)).toBe(false);
        expect(iceWeather(2, 12, true)).toBe(true);
        expect(iceWeather(4, 12, true)).toBe(false);
    });

    it('glides on after a push and stops at once when held still', () => {
        let g = 0;
        for (let i = 0; i < 20; i++) g = skateGlide(g, 1, 0.05);
        expect(g).toBeGreaterThan(0.85);
        let after = g;
        for (let i = 0; i < 40; i++) after = skateGlide(after, 0, 0.05);
        expect(after).toBeGreaterThan(0.4);          // two seconds later still gliding
        expect(skateGlide(g, 0, 0.05, true)).toBe(0);
    });

    it('has a top to stand on all over its pad, and down its bank to the ground', () => {
        expect(builtTop(r, 50, 100, 200)).toBe(50);
        expect(builtTop(r, 50, 110.2, 200)).toBe(50);
        // 3 m out from the middle of a long side: as far down as the bank falls there
        expect(builtTop(r, 50, 113, 200)).toBeCloseTo(50 - 3 / BANK);
        expect(builtTop(r, 50, 110 + BANK_MAX, 200)).toBeNull();
    });

    it('turns down a rink a tile got wrong', () => {
        expect(rinkProblem(r)).toBe('');
        expect(rinkProblem({ ...r, id: 'Isbana 1' })).not.toBe('');
        expect(rinkProblem({ ...r, len: 200 })).not.toBe('');
        expect(rinkProblem({ ...r, corner: 15 })).not.toBe('');
    });
});
