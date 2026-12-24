import { describe, expect, it } from 'vitest';
import { BufferAttribute, Color } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { addDay, dayStep, skyAt, skyThrough, windowsOf } from './windowLight.ts';

/** A window 4 m wide and 2 m high in a front at z 0 that faces south (+z): the room is at z < 0. */
const lid = () => { const m = new MeshBuilder(); m.quad([-2, 1, 0], [2, 1, 0], [2, 3, 0], [-2, 3, 0], new Color('#000')); return m.geometry(); };

describe('the daylight in a room', () => {
    const panes = windowsOf(lid(), [0, 1]), up = [0, 1, 0];
    it('takes the windows from the panes, facing in', () => {
        expect(panes.reduce((s, p) => s + p.area, 0)).toBeCloseTo(8, 3);
        for (const p of panes) expect(p.to[2]).toBeCloseTo(-1, 5);
    });
    it('falls on the floor by the window, less farther in, and none of it outside', () => {
        const near = skyAt([0, 0, -1.5], up, panes), far = skyAt([0, 0, -8], up, panes);
        expect(near).toBeGreaterThan(far * 5);
        expect(far).toBeGreaterThan(0);
        expect(skyAt([0, 0, 2], up, panes)).toBe(0);
        expect(skyAt([0, 1.5, -5], [0, 0, 1], panes)).toBeGreaterThan(skyAt([0, 1.5, -5], [0, 0, -1], panes) * 2);
    });
    it('is added to the lamps by how light it is, never past white, and leaves theirs as they were', () => {
        const m = new MeshBuilder(); m.quad([-1, 0, -3], [1, 0, -3], [1, 0, -1], [-1, 0, -1], new Color('#fff'), [0, 1, 0]);
        const g = m.geometry(), c = g.getAttribute('color') as BufferAttribute, day = skyThrough(g, c, panes);
        const lamps = new BufferAttribute(new Float32Array(c.count * 3).fill(0.1), 3), half = addDay(lamps, day, 0.5, lamps.clone()), full = addDay(lamps, day, 1, lamps.clone());
        expect(half.getX(0)).toBeGreaterThan(0.1); expect(full.getX(0)).toBeGreaterThan(half.getX(0)); expect(full.getX(0)).toBeLessThanOrEqual(1);
        // written in again for the next step of the day, and then sent to the graphics card again
        const was = half.version;
        expect(addDay(lamps, day, 0.75, half)).toBe(half);
        expect(half.version).toBeGreaterThan(was);
        // (also when the page has let go of it meanwhile: world/letGo.ts)
        const three = half.getX(0);
        half.array = new Float32Array(0);
        expect(addDay(lamps, day, 0.75, half).getX(0)).toBeCloseTo(three, 6);
        expect(half.array.length).toBe(lamps.array.length);
        expect(lamps.getX(0)).toBeCloseTo(0.1, 5);
        expect([dayStep(0), dayStep(0.02), dayStep(1), dayStep(2)]).toEqual([0, 0, 1, 1]);
    });
});
