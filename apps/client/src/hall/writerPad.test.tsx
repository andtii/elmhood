// The note writer with a hand controller, on what HallHud draws: B is Avbryt, and never puts the note up.
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'sigx';
import { HallHud } from './HallHud.tsx';
import { hallUi } from './notes.ts';
import { screenNow, walker } from '../input/focus.ts';
import { take } from '../input/pad.ts';
import { playing } from '../input/playing.ts';

let root: HTMLElement;
afterEach(() => { hallUi.writing = false; render(null as never, root); root.remove(); take(''); vi.unstubAllGlobals(); });

it.each(['', 'En bänk vid sjön'])('B closes the writer and puts nothing up (written: "%s")', async (text) => {
    const asked = vi.fn(async (_: unknown, init?: RequestInit) => { void init; return new Response('{}', { status: 503 }); });
    vi.stubGlobal('fetch', asked);
    root = document.body.appendChild(document.createElement('div'));
    render(<HallHud />, root);
    hallUi.writing = true;
    const box = root.querySelector<HTMLElement>('.note-writer')!, area = box.querySelector('textarea')!;
    // (happy-dom lays nothing out)
    for (const el of [box, ...box.querySelectorAll<HTMLElement>('*')]) {
        Object.defineProperty(el, 'offsetWidth', { value: 40, configurable: true });
        el.getBoundingClientRect = () => new DOMRect(0, 0, 40, 40);
    }
    if (text) { area.value = text; area.dispatchEvent(new Event('input', { bubbles: true })); }
    const up = [...box.querySelectorAll('button')].find((b) => b.textContent === 'Sätt upp')!, pressed = vi.fn();
    expect(up.disabled).toBe(!text);
    up.addEventListener('click', pressed);

    playing.by = 'pad';
    const step = walker(), pad = (b?: number) => ({ connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === b, value: +(i === b) })) }) as unknown as Gamepad;
    step(pad(), 0, 0.016); step(pad(), 20, 0.016);
    expect(screenNow()?.root).toBe(box);
    step(pad(1), 40, 0.016);
    expect([hallUi.writing, root.querySelector('.note-writer')]).toEqual([false, null]);
    expect(pressed).not.toHaveBeenCalled();
    expect(asked.mock.calls.filter(([, i]) => i?.method === 'POST')).toEqual([]);
});
