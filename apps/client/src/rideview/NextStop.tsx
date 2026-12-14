// Seen from outside (rideCam.ts) the displays in the bus or the train are out of sight: what they
// say, the next stop, in the line under the banner (zone B). A note of the ride goes before it.
import { component } from 'sigx';
import { liveBuses } from '../buses/Buses.tsx';
import { busUi, ride as busRide } from '../buses/riding.ts';
import { serverNow } from '../net/clock.ts';
import { seatUi } from '../seats/state.ts';
import { currentPlans } from '../trains/carPose.ts';
import { signText } from '../trains/inside/sign.ts';
import { rideUi, trainRide } from '../trains/riding.ts';
import { rideView } from './state.ts';
import '../buses/buses.css';

/** What the displays say now ('' when there are none to miss). */
function nextStop(): string {
    if (!rideView.on) return '';
    if (trainRide.id) {
        const p = currentPlans().find((q) => q.call.id === trainRide.id);
        return p ? signText(p, serverNow()) : '';
    }
    const next = liveBuses.get(busRide.key)?.next ?? '';
    return next && busRide.asked ? `${next} · stannar` : next;
}

export const NextStop = component((ctx) => {
    const ui = ctx.signal({ text: '' });
    const timer = window.setInterval(() => { const t = nextStop(); if (t !== ui.text) ui.text = t; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => (rideView.on && ui.text && !busUi.note && !rideUi.note && !seatUi.note ? <div class="bus-note ride-next" aria-live="polite">{ui.text}</div> : null);
});
