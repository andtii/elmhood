import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { component, render } from 'sigx';
import { PromptButton } from './PromptButton.tsx';
import { promptFree } from './promptFree.ts';
import { eventsUi } from '../events/store.ts';
import { hallUi } from '../hall/notes.ts';

const press = vi.fn<() => void>();
const Offer = component((ctx) => {
    const ui = promptFree(ctx), seat = promptFree(ctx, 'seat');
    return () => <>{ui.free ? <PromptButton cls="mine" icon="bus" text="Stig på" k="X" data={{ 'data-bus': 'on' }} press={press} /> : null}{seat.free && <i>Sätt dig</i>}</>;
});
let root: HTMLElement;
const button = () => root.querySelector('button');

beforeEach(() => { vi.useFakeTimers(); root = document.body.appendChild(document.createElement('div')); render(<Offer />, root); });
afterEach(() => { eventsUi.near = false; hallUi.board = ''; render(null as never, root); root.remove(); vi.useRealTimers(); press.mockClear(); });

it('a tap on a prompt is its own, not the town\'s', () => {
    const town = vi.fn<() => void>();
    root.addEventListener('pointerdown', town);
    expect(button()!.className).toBe('chat-prompt mine');
    expect(button()!.dataset.bus).toBe('on');
    button()!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button()!.click();
    expect(press).toHaveBeenCalledOnce();
    expect(town).not.toHaveBeenCalled();
});

it('it gives way to what has the place, and comes back', async () => {
    eventsUi.near = true;
    await vi.advanceTimersByTimeAsync(300);
    expect(button()).toBeNull();
    eventsUi.near = false;
    await vi.advanceTimersByTimeAsync(300);
    expect(button()).not.toBeNull();
});

it('the idea wall\'s line has the place from all but sitting down', async () => {
    hallUi.board = 'vanthallen';
    await vi.advanceTimersByTimeAsync(300);
    expect(button()).toBeNull();
    expect(root.querySelector('i')).not.toBeNull();
    eventsUi.near = true;
    await vi.advanceTimersByTimeAsync(300);
    expect(root.querySelector('i')).toBeNull();
});

it('gone, it asks no more', () => {
    render(null as never, root);
    expect(vi.getTimerCount()).toBe(0);
});
