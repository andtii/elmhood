// The trains' marks are painted in parts, and no train is drawn before they are there.
import { Matrix4 } from 'three';
import { expect, it, vi } from 'vitest';
import { runSlots, slotsWait } from '../../world/slots.ts';
import { TrainFleet, type Motion } from '../fleet.ts';
import { carModel } from '../modelWorker.ts';
import { atlas, marksPainted, rowFor } from './atlas.ts';

it('paints the marks a few at a time, a display\'s row too meanwhile, and only then shows a train', async () => {
    const words: string[] = [], held: string[] = [];
    let align = 'left';
    const pen = new Proxy({} as Record<string, unknown>, {
        get: (_, k) => (k === 'textAlign' ? align
            : k === 'save' ? () => held.push(align) : k === 'restore' ? () => { align = held.pop()!; }
            : k === 'fillText' ? (t: string) => words.push(`${align} ${t}`)
            : k === 'measureText' ? (t: string) => ({ width: t.length * 10, actualBoundingBoxAscent: 60 }) : () => {}),
        set: (_, k, v) => { if (k === 'textAlign') align = v as string; return true; },
    });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
    await vi.waitFor(() => expect(carModel('x11')).not.toBeNull(), 10000);

    const fleet = new TrainFleet(), still: Motion = { spin: 0, front: 0, rear: 0, right: 0, left: 0, lamps: 0, row: 0, seed: 0 };
    const cars = () => { fleet.push('x11', true, new Matrix4(), still); return fleet.root.children.length; };
    expect(cars()).toBe(0);
    expect(words).toEqual([]);

    const most: number[] = [];
    while (slotsWait()) {
        const n = words.length;
        runSlots(0);
        most.push(words.length - n);
        if (words.includes('left Å')) rowFor('Växjö', '1234');   // (while Snälltåget's words are half done)
        expect(cars()).toBe(0);
    }
    expect(Math.max(...most)).toBeLessThan(12);
    expect(words).toContain('center Växjö');
    expect(words.filter((w) => /^center [A-ZÅÄÖ]$/.test(w))).toEqual(['center S']);   // (its mark: the letters after the row are still set from their left)
    expect(words).toContain('left Bistro');

    const version = atlas().version;
    await Promise.resolve();
    expect(marksPainted()).toBe(true);
    expect(atlas().version).toBeGreaterThan(version);   // sent again, whole
    expect(cars()).toBe(1);
    vi.unstubAllGlobals();
});
