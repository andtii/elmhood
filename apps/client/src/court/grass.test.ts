import { expect, it, vi } from 'vitest';

const drawn = vi.hoisted(() => {
    const calls: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, { get: (t, k) => (k in t ? t[k as string] : (...a: unknown[]) => { calls.push(`${String(k)} ${a.length}`); return { addColorStop() { /* a colour */ } }; }), set: (t, k, v) => { t[k as string] = v; return true; } });
    HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
    return calls;
});
import { forgetGrass, grass, grassAhead } from './football.ts';

/** What painting it did since the last time asked. */
const took = () => drawn.splice(0).length;

it('paints the grass once, a little a step, and the match finishes what is left', () => {
    grass();
    const whole = took();
    expect(whole).toBeGreaterThan(52_000);
    // ahead, all of it: the match has nothing left to paint
    const steps: number[] = [];
    const ahead = grassAhead();
    while (!ahead.next().done) steps.push(took());
    steps.push(took());
    expect(steps.reduce((a, b) => a + b)).toBe(whole);
    expect(Math.max(...steps)).toBeLessThan(whole / 10);
    const map = grass();
    expect(took()).toBe(0);
    // the next match has a picture of its own
    expect(grass()).not.toBe(map);
    took();
    // begun, and the match comes: the rest at once, and the steps stop
    const half = grassAhead();
    half.next(); half.next();
    const first = took();
    grass();
    expect(first + took()).toBe(whole);
    expect(half.next().done).toBe(true);
    // let go of: painted anew
    grassAhead().next();
    forgetGrass(); took();
    grass();
    expect(took()).toBe(whole);
});
