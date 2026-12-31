// The taxi on the HUD: "Kör taxi" by one in the rank, "Kliv ur" and "Till vägen" in it (zone E), and a
// line under the banner with how fast it goes and why it waits.
import { told, fingers } from '../input/playing.ts';
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { gameKey } from '../hud/panels.ts';
import { hud } from '../state.ts';
import { ViewButton } from '../seats/SeatPrompt.tsx';
import { rideView } from '../rideview/state.ts';
import { friends } from '../friends/store.ts';
import { putOut, takeNobody } from './along.ts';
import { taxiPress, taxiUi } from './ui.ts';
import '../glide/glide.css';
import '../skateboard/board.css';
import './taxi.css';

const WAITS = { '': '', who: 'Väntar: någon är i vägen', train: 'Väntar på tåget', wall: '', out: 'Stannar: någon ska kliva ur' };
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
                {p && <PromptButton cls="board-btn" icon="car" text={p === 'with' ? `Åk med ${taxiUi.who}` : p === 'in' ? (taxiUi.kind === 'monster' ? 'Kör monstertruck' : 'Kör taxi') : 'Kliv ur'} k="X" press={tapX('taxi')} />}
                {p === 'off' && rideView.can && <ViewButton />}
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

/** The driver's friends in the car, each with a cross that lets them out (1 to 3), and whether one takes any along at all (Z): shown
 *  while somebody is in it, and standing still. */
export const TaxiFriends = component((ctx) => {
    const may = () => taxiUi.driving && taxiUi.kind === 'taxi' && !taxiUi.offer && (taxiUi.friends.length > 0 || (taxiUi.kmh < 3 && !!friends.list?.friends.length));
    const key = (e: KeyboardEvent) => {
        if (!may() || !gameKey(e)) return;
        const f = taxiUi.friends[['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)];
        if (f) putOut(f.id);
        else if (e.code === 'KeyZ') takeNobody(!taxiUi.alone);
    };
    addEventListener('keydown', key);
    ctx.onUnmounted(() => removeEventListener('keydown', key));
    return () => may() ? (
        <div class="taxi-friends" onPointerDown={(e: Event) => e.stopPropagation()}>
            {taxiUi.friends.map((f, i) => <PromptButton key={f.id} cls="board-btn" text={`Släpp av ${f.name}`} k={`${i + 1}`} press={() => putOut(f.id)} />)}
            <PromptButton cls="board-btn" icon="friends" text={taxiUi.alone ? 'Tar inte med någon' : 'Vänner får åka med'} k="Z" press={() => takeNobody(!taxiUi.alone)} />
        </div>) : null;
});
