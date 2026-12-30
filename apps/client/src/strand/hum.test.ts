import { beforeEach, expect, it, vi } from 'vitest';
import { RING, WOOD } from './place.ts';

const made: { gain: number; pan: number }[] = [];
vi.mock('../ambience/synth.ts', () => ({ synth: (_: unknown, _out: boolean, pan: number) => ({ tone: (_hz: number, _len: number, gain: number) => made.push({ gain, pan }) }) }));
const { between, Hum, loud } = await import('./hum.ts');
beforeEach(() => { made.length = 0; });

it('grows louder and quicker all the way in, from the ring on, and is plain to hear a good way off', () => {
    expect(loud(RING)).toBe(0);
    expect(loud(RING + 200)).toBe(0);
    for (let d = RING; d > 0; d -= 5) { expect(loud(d - 5)).toBeGreaterThan(loud(d)); expect(between(d - 5)).toBeLessThan(between(d)); }
    expect(loud(36)).toBeGreaterThan(0.05);
});

it('is silent for who jumped there and from outside the ring', () => {
    const h = new Hum();
    for (let i = 0; i < 200; i++) { h.tick(i * 0.05, WOOD.x, WOOD.z - 20, 0, false); h.tick(i * 0.05, WOOD.x, WOOD.z - RING - 1, 0, true); }
    expect(made).toEqual([]);
});

it('comes in pulses, from the side it is on', () => {
    const h = new Hum();
    // 20 m north of it, facing north: behind, and turned east or west it is to the right or left
    for (let i = 0; i < 200; i++) h.tick(i * 0.05, WOOD.x, WOOD.z - 20, -Math.PI / 2, true);
    expect(h.pulse(-1)).toBe(0);
    expect(made.length / 3).toBeCloseTo(10 / between(20), -1);
    expect(made[0]!.pan).toBeGreaterThan(0.5);
    made.length = 0;
    new Hum().tick(1, WOOD.x, WOOD.z - 20, Math.PI / 2, true);
    expect(made[0]!.pan).toBeLessThan(-0.5);
});
