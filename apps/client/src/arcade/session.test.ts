import { afterEach, expect, it, vi } from 'vitest';
import type { GameView } from './games/cabinets.ts';
import { TEGELKROSS } from './games/tegelkross.ts';
import { Session } from './session.ts';

const pause = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }));

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it.each([true, false])('only pauses a view that opts in (pause support %s)', enabled => {
    let next: FrameRequestCallback;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { next = cb; return 1; });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext);
    const view: GameView = {
        element: document.createElement('div'), draw: vi.fn(), dispose: vi.fn(),
        ...(enabled ? { paused: false } : {}),
    };
    const game = new Session(TEGELKROSS, { definition: () => TEGELKROSS, view: () => view, begin: vi.fn() });
    let now = performance.now();
    const frame = () => next(now += 20);
    try {
        // A short touch between frames must still start the game.
        game.pressTouch('a');
        game.touch.a = false;
        frame();
        expect(game.phase).toBe('play');
        const step = vi.spyOn(game.game, 'step');
        pause();
        frame();
        expect(step.mock.calls.length > 0).toBe(!enabled);
        pause();
        frame();
        expect(step).toHaveBeenCalled();
        step.mockClear();
        window.dispatchEvent(new Event('blur'));
        frame();
        expect(step.mock.calls.length > 0).toBe(!enabled);
        game.pressTouch('a');
        frame();
        expect(view.paused).toBe(enabled ? false : undefined);
    } finally {
        game.dispose();
    }
});
