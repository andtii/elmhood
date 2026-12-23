import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'sigx';
import { TouchControls } from '../touch/TouchControls.tsx';
import { touch } from '../touch/input.ts';
import { swimUi } from './state.ts';
import { SwimHud } from './SwimHud.tsx';

vi.mock('../device.ts', async (original) => ({ ...await original<typeof import('../device.ts')>(), TOUCH: true }));

const root = document.createElement('div');
afterEach(() => {
    render(null as never, root);
    root.remove();
    swimUi.offer = swimUi.suit = swimUi.swimming = false;
});

it('a quick down and up between two frames still requests a dive, without a hold', () => {
    document.body.append(root);
    swimUi.swimming = true;
    render(<TouchControls />, root);
    const button = root.querySelector('.tb-jump')!;
    expect(button.textContent).toBe('Dyk');
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.dispatchEvent(new Event('pointerup', { bubbles: true }));
    expect(touch.jump).toBe(false);
    expect(touch.jumpPressed).toBe(true);
});

it('the loan button releases focus so Space can jump without returning the suit', () => {
    document.body.append(root);
    swimUi.offer = true;
    render(<SwimHud />, root);
    const button = root.querySelector('button')!;
    button.focus();
    expect(document.activeElement).toBe(button);
    button.click();
    expect(swimUi.suit).toBe(true);
    expect(document.activeElement).not.toBe(button);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
    expect(swimUi.suit).toBe(true);
});
