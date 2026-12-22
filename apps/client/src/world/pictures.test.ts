import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PATIENCE, Pictures } from './pictures.ts';

type Img = { src: string; complete: boolean; naturalWidth: number; onload?: () => void; onerror?: () => void };
let made: Img[] = [];
beforeEach(() => {
    made = [];
    vi.useFakeTimers();
    vi.stubGlobal('Image', function (this: Img) { this.complete = false; this.naturalWidth = 0; made.push(this); });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const come = (i: Img) => { i.complete = true; i.naturalWidth = 9; i.onload!(); };

it('tells once, when all that was asked for has come or failed', () => {
    const changed = vi.fn(), p = new Pictures(changed);
    for (const u of ['a', 'b', 'c', 'a']) expect(p.get(u)).toBe(null);
    expect(made.length).toBe(3);
    come(made[0]!);
    made[1]!.onerror!();
    expect(changed).not.toHaveBeenCalled();
    come(made[2]!);
    expect(changed).toHaveBeenCalledTimes(1);
    expect([p.get('a'), p.get('b'), p.get('c')]).toEqual([made[0], null, made[2]]);
    vi.advanceTimersByTime(2 * PATIENCE);
    expect(changed).toHaveBeenCalledTimes(1);
});

it('one that never comes doesn\'t hold the others back for good', () => {
    const changed = vi.fn(), p = new Pictures(changed);
    p.get('a'); p.get('b');
    vi.advanceTimersByTime(2 * PATIENCE);
    come(made[0]!);
    expect(changed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(PATIENCE);
    expect(changed).toHaveBeenCalledTimes(1);
    come(made[1]!);
    expect(changed).toHaveBeenCalledTimes(2);
});

it('nothing to paint anew when all failed, or when they are let go', () => {
    const changed = vi.fn(), p = new Pictures(changed);
    p.get('a');
    made[0]!.onerror!();
    p.get('b');
    p.clear();
    come(made[1]!);
    expect(changed).not.toHaveBeenCalled();
    expect(p.get('b')).toBe(null);
    come(made[2]!);
    expect(changed).toHaveBeenCalledTimes(1);
});
