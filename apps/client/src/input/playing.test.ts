// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { playing, watchPlaying } from './playing.ts';

let stop: () => void, pads: unknown[];
const held = (a: boolean) => ({ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [{ pressed: a, value: a ? 1 : 0 }] });
beforeEach(() => {
    vi.useFakeTimers(); pads = [];
    Object.defineProperty(navigator, 'getGamepads', { value: () => pads, configurable: true });
    playing.by = 'keys'; stop = watchPlaying();
});
afterEach(() => { stop(); vi.useRealTimers(); });
const pointer = (type: string, pointerType: string, movementX = 0) => { const e = new Event(type); Object.assign(e, { pointerType, movementX, movementY: 0 }); dispatchEvent(e); };

it('follows what was used last', () => {
    pads = [held(true)];
    vi.advanceTimersByTime(500);
    expect(playing.by).toBe('keys');   // nobody has said that there is a controller: nothing looks
    dispatchEvent(new Event('gamepadconnected'));
    vi.advanceTimersByTime(100);
    expect(playing.by).toBe('pad');
    pads = [held(false)];
    pointer('pointermove', 'mouse');   // a mouse that lies still
    vi.advanceTimersByTime(1000);
    expect(playing.by).toBe('pad');
    pointer('pointerdown', 'touch');
    expect(playing.by).toBe('touch');
    pointer('pointermove', 'mouse', 3);
    expect(playing.by).toBe('keys');
    pads = [held(true)];
    vi.advanceTimersByTime(100);
    expect(playing.by).toBe('pad');
    dispatchEvent(new KeyboardEvent('keydown'));
    expect(playing.by).toBe('keys');
});
it('stops looking when the controller goes, and starts again', () => {
    pads = [held(false)];
    dispatchEvent(new Event('gamepadconnected'));
    pads = [null];
    vi.advanceTimersByTime(100);
    expect(vi.getTimerCount()).toBe(0);
    pads = [held(true)];
    dispatchEvent(new Event('gamepadconnected'));
    vi.advanceTimersByTime(100);
    expect(playing.by).toBe('pad');
});
