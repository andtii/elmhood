// The prompt at the factory's door: "Cykla inomhus", to the BMX game.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { bmx, bmxPress } from './state.ts';

const press = () => { bmxPress.pressed = true; };
export const BmxHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => bmx.prompt && myTurn('bmx') && !bmx.open && ui.free ? <PromptButton cls="glide-prompt" icon="bike" text="Gå in och cykla BMX · Fabriken" k="X" press={press} data={{ 'data-portal': 'bmx' }} /> : null;
});
