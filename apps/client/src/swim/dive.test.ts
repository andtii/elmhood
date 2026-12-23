import { expect, it } from 'vitest';
import { AIR, Dive } from './dive.ts';
import { FLOAT } from './rules.ts';

it('steers down and up, holds depth, never sinks past the floor and surfaces on another tap', () => {
    const d = new Dive();
    const start = d.step(6, FLOAT, true, false, 0, 0, false, 0.1);
    expect(d.step(6, start, false, false, -0.8, 2, false, 1)).toBeGreaterThan(start);
    const hover = d.depth;
    expect(d.step(6, hover, false, false, -0.9, 0, false, 1)).toBe(hover);
    expect(d.step(6, hover, false, false, 0.8, 2, false, 1)).toBeCloseTo(start);
    expect(d.step(6, start, false, true, 0, 0, false, 4)).toBeCloseTo(5.85);
    expect(d.step(6, 5.85, true, false, 0, 0, false, 0.1)).toBe(FLOAT);
});

it('refills only at the surface and never dives again from holding the button', () => {
    const d = new Dive();
    d.step(6, FLOAT, true, true, 0, 0, false, AIR - 0.1);
    expect(d.down).toBe(true);
    expect(d.step(6, 5, false, true, 0, 0, false, 0.2)).toBe(FLOAT);
    expect(d.air).toBe(0);
    d.step(6, FLOAT, false, true, 0, 0, false, 5);
    expect(d.air).toBe(AIR);
    expect(d.down).toBe(false);
});

it('holds depth at ordinary camera tilts through a long forward swim', () => {
    for (const pitch of [-0.2, -0.15, -0.1, 0, 0.2]) {
        const d = new Dive();
        const depth = d.step(6, FLOAT, true, false, pitch, 0, false, 1 / 60);
        for (let i = 0; i < 1200; i++) d.step(6, depth, false, false, pitch, 2.7, false, 1 / 60);
        expect(d.depth).toBe(depth);
    }
});
