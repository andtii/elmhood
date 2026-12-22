import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { canvasPicture, repaint } from '@elmhood/town-kit';
import { redraw } from './redraw.ts';

type Canvas = { width: number; height: number };
let made: Canvas[] = [];
beforeEach(() => {
    made = [];
    vi.stubGlobal('document', { createElement: () => { const c = { width: 300, height: 150, getContext: () => ({}) }; made.push(c); return c; } });
});
afterEach(() => vi.unstubAllGlobals());

/** What three.js does when it has sent a texture to the graphics card. */
const sent = (t: ReturnType<typeof canvasPicture>) => (t!.onUpdate as unknown as (t: unknown) => void)(t);

test('the canvas goes once the graphics card has the picture, and its size is still known', () => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint)!;
    expect(paint).toHaveBeenCalledWith(expect.anything(), 64, 32);
    expect(made).toEqual([expect.objectContaining({ width: 64, height: 32 })]);
    sent(t);
    expect(made).toEqual([expect.objectContaining({ width: 0, height: 0 })]);
    expect(t.userData.size).toEqual([64, 32]);
});

test('painted anew, and sent anew, when it has changed and when the graphics card has lost it', () => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint)!;
    for (const [i, again] of [() => repaint(t), redraw].entries()) {
        sent(t);
        const v = t.version;
        again();
        expect(paint).toHaveBeenCalledTimes(i + 2);
        expect(made[0]).toMatchObject({ width: 64, height: 32 });
        expect(t.version).toBeGreaterThan(v);
    }
});

test('one that is done with is never painted again, and holds no canvas though it was never sent', () => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint)!;
    t.dispose();
    expect(made[0]).toMatchObject({ width: 0, height: 0 });
    redraw();
    expect(paint).toHaveBeenCalledTimes(1);
});
