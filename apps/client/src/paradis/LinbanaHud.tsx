// What the HUD shows of the chairlift at Paradisbacken: the prompt at either end (zone E) and, while
// one rides, a line under the banner (zone B, as the tower's lift has it: glide.css).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { linbana, linbanaUi } from './state.ts';
import '../glide/glide.css';

const press = () => { linbana.pressed = true; };

export const LinbanaHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {linbanaUi.riding && <div class="glide-line"><b>{linbanaUi.riding === 'down' ? 'Linbanan · ner till foten' : 'Linbanan · upp till toppen'}</b></div>}
            {linbanaUi.prompt && myTurn('linbana') && !linbanaUi.riding && ui.free && <PromptButton cls="glide-prompt" icon="lift" text={linbanaUi.prompt === 'down' ? 'Åk linbanan ner' : 'Åk linbanan upp'} k="X" press={press} data={{ 'data-linbana': 'board' }} />}
        </>
    );
});
