// The HUD's prompt and line for whatever vehicle one gets on, rides and gets off (the buses, the boat): VehiclePrompt.tsx
// draws them. Written each tick by the vehicle the player is at (never two at once), pressed by X, the gamepad or a tap.
import { signal } from 'sigx';

/** What X does: get on, get off, ask it to stop, jump out of it in the air. */
export type Action = '' | 'on' | 'off' | 'stop' | 'jump';
/** X's action, whether the player rides, and a line under the banner. */
export const vehicleUi = signal({ icon: 'bus' as 'bus' | 'boat' | 'balloon' | 'plane', main: '' as Action, riding: false, note: '' });
/** The prompt's button was pressed (until the player's tick takes it). */
export const vehiclePress = { main: false };

let left = 0;
/** A line under the banner for `s` seconds. */
export function sayRide(text: string, s = 4) { if (vehicleUi.note !== text) vehicleUi.note = text; left = s; }
/** Each tick of whoever writes them. */
export function sayTick(dt: number) {
    left = Math.max(0, left - dt);
    if (!left && vehicleUi.note) vehicleUi.note = '';
}
/** The prompt as this tick has it. */
export function offer(icon: 'bus' | 'boat' | 'balloon' | 'plane', main: Action, riding: boolean) {
    if (vehicleUi.icon !== icon) vehicleUi.icon = icon;
    vehicleUi.main = main; vehicleUi.riding = riding;
    vehiclePress.main = false;
}
