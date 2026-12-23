// The portal's prompt (zone E): "Gå in i portalen", to Paradisfjället (fjallet/).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { fjall, fjallPress } from '../fjallet/state.ts';

const press = () => { fjallPress.pressed = true; };

export const PortalHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => fjall.prompt && myTurn('fjall') && !fjall.open && ui.free
        ? <PromptButton cls="glide-prompt" icon="run" text="Gå in i portalen · Paradisfjället" k="X" press={press} data={{ 'data-portal': 'fjallet' }} />
        : null;
});
