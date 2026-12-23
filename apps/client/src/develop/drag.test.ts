import { afterEach, expect, test, vi } from 'vitest';
import { boardDrag } from './drag.ts';

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

const at = (type: string, x: number) => new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: 10, bubbles: true });

test('a card dropped on another column goes there; on its own, or not dragged, it stays', () => {
    document.body.innerHTML = '<section data-status="backlog"><ul><li data-card="7"><button></button></li></ul></section><section data-status="done"></section>';
    const [backlog, done] = [...document.querySelectorAll<HTMLElement>('section')], button = document.querySelector('button')!;
    document.elementFromPoint = (x: number) => (x < 100 ? backlog! : done!);
    const drop = vi.fn(), drag = boardDrag(() => true, drop);
    button.addEventListener('pointerdown', (e) => drag.down(e, 7));
    const go = (...xs: number[]) => {
        button.dispatchEvent(at('pointerdown', xs[0]!));
        for (const x of xs.slice(1)) window.dispatchEvent(at('pointermove', x));
        if (xs.at(-1)! > 100) { expect(done!.classList.contains('dv-over')).toBe(true); expect(document.querySelector('.dv-ghost')).not.toBeNull(); }
        window.dispatchEvent(at('pointerup', xs.at(-1)!));
        expect(document.querySelector('.dv-over, .dv-ghost, .dv-lifted')).toBeNull();
    };
    go(10, 12);
    go(10, 40);
    expect(drop).not.toHaveBeenCalled();
    go(10, 40, 150);
    expect(drop.mock.calls).toEqual([[7, 'done']]);
    drag.stop();
});
