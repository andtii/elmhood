// A hand controller's buttons by name, and what each does in town: the one table that whatever hears a button
// reads. The names and places are the browsers' "standard" mapping (an Xbox controller's names).

/** Where each button is in `Gamepad.buttons`. */
export const BUTTON = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Back: 8, Start: 9, LS: 10, RS: 11, Up: 12, Down: 13, Left: 14, Right: 15 } as const;
export type Button = keyof typeof BUTTON;

/** In town. The same button may do several things: which of them, the player's place and what they are on say (player/Player.tsx). */
export const TOWN = {
    jump: 'A', events: 'B', grab: 'X', flick: 'X', hold: 'Y', run: 'LB', bike: 'RB',
    map: 'Back', menu: 'Start', torch: 'Up', selfie: 'Down', emotes: 'Left', mic: 'Right',
} as const satisfies Record<string, Button>;
