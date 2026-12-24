// "Cykla", "Ställ cykeln" and "Kliv av": the HUD's prompt (zone E), by a bicycle and on one.
import { fingers } from '../input/playing.ts';
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { hud } from '../state.ts';
import { bikeUi } from './ui.ts';

const TEXT = { take: 'Cykla', park: 'Ställ cykeln', off: 'Kliv av' };

export const BikePrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => bikeUi.prompt && myTurn('bike') && ui.free && !(fingers() && hud.carry) ? (
        <PromptButton cls="bike-prompt" icon="bike" text={TEXT[bikeUi.prompt]} k="X" press={tapX('bike')} />
    ) : null;
});
