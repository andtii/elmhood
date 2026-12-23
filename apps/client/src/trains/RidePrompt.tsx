// "Stig på" at an open door of a train standing at a platform ("Titta in" when it goes on to no station of ours,
// with the reason under the banner: "Tåget lämnar kommunen"), "Stig av" on it (X, the gamepad's RB, a
// tap; zone E), a line under the banner, and the dark while the train runs where nothing is drawn
// faster than trains do (trains/riding.ts).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { SeatButton } from '../seats/SeatPrompt.tsx';
import { seatUi } from '../seats/state.ts';
import { ridePress, rideUi } from './riding.ts';
import '../buses/buses.css';
import './trains.css';

const TEXT = { '': '', on: 'Stig på tåget', look: 'Titta in', off: 'Stig av' };

export const RidePrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => (
        <>
            {rideUi.black > 0.001 && <div class="ride-dark" data-hud-free style={{ opacity: String(rideUi.black) }} />}
            {rideUi.main && myTurn('train') && ui.free ? (
                <div class="bus-prompt">
                    <PromptButton data={{ 'data-ride': rideUi.main }} icon="train" text={TEXT[rideUi.main]} k="X" press={() => { ridePress.main = true; }} />
                    {seatUi.act && <SeatButton />}
                </div>
            ) : null}
            {rideUi.note ? <div class="bus-note">{rideUi.note}</div> : null}
        </>
    );
});
