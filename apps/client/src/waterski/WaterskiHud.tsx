// Water skiing on the screen: "Åk vattenskidor" on Bökhult's jetty, "Till bryggan" out on the lake (zone E), and a line
// under the banner: what to do at first, the tricks, a fall.
import { fingers } from '../input/playing.ts';
import { component } from 'sigx';
import { hud } from '../state.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { skiPress, skiUi } from './state.ts';
import '../glide/glide.css';
import './waterski.css';

const press = () => { skiPress.pressed = true; };

export const WaterskiHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {skiUi.line && <div class="glide-line" role="status"><b>{skiUi.line}</b>{skiUi.small && <small>{skiUi.small}</small>}</div>}
            {skiUi.prompt && myTurn('ski') && ui.free && !(fingers() && hud.carry) && <PromptButton cls={skiUi.prompt === 'off' ? 'glide-prompt ski-off' : 'glide-prompt'} icon={skiUi.prompt === 'on' ? 'boat' : 'down'} text={skiUi.prompt === 'on' ? 'Åk vattenskidor' : 'Till bryggan'} k="X" press={press} data={{ 'data-ski': skiUi.prompt }} />}
        </>
    );
});
