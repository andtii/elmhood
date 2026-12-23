// The portal's prompt (zone E): "Gå in i portalen", to the flying game.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { flyg, flygPress } from './state.ts';

const press = () => { flygPress.pressed = true; };
export const FlygHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => flyg.prompt && myTurn('flyg') && !flyg.open && ui.free ? <PromptButton cls="glide-prompt" icon="run" text="Gå in i portalen · Kantarellen" k="X" press={press} data={{ 'data-portal': 'flyg' }} /> : null;
});
