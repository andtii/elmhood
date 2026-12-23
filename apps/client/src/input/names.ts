// What the hand controller's buttons are called on screen, and which of them does what a key does in the town.
import { TOWN, type Button } from './buttons.ts';

export type Shown = Button | 'LStick' | 'RStick' | 'DPad';
const NAMES: Partial<Record<Shown, string>> = { Up: '✛ ↑', Down: '✛ ↓', Left: '✛ ←', Right: '✛ →', LStick: 'Vänster spak', RStick: 'Höger spak', DPad: 'Styrkorset', Back: 'View', Start: 'Menu' };
/** A PlayStation controller's buttons lie in the same places under other names. */
const SONY: Partial<Record<Shown, string>> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Back: 'Share', Start: 'Options' };
export const buttonName = (b: Shown, sony = false) => (sony && SONY[b]) || NAMES[b] || b;
/** Whether a controller calls itself one of PlayStation's (its `id`). */
export const isSony = (id: string) => /dualsense|dualshock|playstation|054c/i.test(id) || (/^wireless controller/i.test(id) && !/xbox/i.test(id));

/** The controller's button for a key's thing in the town, where it has one: those not here are in the menu. */
export const PAD_OF: Readonly<Record<string, Button | undefined>> = {
    X: TOWN.bike, Z: TOWN.hold, J: TOWN.hold, N: TOWN.hold, V: TOWN.hold, O: TOWN.events, R: TOWN.grab, M: TOWN.map,
    E: TOWN.emotes, Q: TOWN.torch, U: TOWN.mic, Esc: 'B', Enter: 'A', Mellanslag: TOWN.jump, Shift: TOWN.run,
};
