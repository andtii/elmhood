import { afterEach, expect, it, vi } from 'vitest';
import type { GameView } from './games/cabinets.ts';
import { TEGELKROSS } from './games/tegelkross.ts';
import { Session } from './session.ts';
import { bests } from './store.ts';
import { sendScore } from './top.ts';

const page = vi.hoisted(() => ({ probe: false }));
vi.mock('../physics/debug.ts', async original => ({ ...await original<object>(), get PROBE() { return page.probe; } }));
vi.mock('./top.ts', async original => ({ ...await original<object>(), sendScore: vi.fn(async () => null) }));

const pause = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }));

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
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

it('starts at once though the first frame began long before the game was made', () => {
    let next: FrameRequestCallback;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { next = cb; return 1; });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext);
    const view: GameView = { element: document.createElement('div'), draw: vi.fn(), dispose: vi.fn() };
    const game = new Session(TEGELKROSS, { definition: () => TEGELKROSS, view: () => view, begin: vi.fn() });
    const began = performance.now() - 5000;
    try {
        next!(began);
        game.pressTouch('a');
        next!(began + 20);
        expect(game.phase).toBe('play');
    } finally {
        game.dispose();
    }
});

it.each([false, true])('keeps and sends a score, but not from a page that hands out its game (?probe=1: %s)', probe => {
    let next: FrameRequestCallback;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { next = cb; return 1; });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext);
    vi.stubEnv('DEV', false);
    localStorage.clear();
    vi.mocked(sendScore).mockClear();
    page.probe = probe;
    const view: GameView = { element: document.createElement('div'), draw: vi.fn(), dispose: vi.fn() };
    const game = new Session(TEGELKROSS, { definition: () => TEGELKROSS, view: () => view, begin: vi.fn() });
    let now = performance.now();
    try {
        game.pressTouch('a');
        game.touch.a = false;
        next!(now += 20);
        game.game.score = 500;
        game.game.over = true;
        next!(now += 20);
        expect(game.phase).toBe('over');
        expect(sendScore).toHaveBeenCalledTimes(probe ? 0 : 1);
        expect(bests()[TEGELKROSS.id]?.score).toBe(probe ? undefined : 500);
    } finally {
        game.dispose();
        page.probe = false;
    }
});
