// The secret portal's prompt (zone E), the light one steps through while the other side is made, and the greeting over there.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { found } from './found.ts';
import { strand, strandPress } from './state.ts';
import './strand.css';

const press = () => { strandPress.pressed = true; };

export const StrandHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            <div class={strand.going ? 'strand-light on' : 'strand-light'} aria-hidden="true" />
            {strand.welcome && <p class="strand-welcome" role="status" lang="en"><span>Welcome to</span><b>Menorca</b>{found.mine > 0 && <em lang="sv">Du är nummer {found.mine} som hittat hit</em>}</p>}
            {strand.prompt && !strand.going && myTurn('strand') && ui.free
                ? <PromptButton cls="glide-prompt" icon={strand.prompt === 'home' ? 'plane' : 'run'} text={strand.prompt === 'home' ? 'Flyg hem till Möcklanda' : 'Gå in i portalen'} k="X" press={press} data={{ 'data-portal': 'strand' }} /> : null}
        </>
    );
});
