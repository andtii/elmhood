// "Bjud på löv" beside a moose that is used to people (zone E, tame.ts).
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { hud } from '../state.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { tamePress, tameUi } from './tame.ts';

export const TameHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => tameUi.prompt && myTurn('tame') && ui.free && !(TOUCH && hud.carry)
        ? <PromptButton text="Bjud på löv" k="X" press={() => { tamePress.pressed = true; }} data={{ 'data-tame': '1' }} /> : null;
});
