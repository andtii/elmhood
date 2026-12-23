// The concert on the HUD: what is played (a line under the banner, zone B, as the tower's lift has it), and the prompt
// on the dance floor (zone E).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { danceAlong, konsert } from './state.ts';
import '../glide/glide.css';

export const KonsertHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {konsert.line && <div class="glide-line" data-konsert="line"><b>{konsert.line}</b>{konsert.small && <small>{konsert.small}</small>}</div>}
            {konsert.prompt && myTurn('konsert') && ui.free && <PromptButton cls="glide-prompt" icon="music" text={konsert.prompt === 'on' ? 'Dansa med' : 'Sluta dansa'} k="X" press={danceAlong} data={{ 'data-konsert': 'dance' }} />}
        </>
    );
});
