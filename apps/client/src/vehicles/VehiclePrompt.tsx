// "Stig på", "Stopp", "Hoppa ut", "Sätt dig", "Res dig", "Stig av": the HUD's prompt (zone E) at a bus's door or
// the boat's gate and aboard (X, or a tap; "Sätt dig" / "Res dig" is the seats' button, Z: seats/), and a line
// under the banner of the ride.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { vehiclePress, vehicleUi } from './ui.ts';
import { SeatButton } from '../seats/SeatPrompt.tsx';
import { seatUi } from '../seats/state.ts';
import '../buses/buses.css';

const TEXT = { '': '', on: 'Stig på', off: 'Stig av', stop: 'Stopp', jump: 'Hoppa ut' };

export const VehiclePrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {vehicleUi.main && myTurn('vehicle') && ui.free ? (
                <div class="bus-prompt">
                    <PromptButton data={{ 'data-bus': vehicleUi.main }} icon={vehicleUi.icon} text={TEXT[vehicleUi.main]} k="X" press={() => { vehiclePress.main = true; }} />
                    {seatUi.act && <SeatButton />}
                </div>
            ) : null}
            {vehicleUi.note ? <div class="bus-note">{vehicleUi.note}</div> : null}
        </>
    );
});
