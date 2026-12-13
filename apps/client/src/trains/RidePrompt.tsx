// "Stig på" at an open door of a train standing at a platform, "Stig av" on it (X, the gamepad's RB, a
// tap; zone E), a line under the banner, and the dark while the train runs where nothing is drawn
// faster than trains do (trains/riding.ts).
import { component } from 'sigx';
import { promptTaken } from '../chat/Chat.tsx';
import { TOUCH } from '../device.ts';
import { Icon } from '../hud/icons.tsx';
import { ridePress, rideUi } from './riding.ts';
import '../buses/buses.css';
import './trains.css';

const TEXT = { '': '', on: 'Stig på tåget', off: 'Stig av', sit: 'Sätt dig', up: 'Res dig' };

export const RidePrompt = component((ctx) => {
    const ui = ctx.signal({ free: true });
    const timer = window.setInterval(() => { const f = !promptTaken(); if (f !== ui.free) ui.free = f; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    const stop = (e: Event) => e.stopPropagation();
    return () => (
        <>
            {rideUi.black > 0.001 && <div class="ride-dark" data-hud-free style={{ opacity: String(rideUi.black) }} />}
            {(rideUi.main || rideUi.more) && ui.free ? (
                <div class="bus-prompt">
                    {rideUi.main && (
                        <button class="chat-prompt" data-ride={rideUi.main} onClick={() => { ridePress.main = true; }} onPointerDown={stop}>
                            <Icon name="train" /><span>{TEXT[rideUi.main]}</span>{!TOUCH && <kbd>X</kbd>}
                        </button>
                    )}
                    {rideUi.more && (
                        <button class="chat-prompt" data-ride={rideUi.more} onClick={() => { ridePress.more = true; }} onPointerDown={stop}>
                            <span>{TEXT[rideUi.more]}</span>{!TOUCH && <kbd>Z</kbd>}
                        </button>
                    )}
                </div>
            ) : null}
            {rideUi.note ? <div class="bus-note">{rideUi.note}</div> : null}
        </>
    );
});
