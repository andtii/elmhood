// "Sätt dig" / "Res dig": the one prompt for sitting down (zone E; Z, or a tap), for a room's seats
// a bus's and a train's alike (seats/state.ts). While a bus or a train has a prompt of its own ("Stig av",
// "Stopp"), the button stands in that one (vehicles/VehiclePrompt.tsx, trains/RidePrompt.tsx), so the two never meet.
import { fingers } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { vehicleUi } from '../vehicles/ui.ts';
import { rideUi } from '../trains/riding.ts';
import { Icon } from '../hud/icons.tsx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { xTurn } from '../hud/xTurn.ts';
import { hallUi } from '../hall/notes.ts';
import { screenUi } from '../hall/wishes.ts';
import { touch } from '../touch/input.ts';
import { rideView } from '../rideview/state.ts';
import { seatPress, seatUi } from './state.ts';
import '../buses/buses.css';

const TEXT = { '': '', sit: 'Sätt dig', up: 'Res dig' };

/** The view from outside what one sits in, and back (V: rideview/). */
export function ViewButton() {
    return (
        <button class={rideView.on ? 'chat-prompt ride-view on' : 'chat-prompt ride-view'} aria-label={rideView.on ? 'Tillbaka till sätet' : 'Se utifrån'} aria-pressed={rideView.on} onClick={() => { touch.viewPressed = true; }} onPointerDown={(e: Event) => e.stopPropagation()}>
            <Icon name="eye" />{!fingers() && <><span>{rideView.on ? 'Från sätet' : 'Utifrån'}</span><Key k="V" /></>}
        </button>
    );
}

/** The button, for this prompt, the bus's and the train's; seated in one of those, the one for the view
 *  from outside beside it (V: rideview/). */
export function SeatButton() {
    return (
        <>
            <PromptButton data={{ 'data-seat': seatUi.act }} text={(seatUi.act === 'sit' && seatUi.says) || TEXT[seatUi.act]} k="Z" pad={rideView.can ? null : 'Y'} press={() => { seatPress.pressed = true; }} />
            {rideView.can && <ViewButton />}
        </>
    );
}

export const SeatPrompt = component((ctx) => {
    const ui = promptFree(ctx, 'seat');
    // above what has the place: another prompt on X, in Idéverkstan the wall's line (on touch its button stands higher) or a screen's
    const over = () => !!xTurn.what || (!!hallUi.board && (!fingers() || screenUi.looking));
    return () => (
        <>
            {seatUi.act && !vehicleUi.main && !rideUi.main && ui.free ? <div class={over() ? 'bus-prompt seat-prompt up' : 'bus-prompt seat-prompt'}><SeatButton /></div> : null}
            {seatUi.note && !vehicleUi.note ? <div class="bus-note">{seatUi.note}</div> : null}
        </>
    );
});
