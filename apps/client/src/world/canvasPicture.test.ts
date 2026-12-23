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

/** What three.js does when it sends a texture to the graphics card: asks for its picture, and says when it is there. */
const asked = (t: ReturnType<typeof canvasPicture>) => ({ ...(t!.image as unknown as Canvas) });
const sent = (t: ReturnType<typeof canvasPicture>) => { const was = asked(t); (t!.onUpdate as unknown as (t: unknown) => void)(t); return was; };

test('one painted when seen: when three.js asks for it the first time, and it holds no canvas till then', () => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint, 4, 'seen')!;
    expect([paint.mock.calls.length, t.version > 0]).toEqual([0, true]);
    expect(made).toEqual([expect.objectContaining({ width: 0, height: 0 })]);
    expect(t.userData.size).toEqual([64, 32]);
    expect(asked(t)).toMatchObject({ width: 64, height: 32 });
    asked(t);
    expect(paint).toHaveBeenCalledTimes(1);
});

test('the canvas goes once the graphics card has the picture, and its size is still known', () => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint)!;
    expect(made).toEqual([expect.objectContaining({ width: 64, height: 32 })]);
    expect(sent(t)).toMatchObject({ width: 64, height: 32 });
    expect(paint).toHaveBeenCalledWith(expect.anything(), 64, 32);
    expect(made).toEqual([expect.objectContaining({ width: 0, height: 0 })]);
    expect(t.userData.size).toEqual([64, 32]);
});

test.each(['now', 'seen'] as const)('painted anew, and sent anew, when it has changed and when the graphics card has lost it (%s)', (when) => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint, 4, when)!;
    for (const [i, again] of [() => repaint(t), redraw].entries()) {
        sent(t);
        const v = t.version;
        again();
        expect(asked(t)).toMatchObject({ width: 64, height: 32 });
        expect(paint).toHaveBeenCalledTimes(i + 2);
        expect(t.version).toBeGreaterThan(v);
    }
});

test('one that is done with is never painted again, and holds no canvas though it was never sent', () => {
    const paint = vi.fn(), t = canvasPicture(64, 32, paint)!;
    asked(t);
    t.dispose();
    expect(made[0]).toMatchObject({ width: 0, height: 0 });
    redraw();
    expect(asked(t)).toMatchObject({ width: 0, height: 0 });
    expect(paint).toHaveBeenCalledTimes(1);
});
