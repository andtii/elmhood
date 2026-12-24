import { afterEach, expect, it, vi } from 'vitest';
import { pressSecond } from './second.ts';

afterEach(() => { document.body.innerHTML = ''; });
/** The page with `html`, all of it seen but what has `hidden`; what is pressed is told by its text. */
const page = (html: string) => {
    document.body.innerHTML = html;
    const said: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, kbd')) {
        const w = el.hidden ? 0 : 50;
        el.getBoundingClientRect = () => ({ width: w, height: w }) as DOMRect;
        el.addEventListener('click', () => said.push(el.textContent!));
    }
    return said;
};

it('presses the prompt beside X\'s own, to sit before to chat', () => {
    const said = page('<button class="chat-prompt" data-k="X">cykla</button><button class="chat-prompt" data-k="C">chatta</button><button class="chat-prompt" data-k="Z">sätt dig</button>');
    expect(pressSecond()).toBe(true);
    expect(said).toEqual(['sätt dig']);
});
it('leaves what X does, what isn\'t shown and what can\'t be pressed', () => {
    const said = page('<button class="chat-prompt" data-k="X">cykla</button><button class="chat-prompt" data-k="Z" hidden>sätt dig</button><button class="chat-prompt" data-k="J" disabled>prata</button>');
    expect([pressSecond(), said]).toEqual([false, []]);
});
it('presses the key a hint on a wall names', () => {
    page('<div class="hall-hint"><kbd>klick</kbd> <kbd data-k="N">Y</kbd> sätt upp en lapp</div>');
    const heard = vi.fn((e: KeyboardEvent) => e.code);
    addEventListener('keydown', heard);
    expect(pressSecond()).toBe(true);
    expect(heard.mock.results[0]!.value).toBe('KeyN');
    removeEventListener('keydown', heard);
});
