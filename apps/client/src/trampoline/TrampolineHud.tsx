// The trampoline on the screen: "Hoppa studsmatta" beside one, "Kliv av" on it (zone E), and a line under the banner with the
// trick one did and how high it goes.
import { fingers } from '../input/playing.ts';
import { component } from 'sigx';
import { hud } from '../state.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { trampPress, trampUi } from './state.ts';
import '../glide/glide.css';

const press = () => { trampPress.pressed = true; };

export const TrampolineHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {trampUi.on && trampUi.line && <div class="glide-line"><b>{trampUi.line}</b>{trampUi.small && <small>{trampUi.small}</small>}</div>}
            {trampUi.prompt && myTurn('tramp') && ui.free && !(fingers() && hud.carry) && <PromptButton cls="glide-prompt" icon={trampUi.prompt === 'on' ? 'up' : 'down'} text={trampUi.prompt === 'on' ? 'Hoppa studsmatta' : 'Kliv av'} k="X" press={press} data={{ 'data-tramp': trampUi.prompt }} />}
        </>
    );
});
