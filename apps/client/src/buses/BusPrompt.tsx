// "Stig på", "Stopp", "Sätt dig", "Res dig", "Stig av": the HUD's prompt (zone E) at a bus's door
// and inside it (X, or a tap; "Sätt dig" / "Res dig" is the seats' button, Z: seats/), and a line
// under the banner when the bus puts you off.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { busPress, busUi } from './riding.ts';
import { SeatButton } from '../seats/SeatPrompt.tsx';
import { seatUi } from '../seats/state.ts';
import './buses.css';

const TEXT = { '': '', on: 'Stig på', off: 'Stig av', stop: 'Stopp' };

export const BusPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {busUi.main && ui.free ? (
                <div class="bus-prompt">
                    <PromptButton data={{ 'data-bus': busUi.main }} icon="bus" text={TEXT[busUi.main]} k="X" press={() => { busPress.main = true; }} />
                    {seatUi.act && <SeatButton />}
                </div>
            ) : null}
            {busUi.note ? <div class="bus-note">{busUi.note}</div> : null}
        </>
    );
});
