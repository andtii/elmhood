// The soundscape's noises are made a part a frame, so starting the sound never holds a frame up.
import { describe, expect, it } from 'vitest';
import { AmbienceEngine, noiseParts } from './engine.ts';
import type { Bus } from './bus.ts';

/** createBuffer without Web Audio: channels of the asked length */
const fakeAc = () => {
    const made: { channels: number; length: number; rate: number }[] = [];
    const ac = {
        state: 'running',
        currentTime: 0,
        createBuffer(channels: number, length: number, rate: number) {
            made.push({ channels, length, rate });
            const data = Array.from({ length: channels }, () => new Float32Array(length));
            return { numberOfChannels: channels, length, sampleRate: rate, getChannelData: (i: number) => data[i]! } as unknown as AudioBuffer;
        },
    };
    return { ac, made };
};

describe('noise parts', () => {
    it('come a part at a time, none of them the whole', () => {
        const { ac, made } = fakeAc();
        const parts = noiseParts(ac as never);
        let steps = 0, r = parts.next();
        while (!r.done) { steps++; expect(made).toEqual([]); r = parts.next(); }
        expect(steps).toBeGreaterThanOrEqual(8);
        expect(Object.keys(r.value).sort()).toEqual(['brown', 'cricket', 'drops', 'pink', 'slow']);
        expect(made.map((b) => b.channels)).toEqual([2, 2, 2, 1, 2]);   // drops, pink, brown, slow, cricket
        expect(r.value.pink.length).toBe(24000 * 5);
        expect(Array.from(r.value.pink.getChannelData(1).slice(0, 4)).some((v) => v !== 0)).toBe(true);
    });
    it('keep the engine quiet until they are made, a part each prepare', () => {
        const { ac, made } = fakeAc();
        const engine = new AmbienceEngine({ ac } as unknown as Bus);
        engine.puff([{ t: 0, d: 0.1, f: 800, q: 1, g: 1 }], 0.5, 0);   // nothing to play it with yet: nothing happens
        let calls = 1;
        while (!engine.prepare()) calls++;
        expect(calls).toBeGreaterThanOrEqual(9);
        expect(made.length).toBe(5);
        expect(engine.prepare()).toBe(true);
        expect(made.length).toBe(5);
    });
});
