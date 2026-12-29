// "Tänd grillen" by a fireplace that doesn't burn (zone E; X, or a tap).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { grill } from './state.ts';
import '../glide/glide.css';

export const GrillPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => grill.near && myTurn('grill') && ui.free
        ? <PromptButton cls="glide-prompt" text="Tänd grillen" k="X" press={tapX('grill')} data={{ 'data-grill': 'light' }} />
        : null;
});
