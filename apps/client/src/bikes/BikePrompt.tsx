// "Cykla", "Ställ cykeln" and "Kliv av": the HUD's prompt (zone E), by a bicycle and on one.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { hud } from '../state.ts';
import { bikePress, bikeUi } from './ui.ts';

const TEXT = { take: 'Cykla', park: 'Ställ cykeln', off: 'Kliv av' };

export const BikePrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => bikeUi.prompt && ui.free && !(TOUCH && hud.carry) ? (
        <PromptButton cls="bike-prompt" icon="bike" text={TEXT[bikeUi.prompt]} k="X" press={() => { bikePress.pressed = true; }} />
    ) : null;
});
