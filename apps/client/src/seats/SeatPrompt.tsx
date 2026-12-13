// "Sätt dig" / "Res dig": the one prompt for sitting down (zone E; Z, or a tap), for a room's seats
// and a bus's alike (seats/state.ts). While a bus has a prompt of its own ("Stig av", "Stopp"),
// the button stands in that one (buses/BusPrompt.tsx), so the two never meet.
import { component } from 'sigx';
import { promptTaken } from '../chat/Chat.tsx';
import { TOUCH } from '../device.ts';
import { busUi } from '../buses/riding.ts';
import { seatPress, seatUi } from './state.ts';
import '../buses/buses.css';

const TEXT = { '': '', sit: 'Sätt dig', up: 'Res dig' };

/** The button, for this prompt and the bus's. */
export function SeatButton(props: { stop: (e: Event) => void }) {
    return (
        <button class="chat-prompt" data-seat={seatUi.act} onClick={() => { seatPress.pressed = true; }} onPointerDown={props.stop}>
            <span>{TEXT[seatUi.act]}</span>{!TOUCH && <kbd>Z</kbd>}
        </button>
    );
}

export const SeatPrompt = component((ctx) => {
    const ui = ctx.signal({ free: true });
    const timer = window.setInterval(() => { const f = !promptTaken(); if (f !== ui.free) ui.free = f; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    const stop = (e: Event) => e.stopPropagation();
    return () => (
        <>
            {seatUi.act && !busUi.main && ui.free ? <div class="bus-prompt seat-prompt"><SeatButton stop={stop} /></div> : null}
            {seatUi.note && !busUi.note ? <div class="bus-note">{seatUi.note}</div> : null}
        </>
    );
});
