// "Stig på", "Stopp", "Sätt dig", "Res dig", "Stig av": the HUD's prompt (zone E) at a bus's door
// and inside it (X, or a tap; "Sätt dig" / "Res dig" is the seats' button, Z: seats/), and a line
// under the banner when the bus puts you off.
import { component } from 'sigx';
import { promptTaken } from '../chat/Chat.tsx';
import { TOUCH } from '../device.ts';
import { Icon } from '../hud/icons.tsx';
import { busPress, busUi } from './riding.ts';
import { SeatButton } from '../seats/SeatPrompt.tsx';
import { seatUi } from '../seats/state.ts';
import './buses.css';

const TEXT = { '': '', on: 'Stig på', off: 'Stig av', stop: 'Stopp' };

export const BusPrompt = component((ctx) => {
    const ui = ctx.signal({ free: true });
    const timer = window.setInterval(() => { const f = !promptTaken(); if (f !== ui.free) ui.free = f; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    const stop = (e: Event) => e.stopPropagation();
    return () => (
        <>
            {busUi.main && ui.free ? (
                <div class="bus-prompt">
                    <button class="chat-prompt" data-bus={busUi.main} onClick={() => { busPress.main = true; }} onPointerDown={stop}>
                        <Icon name="bus" /><span>{TEXT[busUi.main]}</span>{!TOUCH && <kbd>X</kbd>}
                    </button>
                    {seatUi.act && <SeatButton stop={stop} />}
                </div>
            ) : null}
            {busUi.note ? <div class="bus-note">{busUi.note}</div> : null}
        </>
    );
});
