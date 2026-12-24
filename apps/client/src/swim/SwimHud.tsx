// The swimmer's line, air and bathing place's loan wetsuit.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { AIR } from './dive.ts';
import { swimUi } from './state.ts';
import '../glide/glide.css';
import './swim.css';

export const SwimHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => <>
        {swimUi.offer && ui.free && <div class="glide-line swim-suit"><PromptButton text={swimUi.suit ? 'Ta av våtdräkt' : 'Ta på våtdräkt'} pad={'Y'} press={() => { swimUi.suit = !swimUi.suit; if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); }} /></div>}
        {(swimUi.line || swimUi.air < AIR || swimUi.down) && <div class="glide-line" role="status">
            {swimUi.line && <b>{swimUi.line}</b>}
            {(swimUi.down || swimUi.air < AIR) && <label class="swim-air">Luft <progress max={AIR} value={swimUi.air} /> {swimUi.air} s</label>}
            {swimUi.small && <small>{swimUi.small}</small>}
        </div>}
    </>;
});
