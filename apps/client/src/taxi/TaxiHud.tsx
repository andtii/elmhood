// The taxi on the HUD: "Kör taxi" by one in the rank, "Kliv ur" and "Till vägen" in it (zone E), and a
// line under the banner with how fast it goes and why it waits.
import { told, fingers } from '../input/playing.ts';
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { gameKey } from '../hud/panels.ts';
import { hud } from '../state.ts';
import { taxiPress, taxiUi } from './ui.ts';
import '../glide/glide.css';
import '../skateboard/board.css';
import './taxi.css';

const WAITS = { '': '', who: 'Väntar: någon är i vägen', train: 'Väntar på tåget', wall: '' };
const HOW = { touch: 'Spaken kör och styr · stanna för att kliva ur', keys: 'W, S gas och back · A, D styr · mellanslag bromsar · X ur när den står', pad: 'Vänster spak kör och styr · hopp-knappen bromsar · stanna för att kliva ur' };

export const TaxiPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => {
        const p = myTurn('taxi') ? taxiUi.prompt : '';
        if (!ui.free || taxiUi.offer || (fingers() && hud.carry) || (!p && !taxiUi.road)) return null;
        if (p === 'none') return <div class="chat-prompt" role="status"><span>{taxiUi.kind === 'monster' ? 'Båda monstertruckarna är ute. En kommer snart tillbaka.' : 'Alla taxibilar är ute. En kommer snart tillbaka.'}</span></div>;
        return (
            <div class="board-prompts" onPointerDown={(e: Event) => e.stopPropagation()}>
                {taxiUi.road && <PromptButton cls="board-btn" text="Till vägen" k="R" press={() => { taxiPress.road = true; }} />}
                {p && <PromptButton cls="board-btn" icon="car" text={p === 'in' ? (taxiUi.kind === 'monster' ? 'Kör monstertruck' : 'Kör taxi') : 'Kliv ur'} k="X" press={tapX('taxi')} />}
            </div>
        );
    };
});

export const TaxiLine = component(() => () => {
    if (!taxiUi.driving || taxiUi.offer) return null;   // (the offer has its place)
    const speed = `${taxiUi.kmh} km/h`, waits = WAITS[taxiUi.held];
    return taxiUi.trip
        ? <div class="glide-line" role="status"><b>{waits || taxiUi.trip}</b><small>{`${taxiUi.tripSmall} · ${speed}`}</small></div>
        : <div class="glide-line" role="status"><b>{waits || speed}</b><small>{taxiUi.fresh ? told(HOW) : `Högst ${taxiUi.limit} här`}</small></div>;
});

/** A trip one can take: J or a tap takes it, N or a tap lets it go. */
export const TaxiOffer = component((ctx) => {
    const key = (e: KeyboardEvent) => {
        if (!taxiUi.offer || !gameKey(e)) return;
        if (e.code === 'KeyJ') taxiPress.take = true;
        else if (e.code === 'KeyN') taxiPress.pass = true;
    };
    addEventListener('keydown', key);
    ctx.onUnmounted(() => removeEventListener('keydown', key));
    return () => taxiUi.offer ? (
        <div class="taxi-offer" onPointerDown={(e: Event) => e.stopPropagation()}>
            <small>Någon vill åka</small><b>{taxiUi.offer}</b>
            <div>
                <PromptButton cls="board-btn" icon="car" text="Ta turen" k="J" pad="X" press={() => { taxiPress.take = true; }} />
                <PromptButton cls="board-btn" text="Nej tack" k="N" press={() => { taxiPress.pass = true; }} />
            </div>
        </div>) : null;
});
